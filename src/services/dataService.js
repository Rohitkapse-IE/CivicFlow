import { supabase, isSupabaseConfigured } from '../lib/supabase.js';
import {
  analyzeComplaintRuleBased,
  findPotentialDuplicatesLocal,
  scrubTextForAI,
} from '../utils/aiEngine.js';
import { generateTrackingId } from '../utils/formatters.js';
import {
  approximateCoordinates,
  generateAccessCode,
  hashAccessCode,
} from '../utils/privacyShield.js';
import { createInitialDemoState } from './demoSeed.js';

const DEMO_DB_KEY = 'cf_demo_db_v2';
const DEMO_SESSION_KEY = 'cf_demo_session_v2';
const DEVICE_RECEIPTS_KEY = 'cf_device_receipts_v1';

function loadDemoDb() {
  try {
    const raw = localStorage.getItem(DEMO_DB_KEY);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch {
    // ignore storage errors
  }
  const initial = createInitialDemoState();
  saveDemoDb(initial);
  return initial;
}

function saveDemoDb(db) {
  try {
    localStorage.setItem(DEMO_DB_KEY, JSON.stringify(db));
  } catch {
    // ignore quota errors
  }
}

export function resetDemoDatabase() {
  const initial = createInitialDemoState();
  saveDemoDb(initial);
  return initial;
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.readAsDataURL(file);
  });
}

/**
 * Strips all reporter PII from admin-facing enriched complaint objects.
 */
function enrichDemoComplaintsAnonymous(db) {
  const deptMap = new Map(db.departments.map((d) => [d.id, d]));
  const feedbackMap = new Map(db.feedback.map((f) => [f.complaint_id, f]));

  return db.complaints
    .map((c) => {
      const dept = c.assigned_department_id ? deptMap.get(c.assigned_department_id) : null;
      const history = db.status_history
        .filter((h) => h.complaint_id === c.id)
        .sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
      // Never include access_token_hash or reporter identity fields in admin projections
      const { access_token_hash: _hash, citizen_id: _cid, ...safeComplaint } = c;
      return {
        ...safeComplaint,
        reporter_label: 'Anonymous Citizen',
        department_name: dept?.name || null,
        status_history: history,
        feedback: feedbackMap.get(c.id) || null,
      };
    })
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
}

