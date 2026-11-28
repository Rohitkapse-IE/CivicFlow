-- ==============================================================================
-- CivicFlow / Smart Local Agent: Privacy-First Anonymous Reporting Migration
-- Migration: 004_anonymous_privacy_schema.sql
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ------------------------------------------------------------------------------
-- 1. Decouple Complaints, Images & Feedback from Mandatory User Accounts
-- ------------------------------------------------------------------------------
ALTER TABLE public.complaints
  ALTER COLUMN citizen_id DROP NOT NULL;

ALTER TABLE public.complaints
  ADD COLUMN IF NOT EXISTS is_anonymous BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS access_token_hash TEXT,
  ADD COLUMN IF NOT EXISTS location_precision TEXT NOT NULL DEFAULT 'none'
    CHECK (location_precision IN ('exact', 'approximate', 'none')),
  ADD COLUMN IF NOT EXISTS ai_recommended_department TEXT;

CREATE INDEX IF NOT EXISTS idx_complaints_access_hash
  ON public.complaints(tracking_id, access_token_hash);

ALTER TABLE public.complaint_images
  ALTER COLUMN uploaded_by DROP NOT NULL;

ALTER TABLE public.feedback
  ALTER COLUMN citizen_id DROP NOT NULL;

ALTER TABLE public.feedback
  ADD COLUMN IF NOT EXISTS submitted_anonymously BOOLEAN NOT NULL DEFAULT TRUE;

-- ------------------------------------------------------------------------------
-- 2. Update Tracking ID Generator (High-Entropy Random Non-Sequential IDs)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.generate_tracking_id()
RETURNS TEXT
LANGUAGE plpgsql
AS $$
DECLARE
  v_year TEXT := to_char(NOW() AT TIME ZONE 'UTC', 'YYYY');
  v_code TEXT;
  v_exists BOOLEAN;
BEGIN
  LOOP
    v_code := 'CF-' || v_year || '-' || upper(substr(encode(gen_random_bytes(5), 'hex'), 1, 8));
    SELECT EXISTS(SELECT 1 FROM public.complaints WHERE tracking_id = v_code) INTO v_exists;
    EXIT WHEN NOT v_exists;
  END LOOP;
  RETURN v_code;
END;
$$;

-- Update initial status trigger to handle NULL citizen_id cleanly
CREATE OR REPLACE FUNCTION public.log_initial_complaint_status()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.complaint_status_history (
    complaint_id, old_status, new_status, changed_by, change_type, notes
  ) VALUES (
    NEW.id,
    NULL,
    NEW.status,
    NEW.citizen_id,
    'status',
    CASE
      WHEN NEW.citizen_id IS NULL THEN 'Complaint submitted anonymously.'
      ELSE 'Complaint registered.'
    END
  );
  RETURN NEW;
END;
$$;

-- ------------------------------------------------------------------------------
-- 3. Privacy-Preserving RLS Updates
-- ------------------------------------------------------------------------------
-- Drop legacy policies that expected citizen_id = auth.uid() unconditionally
DROP POLICY IF EXISTS "Citizens view own complaints and admins view all" ON public.complaints;
CREATE POLICY "Admins view all complaints and linked users view own"
  ON public.complaints FOR SELECT
  USING (
    public.is_admin()
    OR (citizen_id IS NOT NULL AND auth.uid() = citizen_id)
  );

DROP POLICY IF EXISTS "Authenticated citizens can create own complaints" ON public.complaints;
CREATE POLICY "Authenticated users can create linked complaints"
  ON public.complaints FOR INSERT
  WITH CHECK (
    auth.uid() IS NOT NULL AND auth.uid() = citizen_id
  );
-- Note: Anonymous submissions go through the server-side `submit-anonymous-complaint`
-- Edge Function (service_role) after PII scrubbing, EXIF verification, and token hashing,
-- preventing unrestricted unauthenticated table writes or spam floods.

-- Allow admins to inspect all complaint images cleanly
DROP POLICY IF EXISTS "View images of accessible complaints" ON public.complaint_images;
CREATE POLICY "Admins and owners view complaint images"
  ON public.complaint_images FOR SELECT
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.complaints c
      WHERE c.id = complaint_images.complaint_id
        AND c.citizen_id IS NOT NULL
        AND c.citizen_id = auth.uid()
    )
  );

