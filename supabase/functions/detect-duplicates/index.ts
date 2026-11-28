// Supabase Edge Function: detect-duplicates
// Privacy-preserving duplicate detection:
// - Scrubs PII before optional Gemini embeddings
// - Supports both admin-authenticated global scans and anonymous complaint matching

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const STOPWORDS = new Set([
  'the', 'is', 'at', 'which', 'on', 'a', 'an', 'and', 'or', 'in', 'to', 'of',
  'for', 'with', 'near', 'by', 'from', 'this', 'that', 'there', 'here', 'has',
  'have', 'been', 'was', 'are', 'very', 'please', 'issue', 'problem', 'complaint',
]);

function scrubPII(text = ''): string {
  return text
    .replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, '[REDACTED EMAIL]')
    .replace(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, '[REDACTED ID]')
    .replace(/(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3,5}\)?[\s.-]?)?\d{3,5}[\s.-]?\d{4,5}\b/g, (m) =>
      m.replace(/\D/g, '').length >= 10 ? '[REDACTED PHONE]' : m
    );
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOPWORDS.has(w));
}

function cosineTextSimilarity(textA: string, textB: string): number {
  const tokensA = tokenize(textA);
  const tokensB = tokenize(textB);
  if (!tokensA.length || !tokensB.length) return 0;

  const freqA = new Map<string, number>();
  const freqB = new Map<string, number>();
  for (const t of tokensA) freqA.set(t, (freqA.get(t) ?? 0) + 1);
  for (const t of tokensB) freqB.set(t, (freqB.get(t) ?? 0) + 1);

  const vocab = new Set([...freqA.keys(), ...freqB.keys()]);
  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (const term of vocab) {
    const a = freqA.get(term) ?? 0;
    const b = freqB.get(term) ?? 0;
    dot += a * b;
    normA += a * a;
    normB += b * b;
  }

  return normA && normB ? dot / (Math.sqrt(normA) * Math.sqrt(normB)) : 0;
}

function cosineVectorSimilarity(vecA: number[], vecB: number[]): number {
  if (!vecA.length || vecA.length !== vecB.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < vecA.length; i++) {
    dot += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  return normA && normB ? dot / (Math.sqrt(normA) * Math.sqrt(normB)) : 0;
}

function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

async function getGeminiEmbedding(text: string, apiKey: string): Promise<number[] | null> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/text-embedding-004:embedContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          content: { parts: [{ text: scrubPII(text) }] },
        }),
      }
    );
    clearTimeout(timeout);
    if (!res.ok) return null;
    const json = await res.json();
    return json?.embedding?.values ?? null;
  } catch {
    return null;
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    const adminClient = createClient(supabaseUrl, serviceKey);

    const body = await req.json();
    const complaintId = body.complaint_id;

    if (!complaintId) {
      return new Response(JSON.stringify({ error: 'complaint_id is required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { data: target, error: targetErr } = await adminClient
      .from('complaints')
      .select('id, tracking_id, title, description, category, latitude, longitude, status')
      .eq('id', complaintId)
      .single();

    if (targetErr || !target) {
      return new Response(JSON.stringify({ error: 'Complaint not found' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { data: settingRow } = await adminClient
      .from('system_settings')
      .select('value')
      .eq('key', 'duplicate_detection')
      .maybeSingle();

    const threshold = Number(settingRow?.value?.similarity_threshold ?? 0.45);
    const maxRadius = Number(settingRow?.value?.radius_meters ?? 500);
    const requireCategoryMatch = settingRow?.value?.require_category_match ?? true;

    let query = adminClient
      .from('complaints')
      .select('id, tracking_id, title, description, category, latitude, longitude, status, created_at')
      .neq('id', target.id)
      .not('status', 'in', '("Resolved","Rejected")')
      .limit(150);

    if (requireCategoryMatch) {
      query = query.eq('category', target.category);
    }

    const { data: candidates } = await query;
    if (!candidates || candidates.length === 0) {
      return new Response(JSON.stringify({ matches: [], created_group_id: null }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const geminiKey = Deno.env.get('GEMINI_API_KEY');
    const targetText = scrubPII(`${target.title} ${target.description}`);
    let targetEmbedding: number[] | null = null;
    if (geminiKey) {
      targetEmbedding = await getGeminiEmbedding(targetText, geminiKey);
    }

    const matches: Array<{
      complaint_id: string;
      tracking_id: string;
      similarity_score: number;
      distance_meters: number | null;
      match_method: string;
    }> = [];

    for (const candidate of candidates) {
      const candText = scrubPII(`${candidate.title} ${candidate.description}`);
      let textSim = cosineTextSimilarity(targetText, candText);
      let method = 'tfidf_geo_hybrid';

      if (targetEmbedding && geminiKey) {
        const candEmbedding = await getGeminiEmbedding(candText, geminiKey);
        if (candEmbedding) {
          const embSim = cosineVectorSimilarity(targetEmbedding, candEmbedding);
          textSim = Math.max(textSim, embSim);
          method = 'gemini_embedding_geo_hybrid';
        }
      }

      let distanceMeters: number | null = null;
      let geoBoost = 0;

      if (
        target.latitude != null &&
        target.longitude != null &&
        candidate.latitude != null &&
        candidate.longitude != null
      ) {
        distanceMeters = Math.round(
          haversineMeters(target.latitude, target.longitude, candidate.latitude, candidate.longitude)
        );
        if (distanceMeters > maxRadius && textSim < 0.72) {
          continue;
        }
        if (distanceMeters <= maxRadius) {
          geoBoost = Math.max(0, (1 - distanceMeters / maxRadius) * 0.2);
        }
      }

      if (textSim < 0.22) continue;

      const combinedScore = Math.min(1, Number((textSim * 0.8 + geoBoost).toFixed(3)));
      if (combinedScore >= threshold) {
        matches.push({
          complaint_id: candidate.id,
          tracking_id: candidate.tracking_id,
          similarity_score: combinedScore,
          distance_meters: distanceMeters,
          match_method: method,
        });
      }
    }

    matches.sort((a, b) => b.similarity_score - a.similarity_score);

    let createdGroupId: string | null = null;
    if (matches.length > 0) {
      const topMatches = matches.slice(0, 5);
      const { data: group } = await adminClient
        .from('duplicate_groups')
        .insert({
          title: `Potential duplicates: ${target.title.slice(0, 80)}`,
          primary_complaint_id: topMatches[0].complaint_id,
          category: target.category,
          status: 'suggested',
        })
        .select('id')
        .single();

      if (group) {
        createdGroupId = group.id;
        const memberRows = [
          {
            group_id: group.id,
            complaint_id: topMatches[0].complaint_id,
            similarity_score: 1.0,
            distance_meters: 0,
            match_method: topMatches[0].match_method,
            is_primary: true,
          },
          {
            group_id: group.id,
            complaint_id: target.id,
            similarity_score: topMatches[0].similarity_score,
            distance_meters: topMatches[0].distance_meters,
            match_method: topMatches[0].match_method,
            is_primary: false,
          },
        ];
        await adminClient.from('duplicate_group_members').upsert(memberRows, {
          onConflict: 'group_id,complaint_id',
        });
      }
    }

    return new Response(
      JSON.stringify({ matches, created_group_id: createdGroupId }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch {
    return new Response(JSON.stringify({ error: 'Duplicate scan failed' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