// ============================================================================
// Device-Local Receipts (Optional Browser-Only Convenience, Never Synced)
// ============================================================================
export function getSavedDeviceReceipts() {
  try {
    const raw = localStorage.getItem(DEVICE_RECEIPTS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveDeviceReceipt(receipt) {
  try {
    const current = getSavedDeviceReceipts();
    const filtered = current.filter((r) => r.tracking_id !== receipt.tracking_id);
    filtered.unshift({
      tracking_id: receipt.tracking_id,
      access_code: receipt.access_code,
      title: receipt.title,
      category: receipt.category,
      created_at: receipt.created_at || new Date().toISOString(),
    });
    localStorage.setItem(DEVICE_RECEIPTS_KEY, JSON.stringify(filtered.slice(0, 20)));
  } catch {
    // ignore storage errors
  }
}

export function clearDeviceReceipts() {
  try {
    localStorage.removeItem(DEVICE_RECEIPTS_KEY);
  } catch {
    // ignore
  }
}

// ============================================================================
// AI Analysis & Duplicate Detection (PII-Scrubbed)
// ============================================================================
export async function analyzeComplaint({ title, description, category }) {
  const safeTitle = scrubTextForAI(title);
  const safeDescription = scrubTextForAI(description);

  if (isSupabaseConfigured && supabase) {
    try {
      const { data, error } = await supabase.functions.invoke('analyze-complaint', {
        body: { title: safeTitle, description: safeDescription, category },
      });
      if (!error && data && data.predicted_category && data.severity) {
        return data;
      }
    } catch {
      // Fall back safely to rule-based analysis
    }
  }
  return analyzeComplaintRuleBased({
    title: safeTitle,
    description: safeDescription,
    category,
  });
}

export async function getSystemSettings() {
  if (isSupabaseConfigured && supabase) {
    const { data } = await supabase
      .from('system_settings')
      .select('value')
      .eq('key', 'duplicate_detection')
      .maybeSingle();
    if (data?.value) return data.value;
  }
  const db = loadDemoDb();
  return db.settings.duplicate_detection;
}

export async function updateSystemSettings(duplicateDetectionConfig) {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('system_settings')
      .upsert({
        key: 'duplicate_detection',
        value: duplicateDetectionConfig,
        updated_at: new Date().toISOString(),
      })
      .select('value')
      .single();
    if (error) throw error;
    return data.value;
  }
  const db = loadDemoDb();
  db.settings.duplicate_detection = duplicateDetectionConfig;
  saveDemoDb(db);
  return db.settings.duplicate_detection;
}

// ============================================================================
// Public Stats & Dual-Token Anonymous Tracking
// ============================================================================
export async function fetchPublicStats() {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.rpc('get_public_platform_stats');
    if (!error && data) {
      return { ...data, isDemoData: false };
    }
  }
  const db = loadDemoDb();
  const total = db.complaints.length;
  const resolved = db.complaints.filter((c) => c.status === 'Resolved').length;
  const inProgress = db.complaints.filter((c) =>
    ['Under Review', 'In Progress'].includes(c.status)
  ).length;
  const critical = db.complaints.filter(
    (c) => c.priority === 'CRITICAL' && !['Resolved', 'Rejected'].includes(c.status)
  ).length;

  const resolvedItems = db.complaints.filter((c) => c.resolved_at && c.created_at);
  const avgHours = resolvedItems.length
    ? Number(
        (
          resolvedItems.reduce(
            (sum, c) => sum + (new Date(c.resolved_at) - new Date(c.created_at)) / 3600000,
            0
          ) / resolvedItems.length
        ).toFixed(1)
      )
    : 0;

  return {
    total_complaints: total,
    resolved_complaints: resolved,
    in_progress_complaints: inProgress,
    critical_complaints: critical,
    avg_resolution_hours: avgHours,
    isDemoData: true,
  };
}

/**
 * Retrieves an anonymous complaint strictly using BOTH Tracking ID and Secret Access Code.
 * Prevents enumeration and leaks zero reporter PII.
 */
export async function trackComplaintSecure(trackingId, accessCode) {
  const cleanId = (trackingId || '').trim().toUpperCase();
  const cleanCode = (accessCode || '').trim().toUpperCase();
  if (!cleanId || !cleanCode) {
    throw new Error('Both Tracking ID and Secret Access Code are required.');
  }

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.rpc('track_complaint_secure', {
      p_tracking_id: cleanId,
      p_access_code: cleanCode,
    });
    if (error) throw new Error('Unable to look up complaint status.');
    return data;
  }

  const db = loadDemoDb();
  const codeHash = await hashAccessCode(cleanCode);
  const foundRaw = db.complaints.find(
    (c) =>
      c.tracking_id.toUpperCase() === cleanId &&
      c.access_token_hash &&
      c.access_token_hash === codeHash
  );

  if (!foundRaw) return null;

  const enriched = enrichDemoComplaintsAnonymous(db).find((c) => c.id === foundRaw.id);
  if (!enriched) return null;

  return {
    tracking_id: enriched.tracking_id,
    title: enriched.title,
    category: enriched.category,
    status: enriched.status,
    priority: enriched.priority,
    location_address: enriched.location_address,
    ward: enriched.ward,
    location_precision: enriched.location_precision,
    ai_recommended_department: enriched.ai_recommended_department,
    ai_summary: enriched.ai_summary,
    department_name: enriched.department_name,
    resolution_notes: enriched.resolution_notes,
    resolved_at: enriched.resolved_at,
    created_at: enriched.created_at,
    updated_at: enriched.updated_at,
    has_feedback: Boolean(enriched.feedback),
    feedback: enriched.feedback,
    status_history: enriched.status_history.map((h) => ({
      id: h.id,
      old_status: h.old_status,
      new_status: h.new_status,
      change_type: h.change_type,
      notes: h.notes,
      created_at: h.created_at,
    })),
  };
}

