// Supabase Edge Function: admin-action
// Privileged server-side handler for admin status changes, priority overrides,
// department assignments, and audit logging (supports anonymous complaints with NULL citizen_id).

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const VALID_STATUSES = ['Submitted', 'Under Review', 'In Progress', 'Resolved', 'Rejected'];
const VALID_PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Missing Authorization header' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: { user }, error: authErr } = await userClient.auth.getUser();
    if (authErr || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const adminClient = createClient(supabaseUrl, serviceKey);
    const { data: profile } = await adminClient
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    if (profile?.role !== 'admin') {
      return new Response(JSON.stringify({ error: 'Forbidden: Admin privileges required' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const body = await req.json();
    const { complaint_id, status, priority, assigned_department_id, assigned_officer, notes, resolution_notes } = body;

    if (!complaint_id) {
      return new Response(JSON.stringify({ error: 'complaint_id is required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { data: existing, error: fetchErr } = await adminClient
      .from('complaints')
      .select('*')
      .eq('id', complaint_id)
      .single();

    if (fetchErr || !existing) {
      return new Response(JSON.stringify({ error: 'Complaint not found' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const updates: Record<string, unknown> = {};
    const historyEntries: Array<Record<string, unknown>> = [];

    if (status && VALID_STATUSES.includes(status) && status !== existing.status) {
      updates.status = status;
      if (status === 'Resolved') {
        updates.resolved_at = new Date().toISOString();
      }
      if (resolution_notes !== undefined) {
        updates.resolution_notes = resolution_notes;
      }
      historyEntries.push({
        complaint_id,
        old_status: existing.status,
        new_status: status,
        change_type: 'status',
        changed_by: user.id,
        notes: notes || `Status updated from ${existing.status} to ${status}`,
      });
    } else if (resolution_notes !== undefined && resolution_notes !== existing.resolution_notes) {
      updates.resolution_notes = resolution_notes;
    }

    if (priority && VALID_PRIORITIES.includes(priority) && priority !== existing.priority) {
      updates.priority = priority;
      historyEntries.push({
        complaint_id,
        old_status: existing.status,
        new_status: updates.status ?? existing.status,
        old_priority: existing.priority,
        new_priority: priority,
        change_type: 'priority',
        changed_by: user.id,
        notes: notes || `Priority overridden from ${existing.priority} to ${priority}`,
      });
    }

    if (
      assigned_department_id !== undefined &&
      (assigned_department_id !== existing.assigned_department_id || assigned_officer !== existing.assigned_officer)
    ) {
      updates.assigned_department_id = assigned_department_id || null;
      updates.assigned_officer = assigned_officer || null;
      if (assigned_department_id) {
        await adminClient.from('assignments').insert({
          complaint_id,
          department_id: assigned_department_id,
          officer_name: assigned_officer || null,
          assigned_by: user.id,
          notes: notes || null,
        });
      }
      historyEntries.push({
        complaint_id,
        old_status: existing.status,
        new_status: updates.status ?? existing.status,
        change_type: 'assignment',
        changed_by: user.id,
        notes: notes || `Assigned to department/officer ${assigned_officer || ''}`.trim(),
      });
    }

    if (Object.keys(updates).length > 0) {
      const { error: updErr } = await adminClient
        .from('complaints')
        .update(updates)
        .eq('id', complaint_id);
      if (updErr) throw updErr;
    }

    if (historyEntries.length > 0) {
      await adminClient.from('complaint_status_history').insert(historyEntries);

      // Only send account notification if complaint has a linked user account
      if (updates.status && existing.citizen_id) {
        await adminClient.from('notifications').insert({
          user_id: existing.citizen_id,
          complaint_id,
          title: `Complaint ${existing.tracking_id} updated`,
          message: `Status changed to ${updates.status}.${notes ? ` Note: ${notes}` : ''}`,
          type: updates.status === 'Resolved' ? 'resolved' : 'status_update',
        });
      }
    }

    const { data: updated } = await adminClient
      .from('complaints')
      .select('id, tracking_id, title, description, category, status, priority, ai_predicted_category, ai_severity, ai_recommended_department, ai_confidence, ai_analysis_method, ai_summary, ai_analyzed_at, latitude, longitude, location_address, ward, location_precision, is_anonymous, assigned_department_id, assigned_officer, resolution_notes, resolved_at, created_at, updated_at')
      .eq('id', complaint_id)
      .single();

    return new Response(JSON.stringify({ complaint: updated }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch {
    return new Response(JSON.stringify({ error: 'Unable to update complaint.' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