-- ------------------------------------------------------------------------------
-- 4. Dual-Token Secure Anonymous Tracking & Feedback RPCs
-- ------------------------------------------------------------------------------
-- Revoke enumeration-prone single-ID public tracking and replace with dual-factor
-- (Tracking ID + Secret Access Code hashed via SHA-256).
CREATE OR REPLACE FUNCTION public.track_complaint_secure(
  p_tracking_id TEXT,
  p_access_code TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_clean_id TEXT := upper(trim(COALESCE(p_tracking_id, '')));
  v_clean_code TEXT := upper(trim(COALESCE(p_access_code, '')));
  v_code_hash TEXT;
  v_complaint RECORD;
  v_history JSONB;
  v_has_feedback BOOLEAN;
BEGIN
  IF v_clean_id = '' OR v_clean_code = '' THEN
    RETURN NULL;
  END IF;

  v_code_hash := encode(digest(v_clean_code, 'sha256'), 'hex');

  SELECT
    c.id,
    c.tracking_id,
    c.title,
    c.category,
    c.status,
    c.priority,
    c.location_address,
    c.ward,
    c.location_precision,
    c.ai_predicted_category,
    c.ai_recommended_department,
    c.ai_summary,
    c.resolution_notes,
    c.resolved_at,
    c.created_at,
    c.updated_at,
    d.name AS department_name
  INTO v_complaint
  FROM public.complaints c
  LEFT JOIN public.departments d ON d.id = c.assigned_department_id
  WHERE upper(trim(c.tracking_id)) = v_clean_id
    AND c.access_token_hash IS NOT NULL
    AND c.access_token_hash = v_code_hash
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id', h.id,
        'old_status', h.old_status,
        'new_status', h.new_status,
        'change_type', h.change_type,
        'notes', h.notes,
        'created_at', h.created_at
      )
      ORDER BY h.created_at ASC
    ),
    '[]'::jsonb
  )
  INTO v_history
  FROM public.complaint_status_history h
  WHERE h.complaint_id = v_complaint.id;

  SELECT EXISTS(
    SELECT 1 FROM public.feedback f WHERE f.complaint_id = v_complaint.id
  ) INTO v_has_feedback;

  RETURN jsonb_build_object(
    'tracking_id', v_complaint.tracking_id,
    'title', v_complaint.title,
    'category', v_complaint.category,
    'status', v_complaint.status,
    'priority', v_complaint.priority,
    'location_address', v_complaint.location_address,
    'ward', v_complaint.ward,
    'location_precision', v_complaint.location_precision,
    'ai_recommended_department', v_complaint.ai_recommended_department,
    'ai_summary', v_complaint.ai_summary,
    'department_name', v_complaint.department_name,
    'resolution_notes', v_complaint.resolution_notes,
    'resolved_at', v_complaint.resolved_at,
    'created_at', v_complaint.created_at,
    'updated_at', v_complaint.updated_at,
    'has_feedback', v_has_feedback,
    'status_history', v_history
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.track_complaint_secure(TEXT, TEXT) TO anon, authenticated;

-- Submit anonymous feedback authorized strictly via (Tracking ID + Secret Access Code)
CREATE OR REPLACE FUNCTION public.submit_anonymous_feedback(
  p_tracking_id TEXT,
  p_access_code TEXT,
  p_rating INTEGER,
  p_comments TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_clean_id TEXT := upper(trim(COALESCE(p_tracking_id, '')));
  v_clean_code TEXT := upper(trim(COALESCE(p_access_code, '')));
  v_code_hash TEXT;
  v_complaint RECORD;
  v_inserted RECORD;
BEGIN
  IF p_rating IS NULL OR p_rating < 1 OR p_rating > 5 THEN
    RAISE EXCEPTION 'Rating must be between 1 and 5.';
  END IF;

  v_code_hash := encode(digest(v_clean_code, 'sha256'), 'hex');

  SELECT id, status
  INTO v_complaint
  FROM public.complaints
  WHERE upper(trim(tracking_id)) = v_clean_id
    AND access_token_hash IS NOT NULL
    AND access_token_hash = v_code_hash
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invalid tracking ID or access code.';
  END IF;

  IF v_complaint.status <> 'Resolved' THEN
    RAISE EXCEPTION 'Feedback can only be submitted after complaint resolution.';
  END IF;

  INSERT INTO public.feedback (complaint_id, citizen_id, rating, comments, submitted_anonymously)
  VALUES (v_complaint.id, NULL, p_rating, NULLIF(trim(COALESCE(p_comments, '')), ''), TRUE)
  RETURNING id, rating, comments, created_at INTO v_inserted;

  RETURN jsonb_build_object(
    'id', v_inserted.id,
    'rating', v_inserted.rating,
    'comments', v_inserted.comments,
    'created_at', v_inserted.created_at
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.submit_anonymous_feedback(TEXT, TEXT, INTEGER, TEXT) TO anon, authenticated;

-- Lock down legacy single-ID tracking RPC from anon enumeration
REVOKE EXECUTE ON FUNCTION public.track_complaint_public(TEXT) FROM anon, authenticated;