export async function submitAnonymousFeedback({ trackingId, accessCode, rating, comments }) {
  const cleanId = (trackingId || '').trim().toUpperCase();
  const cleanCode = (accessCode || '').trim().toUpperCase();

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.rpc('submit_anonymous_feedback', {
      p_tracking_id: cleanId,
      p_access_code: cleanCode,
      p_rating: Number(rating),
      p_comments: comments?.trim() || null,
    });
    if (error) throw new Error(error.message);
    return data;
  }

  const db = loadDemoDb();
  const codeHash = await hashAccessCode(cleanCode);
  const complaint = db.complaints.find(
    (c) =>
      c.tracking_id.toUpperCase() === cleanId &&
      c.access_token_hash &&
      c.access_token_hash === codeHash
  );
  if (!complaint) throw new Error('Invalid Tracking ID or Secret Access Code.');
  if (complaint.status !== 'Resolved') {
    throw new Error('Feedback can only be submitted after complaint resolution.');
  }
  if (db.feedback.some((f) => f.complaint_id === complaint.id)) {
    throw new Error('Feedback has already been submitted for this complaint.');
  }

  const entry = {
    id: `fb-${Date.now()}`,
    complaint_id: complaint.id,
    citizen_id: null,
    submitted_anonymously: true,
    rating: Number(rating),
    comments: comments?.trim() || '',
    created_at: new Date().toISOString(),
  };
  db.feedback.push(entry);
  saveDemoDb(db);
  return entry;
}

