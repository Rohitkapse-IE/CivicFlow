// Supabase Edge Function: analyze-complaint
// Privacy-first AI classification, severity detection & department recommendation.
// Supports unauthenticated guest triage; scrubs PII before external AI API calls.

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const VALID_CATEGORIES = [
  'Road Damage',
  'Garbage/Waste',
  'Water Leakage',
  'Streetlight',
  'Drainage',
  'Other',
];

const VALID_SEVERITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];

const DEPT_MAP: Record<string, string> = {
  'Road Damage': 'Roads & Public Works Department',
  'Garbage/Waste': 'Sanitation & Solid Waste Management',
  'Water Leakage': 'Water Supply & Pipeline Division',
  'Streetlight': 'Electrical & Street Lighting Cell',
  'Drainage': 'Stormwater & Drainage Engineering',
  'Other': 'General Civic Grievance Cell',
};

function scrubPII(text = ''): string {
  return text
    .replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, '[REDACTED EMAIL]')
    .replace(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, '[REDACTED ID]')
    .replace(/\b[A-Z]{5}\d{4}[A-Z]\b/g, '[REDACTED ID]')
    .replace(/https?:\/\/[^\s]+/gi, '[REDACTED URL]')
    .replace(/(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3,5}\)?[\s.-]?)?\d{3,5}[\s.-]?\d{4,5}\b/g, (m) =>
      m.replace(/\D/g, '').length >= 10 ? '[REDACTED PHONE]' : m
    );
}

