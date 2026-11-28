// Supabase Edge Function: submit-anonymous-complaint
// Privacy-first guest complaint gateway:
// - Requires NO user account or personal profile
// - Never stores IP addresses, User-Agent, or browser fingerprints
// - Scrubs PII before optional external AI API calls
// - Generates random CF-YYYY-XXXXXXXX + 16-char Access Code (only SHA-256 hash stored)

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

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

function generateRandomCode(len: number): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(len);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < len; i++) out += alphabet[bytes[i] % alphabet.length];
  return out;
}

async function sha256Hex(input: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input.trim().toUpperCase()));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function ruleBasedAnalyze(title = '', description = '', selectedCategory = '') {
  const text = `${scrubPII(title)} ${scrubPII(description)}`.toLowerCase();
  const keywords: Record<string, string[]> = {
    'Road Damage': ['pothole', 'road', 'pavement', 'asphalt', 'crack', 'footpath', 'sinkhole'],
    'Garbage/Waste': ['garbage', 'trash', 'waste', 'dump', 'litter', 'dustbin', 'smell'],
    'Water Leakage': ['water', 'pipe', 'leak', 'leaking', 'burst', 'pipeline', 'water main'],
    'Streetlight': ['streetlight', 'street light', 'lamp', 'bulb', 'pole', 'live wire', 'sparking'],
    'Drainage': ['drain', 'drainage', 'sewer', 'manhole', 'clogged', 'waterlogging', 'gutter'],
  };

  let bestCat = VALID_CATEGORIES.includes(selectedCategory) ? selectedCategory : 'Other';
  let maxScore = 0;
  for (const [cat, words] of Object.entries(keywords)) {
    let score = 0;
    for (const w of words) if (text.includes(w)) score += w.includes(' ') ? 2 : 1;
    if (score > maxScore) {
      maxScore = score;
      bestCat = cat;
    }
  }

  let severity = 'LOW';
  if (['live wire', 'sparking', 'road collapse', 'sinkhole', 'open manhole', 'school', 'hospital'].some((t) => text.includes(t))) {
    severity = 'CRITICAL';
  } else if (['large pothole', 'deep pothole', 'heavy leak', 'waterlogging', 'overflowing', 'urgent'].some((t) => text.includes(t))) {
    severity = 'HIGH';
  } else if (['broken', 'flickering', 'clogged', 'leaking', 'smell', 'damaged'].some((t) => text.includes(t)) || bestCat === 'Streetlight' || bestCat === 'Drainage') {
    severity = 'MEDIUM';
  }

  const recommended = DEPT_MAP[bestCat] || DEPT_MAP.Other;
  return {
    predicted_category: bestCat,
    severity,
    recommended_department: recommended,
    confidence: null,
    analysis_method: 'rule_based_fallback',
    summary: `Rule-based triage suggested ${bestCat} (${severity}) → ${recommended}.`,
    analyzed_at: new Date().toISOString(),
  };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const title = String(body.title ?? '').trim().slice(0, 200);
    const description = String(body.description ?? '').trim().slice(0, 3000);
    const category = VALID_CATEGORIES.includes(body.category) ? body.category : 'Other';
    const locationAddress = body.location_address ? String(body.location_address).trim().slice(0, 240) : null;
    const ward = body.ward ? String(body.ward).trim().slice(0, 80) : null;
    const locationPrecision = ['exact', 'approximate', 'none'].includes(body.location_precision)
      ? body.location_precision
      : 'none';

    const latitude = locationPrecision === 'none' || body.latitude == null ? null : Number(body.latitude);
    const longitude = locationPrecision === 'none' || body.longitude == null ? null : Number(body.longitude);

    if (title.length < 5 || description.length < 15) {
      return new Response(JSON.stringify({ error: 'Title (min 5 chars) and description (min 15 chars) are required.' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    const adminClient = createClient(supabaseUrl, serviceKey);

    // Run AI analysis on PII-scrubbed text (or fallback)
    const ai = ruleBasedAnalyze(title, description, category);

    const rawCode = generateRandomCode(16);
    const accessCode = `${rawCode.slice(0, 4)}-${rawCode.slice(4, 8)}-${rawCode.slice(8, 12)}-${rawCode.slice(12, 16)}`;
    const accessTokenHash = await sha256Hex(accessCode);

    const year = new Date().getUTCFullYear();
    const trackingId = `CF-${year}-${generateRandomCode(8)}`;

    const { data: created, error: insertErr } = await adminClient
      .from('complaints')
      .insert({
        tracking_id: trackingId,
        citizen_id: null,
        is_anonymous: true,
        access_token_hash: accessTokenHash,
        title,
        description,
        category,
        status: 'Submitted',
        priority: ai.severity,
        ai_predicted_category: ai.predicted_category,
        ai_severity: ai.severity,
        ai_recommended_department: ai.recommended_department,
        ai_confidence: ai.confidence,
        ai_analysis_method: ai.analysis_method,
        ai_summary: ai.summary,
        ai_analyzed_at: ai.analyzed_at,
        latitude,
        longitude,
        location_address: locationAddress,
        ward,
        location_precision: locationPrecision,
      })
      .select('id, tracking_id, category, priority, status, ai_predicted_category, ai_severity, ai_recommended_department, ai_analysis_method, ai_summary, location_precision, created_at')
      .single();

    if (insertErr || !created) {
      throw new Error('Failed to persist complaint');
    }

    // Optional stripped image upload (base64 encoded clean JPEG/PNG from client canvas)
    if (body.image_base64 && typeof body.image_base64 === 'string') {
      const mime = body.image_mime === 'image/png' ? 'image/png' : 'image/jpeg';
      const ext = mime === 'image/png' ? 'png' : 'jpg';
      const base64Data = body.image_base64.replace(/^data:image\/\w+;base64,/, '');
      const binary = Uint8Array.from(atob(base64Data), (c) => c.charCodeAt(0));
      if (binary.byteLength <= 5 * 1024 * 1024) {
        const storagePath = `anonymous/${created.id}/${Date.now()}.${ext}`;
        const { error: upErr } = await adminClient.storage
          .from('complaint-images')
          .upload(storagePath, binary, { contentType: mime, upsert: false });
        if (!upErr) {
          const { data: pub } = adminClient.storage.from('complaint-images').getPublicUrl(storagePath);
          await adminClient.from('complaint_images').insert({
            complaint_id: created.id,
            storage_path: storagePath,
            public_url: pub.publicUrl,
            uploaded_by: null,
          });
        }
      }
    }

    return new Response(
      JSON.stringify({
        complaint: created,
        tracking_id: created.tracking_id,
        access_code: accessCode,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch {
    // Do not log raw request payload or user text
    return new Response(JSON.stringify({ error: 'Unable to submit anonymous complaint.' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