// ============================================================================
// Anonymous Guest Complaint Submission (Zero Account Required)
// ============================================================================
export async function submitAnonymousComplaint(payload, cleanPhotoFile = null) {
  const locationPrecision = ['exact', 'approximate', 'none'].includes(payload.location_precision)
    ? payload.location_precision
    : payload.latitude != null && payload.longitude != null
      ? 'approximate'
      : 'none';

  let finalLat = null;
  let finalLng = null;
  if (locationPrecision === 'exact' && payload.latitude != null && payload.longitude != null) {
    finalLat = Number(Number(payload.latitude).toFixed(6));
    finalLng = Number(Number(payload.longitude).toFixed(6));
  } else if (
    locationPrecision === 'approximate' &&
    payload.latitude != null &&
    payload.longitude != null
  ) {
    const approx = approximateCoordinates(payload.latitude, payload.longitude, 400);
    if (approx) {
      finalLat = approx.lat;
      finalLng = approx.lng;
    }
  }

  const aiResult = await analyzeComplaint({
    title: payload.title,
    description: payload.description,
    category: payload.category,
  });

  if (isSupabaseConfigured && supabase) {
    let imageBase64 = null;
    let imageMime = null;
    if (cleanPhotoFile) {
      imageBase64 = await fileToDataUrl(cleanPhotoFile);
      imageMime = cleanPhotoFile.type || 'image/jpeg';
    }

    const { data, error } = await supabase.functions.invoke('submit-anonymous-complaint', {
      body: {
        title: payload.title.trim(),
        description: payload.description.trim(),
        category: payload.category,
        location_address: payload.location_address?.trim() || null,
        ward: payload.ward?.trim() || null,
        latitude: finalLat,
        longitude: finalLng,
        location_precision: locationPrecision,
        image_base64: imageBase64,
        image_mime: imageMime,
      },
    });
    if (error || !data?.tracking_id || !data?.access_code) {
      throw new Error(error?.message || 'Unable to submit anonymous complaint.');
    }
    return data;
  }

  // Local Demo Mode
  const db = loadDemoDb();
  const existingSet = new Set(db.complaints.map((c) => c.tracking_id));
  const trackingId = generateTrackingId(existingSet);
  const accessCode = generateAccessCode();
  const accessTokenHash = await hashAccessCode(accessCode);
  const now = new Date().toISOString();

  let uploadedImages = [];
  if (cleanPhotoFile) {
    const dataUrl = await fileToDataUrl(cleanPhotoFile);
    uploadedImages = [
      {
        id: `img-${Date.now()}`,
        public_url: dataUrl,
        storage_path: `anonymous/${cleanPhotoFile.name}`,
        created_at: now,
      },
    ];
  }

  const newComplaint = {
    id: `cmp-${Date.now()}`,
    tracking_id: trackingId,
    access_token_hash: accessTokenHash,
    citizen_id: null,
    is_anonymous: true,
    location_precision: locationPrecision,
    title: payload.title.trim(),
    description: payload.description.trim(),
    category: payload.category,
    status: 'Submitted',
    priority: aiResult.severity || 'MEDIUM',
    ai_predicted_category: aiResult.predicted_category,
    ai_severity: aiResult.severity,
    ai_recommended_department: aiResult.recommended_department,
    ai_confidence: aiResult.confidence ?? null,
    ai_analysis_method: aiResult.analysis_method,
    ai_summary: aiResult.summary,
    ai_analyzed_at: aiResult.analyzed_at || now,
    latitude: finalLat,
    longitude: finalLng,
    location_address: payload.location_address?.trim() || null,
    ward: payload.ward?.trim() || null,
    assigned_department_id: null,
    assigned_officer: null,
    resolution_notes: null,
    resolved_at: null,
    created_at: now,
    updated_at: now,
    images: uploadedImages,
  };

  db.complaints.unshift(newComplaint);
  db.status_history.push({
    id: `hist-${Date.now()}`,
    complaint_id: newComplaint.id,
    old_status: null,
    new_status: 'Submitted',
    change_type: 'status',
    changed_by: null,
    notes: 'Complaint submitted anonymously.',
    created_at: now,
  });

  // Duplicate scan against unresolved complaints
  const dupMatches = findPotentialDuplicatesLocal(
    newComplaint,
    db.complaints,
    db.settings.duplicate_detection
  );

  if (dupMatches.length > 0) {
    const top = dupMatches[0];
    const existingGroup = db.duplicate_groups.find(
      (g) =>
        g.status !== 'dismissed' &&
        g.members.some((m) => m.complaint_id === top.complaint_id)
    );

    if (existingGroup) {
      existingGroup.members.push({
        id: `dgm-${Date.now()}`,
        group_id: existingGroup.id,
        complaint_id: newComplaint.id,
        similarity_score: top.similarity_score,
        distance_meters: top.distance_meters,
        match_method: top.match_method,
        is_primary: false,
      });
    } else {
      const groupId = `dup-grp-${Date.now()}`;
      db.duplicate_groups.unshift({
        id: groupId,
        title: `Potential duplicates: ${top.title.slice(0, 60)}`,
        primary_complaint_id: top.complaint_id,
        category: newComplaint.category,
        status: 'suggested',
        created_at: now,
        members: [
          {
            id: `dgm-${Date.now()}-1`,
            group_id: groupId,
            complaint_id: top.complaint_id,
            similarity_score: 1.0,
            distance_meters: 0,
            match_method: top.match_method,
            is_primary: true,
          },
          {
            id: `dgm-${Date.now()}-2`,
            group_id: groupId,
            complaint_id: newComplaint.id,
            similarity_score: top.similarity_score,
            distance_meters: top.distance_meters,
            match_method: top.match_method,
            is_primary: false,
          },
        ],
      });
    }
  }

  saveDemoDb(db);

  const { access_token_hash: _h, citizen_id: _c, ...safeView } = newComplaint;
  return {
    complaint: safeView,
    tracking_id: trackingId,
    access_code: accessCode,
    detected_duplicates: dupMatches,
  };
}