function ruleBasedAnalyze(title = '', description = '', selectedCategory = '') {
  const text = `${title} ${description}`.toLowerCase();

  const categoryKeywords: Record<string, string[]> = {
    'Road Damage': ['pothole', 'road', 'pavement', 'asphalt', 'crack', 'footpath', 'highway', 'speed breaker', 'collapse', 'sinkhole', 'tar'],
    'Garbage/Waste': ['garbage', 'trash', 'waste', 'dump', 'litter', 'rubbish', 'smell', 'stink', 'bin', 'dustbin', 'plastic', 'debris'],
    'Water Leakage': ['water', 'pipe', 'leak', 'leaking', 'burst', 'pipeline', 'tap', 'supply', 'drinking water', 'flooding', 'main break'],
    'Streetlight': ['streetlight', 'street light', 'lamp', 'bulb', 'dark', 'pole', 'electric', 'wire', 'sparking', 'short circuit', 'flickering', 'outage'],
    'Drainage': ['drain', 'drainage', 'sewer', 'manhole', 'clog', 'clogged', 'blocked', 'overflow', 'waterlogging', 'stagnant', 'gutter', 'stormwater'],
  };

  let bestCategory = VALID_CATEGORIES.includes(selectedCategory) ? selectedCategory : 'Other';
  let maxScore = 0;

  for (const [category, keywords] of Object.entries(categoryKeywords)) {
    let score = 0;
    for (const kw of keywords) {
      if (text.includes(kw)) score += kw.includes(' ') ? 2 : 1;
    }
    if (score > maxScore) {
      maxScore = score;
      bestCategory = category;
    }
  }

  const criticalTerms = [
    'live wire', 'electrocution', 'sparking', 'electric shock', 'road collapse', 'sinkhole',
    'open manhole', 'major flood', 'gas leak', 'fire', 'accident', 'emergency', 'dangerous',
    'school', 'hospital', 'collapsed', 'burst main', 'life threatening',
  ];
  const highTerms = [
    'large pothole', 'deep pothole', 'heavy leak', 'waterlogging', 'overflowing', 'blocked road',
    'major leak', 'broken pole', 'no water', 'days', 'severe', 'urgent', 'serious', 'traffic jam',
  ];
  const mediumTerms = [
    'broken', 'flickering', 'dark', 'clogged', 'garbage pile', 'smell', 'damaged', 'cracked',
    'leaking', 'blocked', 'moderate',
  ];

  let severity = 'LOW';
  if (criticalTerms.some((t) => text.includes(t))) {
    severity = 'CRITICAL';
  } else if (highTerms.some((t) => text.includes(t))) {
    severity = 'HIGH';
  } else if (mediumTerms.some((t) => text.includes(t)) || bestCategory === 'Streetlight' || bestCategory === 'Drainage') {
    severity = 'MEDIUM';
  }

  const recommended = DEPT_MAP[bestCategory] || DEPT_MAP.Other;

  return {
    predicted_category: bestCategory,
    severity,
    recommended_department: recommended,
    confidence: null,
    analysis_method: 'rule_based_fallback',
    summary: `Rule-based triage classified this as ${bestCategory} (${severity}) → ${recommended}.`,
    analyzed_at: new Date().toISOString(),
  };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const rawTitle = String(body.title ?? '').trim().slice(0, 200);
    const rawDesc = String(body.description ?? '').trim().slice(0, 3000);
    const selectedCategory = String(body.category ?? '').trim();

    if (!rawTitle && !rawDesc) {
      return new Response(JSON.stringify({ error: 'Title or description is required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Always redact structured PII before any AI evaluation
    const title = scrubPII(rawTitle);
    const description = scrubPII(rawDesc);

    const geminiKey = Deno.env.get('GEMINI_API_KEY');
    const openaiKey = Deno.env.get('OPENAI_API_KEY');

    if (geminiKey) {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 8000);

        const prompt = `You are a civic complaint triage assistant. Analyze this anonymized complaint and respond ONLY with valid JSON.
Allowed categories: ${JSON.stringify(VALID_CATEGORIES)}
Allowed severities: ${JSON.stringify(VALID_SEVERITIES)}
Allowed departments: ${JSON.stringify(Object.values(DEPT_MAP))}

Complaint Title: ${title}
Complaint Description: ${description}
Selected Category: ${selectedCategory || 'Not specified'}

Return JSON:
{
  "predicted_category": "<one of allowed categories>",
  "severity": "<LOW|MEDIUM|HIGH|CRITICAL>",
  "recommended_department": "<one of allowed departments>",
  "confidence": <number between 0 and 1>,
  "summary": "<one concise anonymized sentence>"
}`;

        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${geminiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig: {
                temperature: 0.1,
                responseMimeType: 'application/json',
              },
            }),
          }
        );
        clearTimeout(timeout);

        if (res.ok) {
          const payload = await res.json();
          const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (rawText) {
            const parsed = JSON.parse(rawText);
            if (
              VALID_CATEGORIES.includes(parsed.predicted_category) &&
              VALID_SEVERITIES.includes(parsed.severity)
            ) {
              const conf =
                typeof parsed.confidence === 'number'
                  ? Math.min(1, Math.max(0, Number(parsed.confidence.toFixed(3))))
                  : null;
              return new Response(
                JSON.stringify({
                  predicted_category: parsed.predicted_category,
                  severity: parsed.severity,
                  recommended_department:
                    parsed.recommended_department || DEPT_MAP[parsed.predicted_category],
                  confidence: conf,
                  analysis_method: 'gemini_api',
                  summary: scrubPII(String(parsed.summary || '').slice(0, 240)),
                  analyzed_at: new Date().toISOString(),
                }),
                { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
              );
            }
          }
        }
      } catch {
        // Silent fallback without logging user text
      }
    }

    if (openaiKey) {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 8000);
        const model = Deno.env.get('AI_MODEL') ?? 'gpt-4o-mini';

        const res = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${openaiKey}`,
          },
          signal: controller.signal,
          body: JSON.stringify({
            model,
            temperature: 0.1,
            response_format: { type: 'json_object' },
            messages: [
              {
                role: 'system',
                content: `Classify anonymized civic complaints into JSON with keys predicted_category (${VALID_CATEGORIES.join(', ')}), severity (${VALID_SEVERITIES.join(', ')}), recommended_department, confidence (0..1), summary (1 sentence).`,
              },
              {
                role: 'user',
                content: `Title: ${title}\nDescription: ${description}\nSelected: ${selectedCategory}`,
              },
            ],
          }),
        });
        clearTimeout(timeout);

        if (res.ok) {
          const payload = await res.json();
          const rawText = payload?.choices?.[0]?.message?.content;
          if (rawText) {
            const parsed = JSON.parse(rawText);
            if (
              VALID_CATEGORIES.includes(parsed.predicted_category) &&
              VALID_SEVERITIES.includes(parsed.severity)
            ) {
              const conf =
                typeof parsed.confidence === 'number'
                  ? Math.min(1, Math.max(0, Number(parsed.confidence.toFixed(3))))
                  : null;
              return new Response(
                JSON.stringify({
                  predicted_category: parsed.predicted_category,
                  severity: parsed.severity,
                  recommended_department:
                    parsed.recommended_department || DEPT_MAP[parsed.predicted_category],
                  confidence: conf,
                  analysis_method: 'openai_api',
                  summary: scrubPII(String(parsed.summary || '').slice(0, 240)),
                  analyzed_at: new Date().toISOString(),
                }),
                { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
              );
            }
          }
        }
      } catch {
        // Silent fallback
      }
    }

    const fallback = ruleBasedAnalyze(title, description, selectedCategory);
    return new Response(JSON.stringify(fallback), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch {
    return new Response(JSON.stringify({ error: 'Analysis failed' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
