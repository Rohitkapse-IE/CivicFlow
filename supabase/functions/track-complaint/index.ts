// Supabase Edge Function: track-complaint
// Dual-token anonymous complaint retrieval & post-resolution feedback endpoint.
// Requires BOTH Tracking ID and Secret Access Code to prevent enumeration.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const trackingId = String(body.tracking_id ?? '').trim().toUpperCase();
    const accessCode = String(body.access_code ?? '').trim().toUpperCase();
    const action = body.action === 'submit_feedback' ? 'submit_feedback' : 'track';

    if (!/^(?:CF|SLA)-\d{4}-[A-Z0-9]{4,10}$/.test(trackingId) || accessCode.length < 8) {
      return new Response(
        JSON.stringify({ error: 'Valid Tracking ID and Secret Access Code are required.' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const supabase = createClient(supabaseUrl, anonKey);

    if (action === 'submit_feedback') {
      const { data, error } = await supabase.rpc('submit_anonymous_feedback', {
        p_tracking_id: trackingId,
        p_access_code: accessCode,
        p_rating: Number(body.rating),
        p_comments: body.comments ? String(body.comments).slice(0, 1000) : null,
      });
      if (error) {
        return new Response(JSON.stringify({ error: error.message }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({ feedback: data }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { data, error } = await supabase.rpc('track_complaint_secure', {
      p_tracking_id: trackingId,
      p_access_code: accessCode,
    });

    if (error) {
      return new Response(JSON.stringify({ error: 'Unable to verify ticket.' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (!data) {
      return new Response(
        JSON.stringify({ error: 'No complaint matched that Tracking ID and Access Code.' }),
        {
          status: 404,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    return new Response(JSON.stringify(data), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch {
    return new Response(JSON.stringify({ error: 'Request could not be processed.' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