/**
 * Preview potential duplicates safely before submission using only non-identifying text & location.
 */
export async function checkPotentialDuplicatesPreview(draftComplaint) {
  const settings = await getSystemSettings();
  if (isSupabaseConfigured && supabase) {
    return [];
  }
  const db = loadDemoDb();
  return findPotentialDuplicatesLocal(draftComplaint, db.complaints, settings);
}

// ============================================================================
// Authority Authentication & Profiles (Admin Only)
// ============================================================================
export function getDemoSessionUser() {
  try {
    const raw = localStorage.getItem(DEMO_SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function demoLogin(email, _password) {
  const db = loadDemoDb();
  const profile = db.profiles.find(
    (p) => p.email.toLowerCase() === email.trim().toLowerCase()
  );
  if (!profile) {
    throw new Error('Authority account not found in Demo Mode. Use admin@demo.local.');
  }
  localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(profile));
  return profile;
}

export function demoLogout() {
  localStorage.removeItem(DEMO_SESSION_KEY);
}

export async function updateUserProfile(userId, updates) {
  const payload = {
    full_name: updates.full_name?.trim(),
    phone: updates.phone?.trim() || null,
    ward_locality: updates.ward_locality?.trim() || null,
  };

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('profiles')
      .update(payload)
      .eq('id', userId)
      .select('*')
      .single();
    if (error) throw error;
    return data;
  }

  const db = loadDemoDb();
  const idx = db.profiles.findIndex((p) => p.id === userId);
  if (idx === -1) throw new Error('Profile not found');
  db.profiles[idx] = { ...db.profiles[idx], ...payload };
  saveDemoDb(db);
  localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(db.profiles[idx]));
  return db.profiles[idx];
}

// ============================================================================
// Admin Operations (Zero Complainant PII Exposed)
// ============================================================================
export async function fetchAllComplaintsAdmin() {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('complaints')
      .select(`
        id,
        tracking_id,
        title,
        description,
        category,
        status,
        priority,
        ai_predicted_category,
        ai_severity,
        ai_recommended_department,
        ai_confidence,
        ai_analysis_method,
        ai_summary,
        ai_analyzed_at,
        latitude,
        longitude,
        location_address,
        ward,
        location_precision,
        is_anonymous,
        assigned_department_id,
        assigned_officer,
        resolution_notes,
        resolved_at,
        created_at,
        updated_at,
        departments(name),
        complaint_images(id, public_url, storage_path, created_at),
        complaint_status_history(id, old_status, new_status, old_priority, new_priority, change_type, notes, created_at),
        feedback(id, rating, comments, created_at)
      `)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return (data || []).map((row) => ({
      ...row,
      reporter_label: 'Anonymous Citizen',
      department_name: row.departments?.name || null,
      images: row.complaint_images || [],
      status_history: (row.complaint_status_history || []).sort(
        (a, b) => new Date(a.created_at) - new Date(b.created_at)
      ),
      feedback: Array.isArray(row.feedback) ? row.feedback[0] || null : row.feedback,
    }));
  }

  const db = loadDemoDb();
  return enrichDemoComplaintsAnonymous(db);
}

export async function fetchComplaintById(complaintId) {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('complaints')
      .select(`
        id,
        tracking_id,
        title,
        description,
        category,
        status,
        priority,
        ai_predicted_category,
        ai_severity,
        ai_recommended_department,
        ai_confidence,
        ai_analysis_method,
        ai_summary,
        ai_analyzed_at,
        latitude,
        longitude,
        location_address,
        ward,
        location_precision,
        is_anonymous,
        assigned_department_id,
        assigned_officer,
        resolution_notes,
        resolved_at,
        created_at,
        updated_at,
        departments(name),
        complaint_images(id, public_url, storage_path, created_at),
        complaint_status_history(id, old_status, new_status, old_priority, new_priority, change_type, notes, created_at),
        feedback(id, rating, comments, created_at)
      `)
      .eq('id', complaintId)
      .single();

    if (error) throw error;
    return {
      ...data,
      reporter_label: 'Anonymous Citizen',
      department_name: data.departments?.name || null,
      images: data.complaint_images || [],
      status_history: (data.complaint_status_history || []).sort(
        (a, b) => new Date(a.created_at) - new Date(b.created_at)
      ),
      feedback: Array.isArray(data.feedback) ? data.feedback[0] || null : data.feedback,
    };
  }

  const db = loadDemoDb();
  const found = enrichDemoComplaintsAnonymous(db).find((c) => c.id === complaintId);
  if (!found) throw new Error('Complaint not found');
  return found;
}

export async function adminUpdateComplaint(complaintId, changes, adminUser) {
  if (isSupabaseConfigured && supabase) {
    try {
      const { data, error } = await supabase.functions.invoke('admin-action', {
        body: { complaint_id: complaintId, ...changes },
      });
      if (!error && data?.complaint) {
        return fetchComplaintById(complaintId);
      }
    } catch {
      // Fallback to direct RLS-protected admin queries
    }

    const existing = await fetchComplaintById(complaintId);
    const updates = {};
    const historyRows = [];

    if (changes.status && changes.status !== existing.status) {
      updates.status = changes.status;
      if (changes.status === 'Resolved') {
        updates.resolved_at = new Date().toISOString();
      }
      historyRows.push({
        complaint_id: complaintId,
        old_status: existing.status,
        new_status: changes.status,
        change_type: 'status',
        changed_by: adminUser.id,
        notes: changes.notes || `Status changed from ${existing.status} to ${changes.status}`,
      });
    }

    if (changes.resolution_notes !== undefined) {
      updates.resolution_notes = changes.resolution_notes;
    }

    if (changes.priority && changes.priority !== existing.priority) {
      updates.priority = changes.priority;
      historyRows.push({
        complaint_id: complaintId,
        old_status: existing.status,
        new_status: updates.status || existing.status,
        old_priority: existing.priority,
        new_priority: changes.priority,
        change_type: 'priority',
        changed_by: adminUser.id,
        notes: changes.notes || `Priority overridden from ${existing.priority} to ${changes.priority}`,
      });
    }

    if (
      changes.assigned_department_id !== undefined &&
      (changes.assigned_department_id !== existing.assigned_department_id ||
        changes.assigned_officer !== existing.assigned_officer)
    ) {
      updates.assigned_department_id = changes.assigned_department_id || null;
      updates.assigned_officer = changes.assigned_officer || null;
      if (changes.assigned_department_id) {
        await supabase.from('assignments').insert({
          complaint_id: complaintId,
          department_id: changes.assigned_department_id,
          officer_name: changes.assigned_officer || null,
          assigned_by: adminUser.id,
          notes: changes.notes || null,
        });
      }
      historyRows.push({
        complaint_id: complaintId,
        old_status: existing.status,
        new_status: updates.status || existing.status,
        change_type: 'assignment',
        changed_by: adminUser.id,
        notes: changes.notes || `Assigned department / officer (${changes.assigned_officer || 'Dept'})`,
      });
    }

    if (Object.keys(updates).length > 0) {
      const { error } = await supabase.from('complaints').update(updates).eq('id', complaintId);
      if (error) throw error;
    }

    if (historyRows.length > 0) {
      await supabase.from('complaint_status_history').insert(historyRows);
    }

    return fetchComplaintById(complaintId);
  }

  // Local Demo Mode
  const db = loadDemoDb();
  const idx = db.complaints.findIndex((c) => c.id === complaintId);
  if (idx === -1) throw new Error('Complaint not found');
  const existing = db.complaints[idx];
  const now = new Date().toISOString();

  const updated = { ...existing, updated_at: now };

  if (changes.status && changes.status !== existing.status) {
    updated.status = changes.status;
    if (changes.status === 'Resolved') {
      updated.resolved_at = now;
    }
    db.status_history.push({
      id: `hist-${Date.now()}-s`,
      complaint_id: complaintId,
      old_status: existing.status,
      new_status: changes.status,
      change_type: 'status',
      changed_by: adminUser.id,
      notes: changes.notes || `Status updated from ${existing.status} to ${changes.status}.`,
      created_at: now,
    });
  }

  if (changes.resolution_notes !== undefined) {
    updated.resolution_notes = changes.resolution_notes;
  }

  if (changes.priority && changes.priority !== existing.priority) {
    updated.priority = changes.priority;
    db.status_history.push({
      id: `hist-${Date.now()}-p`,
      complaint_id: complaintId,
      old_status: existing.status,
      new_status: updated.status,
      old_priority: existing.priority,
      new_priority: changes.priority,
      change_type: 'priority',
      changed_by: adminUser.id,
      notes: changes.notes || `Priority changed from ${existing.priority} to ${changes.priority}.`,
      created_at: now,
    });
  }

  if (
    changes.assigned_department_id !== undefined &&
    (changes.assigned_department_id !== existing.assigned_department_id ||
      changes.assigned_officer !== existing.assigned_officer)
  ) {
    updated.assigned_department_id = changes.assigned_department_id || null;
    updated.assigned_officer = changes.assigned_officer || null;
    const dept = db.departments.find((d) => d.id === changes.assigned_department_id);
    db.status_history.push({
      id: `hist-${Date.now()}-a`,
      complaint_id: complaintId,
      old_status: existing.status,
      new_status: updated.status,
      change_type: 'assignment',
      changed_by: adminUser.id,
      notes:
        changes.notes ||
        `Assigned to ${dept?.name || 'Unassigned'}${changes.assigned_officer ? ` (${changes.assigned_officer})` : ''}.`,
      created_at: now,
    });
  }

  db.complaints[idx] = updated;
  saveDemoDb(db);
  return enrichDemoComplaintsAnonymous(db).find((c) => c.id === complaintId);
}

// ============================================================================
// Departments & Duplicate Groups
// ============================================================================
export async function fetchDepartments() {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('departments')
      .select('*')
      .order('name', { ascending: true });
    if (error) throw error;
    return data || [];
  }
  return loadDemoDb().departments;
}

export async function createOrUpdateDepartment(dept) {
  if (isSupabaseConfigured && supabase) {
    if (dept.id) {
      const { data, error } = await supabase
        .from('departments')
        .update({
          name: dept.name,
          description: dept.description,
          contact_email: dept.contact_email,
          lead_officer: dept.lead_officer,
          officers: dept.officers || [],
          categories: dept.categories || [],
          is_active: dept.is_active ?? true,
        })
        .eq('id', dept.id)
        .select('*')
        .single();
      if (error) throw error;
      return data;
    }
    const { data, error } = await supabase
      .from('departments')
      .insert({
        name: dept.name,
        description: dept.description,
        contact_email: dept.contact_email,
        lead_officer: dept.lead_officer,
        officers: dept.officers || [],
        categories: dept.categories || [],
        is_active: dept.is_active ?? true,
      })
      .select('*')
      .single();
    if (error) throw error;
    return data;
  }

  const db = loadDemoDb();
  if (dept.id) {
    const idx = db.departments.findIndex((d) => d.id === dept.id);
    if (idx !== -1) {
      db.departments[idx] = { ...db.departments[idx], ...dept };
      saveDemoDb(db);
      return db.departments[idx];
    }
  }
  const newDept = {
    ...dept,
    id: `dept-${Date.now()}`,
    is_active: dept.is_active ?? true,
  };
  db.departments.push(newDept);
  saveDemoDb(db);
  return newDept;
}

export async function fetchDuplicateGroups() {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('duplicate_groups')
      .select(`
        *,
        duplicate_group_members(
          id,
          group_id,
          complaint_id,
          similarity_score,
          distance_meters,
          match_method,
          is_primary,
          complaints(id, tracking_id, title, description, category, status, priority, location_address, created_at, latitude, longitude)
        )
      `)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return (data || []).map((g) => ({
      ...g,
      members: (g.duplicate_group_members || []).map((m) => ({
        ...m,
        complaint: m.complaints,
      })),
    }));
  }

  const db = loadDemoDb();
  const enriched = enrichDemoComplaintsAnonymous(db);
  const cMap = new Map(enriched.map((c) => [c.id, c]));

  return db.duplicate_groups.map((g) => ({
    ...g,
    members: g.members
      .map((m) => ({
        ...m,
        complaint: cMap.get(m.complaint_id) || null,
      }))
      .filter((m) => m.complaint),
  }));
}

export async function findDuplicatesForComplaint(complaint) {
  const settings = await getSystemSettings();
  const all = await fetchAllComplaintsAdmin();
  return findPotentialDuplicatesLocal(complaint, all, settings);
}

export async function runGlobalDuplicateScan() {
  const settings = await getSystemSettings();
  const all = await fetchAllComplaintsAdmin();
  const unresolved = all.filter((c) => !['Resolved', 'Rejected'].includes(c.status));

  if (isSupabaseConfigured && supabase) {
    let created = 0;
    for (const c of unresolved.slice(0, 20)) {
      const { data } = await supabase.functions.invoke('detect-duplicates', {
        body: { complaint_id: c.id },
      });
      if (data?.created_group_id) created++;
    }
    return { scanned: unresolved.length, new_groups: created };
  }

  const db = loadDemoDb();
  let newGroups = 0;
  for (const c of unresolved) {
    const matches = findPotentialDuplicatesLocal(c, unresolved, settings);
    if (matches.length === 0) continue;
    const top = matches[0];

    const alreadyGrouped = db.duplicate_groups.some(
      (g) =>
        g.members.some((m) => m.complaint_id === c.id) &&
        g.members.some((m) => m.complaint_id === top.complaint_id)
    );
    if (alreadyGrouped) continue;

    const groupId = `dup-grp-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    db.duplicate_groups.unshift({
      id: groupId,
      title: `Potential duplicates: ${top.title.slice(0, 60)}`,
      primary_complaint_id: top.complaint_id,
      category: c.category,
      status: 'suggested',
      created_at: new Date().toISOString(),
      members: [
        {
          id: `dgm-${Date.now()}-a`,
          group_id: groupId,
          complaint_id: top.complaint_id,
          similarity_score: 1.0,
          distance_meters: 0,
          match_method: top.match_method,
          is_primary: true,
        },
        {
          id: `dgm-${Date.now()}-b`,
          group_id: groupId,
          complaint_id: c.id,
          similarity_score: top.similarity_score,
          distance_meters: top.distance_meters,
          match_method: top.match_method,
          is_primary: false,
        },
      ],
    });
    newGroups++;
  }
  saveDemoDb(db);
  return { scanned: unresolved.length, new_groups: newGroups };
}

export async function updateDuplicateGroupStatus(groupId, status, primaryComplaintId = null) {
  if (isSupabaseConfigured && supabase) {
    const updates = { status, updated_at: new Date().toISOString() };
    if (primaryComplaintId) updates.primary_complaint_id = primaryComplaintId;
    const { error } = await supabase.from('duplicate_groups').update(updates).eq('id', groupId);
    if (error) throw error;
    return;
  }

  const db = loadDemoDb();
  const grp = db.duplicate_groups.find((g) => g.id === groupId);
  if (!grp) throw new Error('Duplicate group not found');
  grp.status = status;
  if (primaryComplaintId) {
    grp.primary_complaint_id = primaryComplaintId;
    grp.members = grp.members.map((m) => ({
      ...m,
      is_primary: m.complaint_id === primaryComplaintId,
    }));
  }
  saveDemoDb(db);
}
