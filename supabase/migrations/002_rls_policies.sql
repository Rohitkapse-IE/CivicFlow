-- ==============================================================================
-- Smart Local Agent: Row Level Security (RLS) & Public RPCs
-- Migration: 002_rls_policies.sql
-- ==============================================================================

-- Helper: Check if current authenticated user is an admin
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'admin'
  );
$$;

-- Enable RLS on every table
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.complaints ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.complaint_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.complaint_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.duplicate_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.duplicate_group_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;

-- ------------------------------------------------------------------------------
-- Profiles Policies
-- ------------------------------------------------------------------------------
CREATE POLICY "Users can view own profile"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id OR public.is_admin());

CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- ------------------------------------------------------------------------------
-- Departments Policies
-- ------------------------------------------------------------------------------
CREATE POLICY "Authenticated users can view active departments"
  ON public.departments FOR SELECT
  USING (is_active = TRUE OR public.is_admin());

CREATE POLICY "Admins can manage departments"
  ON public.departments FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ------------------------------------------------------------------------------
-- Complaints Policies (Strict Citizen Isolation + Admin Access)
-- ------------------------------------------------------------------------------
CREATE POLICY "Citizens view own complaints and admins view all"
  ON public.complaints FOR SELECT
  USING (auth.uid() = citizen_id OR public.is_admin());

CREATE POLICY "Authenticated citizens can create own complaints"
  ON public.complaints FOR INSERT
  WITH CHECK (auth.uid() = citizen_id);

CREATE POLICY "Only admins can update complaints"
  ON public.complaints FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ------------------------------------------------------------------------------
-- Complaint Images Policies
-- ------------------------------------------------------------------------------
CREATE POLICY "View images of accessible complaints"
  ON public.complaint_images FOR SELECT
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.complaints c
      WHERE c.id = complaint_images.complaint_id
        AND c.citizen_id = auth.uid()
    )
  );

CREATE POLICY "Citizens can upload images for their own complaints"
  ON public.complaint_images FOR INSERT
  WITH CHECK (
    auth.uid() = uploaded_by
    AND EXISTS (
      SELECT 1 FROM public.complaints c
      WHERE c.id = complaint_images.complaint_id
        AND c.citizen_id = auth.uid()
    )
  );

-- ------------------------------------------------------------------------------
-- Status History Policies
-- ------------------------------------------------------------------------------
CREATE POLICY "View status history for accessible complaints"
  ON public.complaint_status_history FOR SELECT
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.complaints c
      WHERE c.id = complaint_status_history.complaint_id
        AND c.citizen_id = auth.uid()
    )
  );

CREATE POLICY "Only admins can insert status history"
  ON public.complaint_status_history FOR INSERT
  WITH CHECK (public.is_admin());

-- ------------------------------------------------------------------------------
-- Assignments Policies
-- ------------------------------------------------------------------------------
CREATE POLICY "Only admins can view and manage assignments"
  ON public.assignments FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ------------------------------------------------------------------------------
-- Duplicate Groups & Members Policies
-- ------------------------------------------------------------------------------
CREATE POLICY "Only admins can access duplicate groups"
  ON public.duplicate_groups FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Only admins can access duplicate group members"
  ON public.duplicate_group_members FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ------------------------------------------------------------------------------
-- Notifications Policies
-- ------------------------------------------------------------------------------
CREATE POLICY "Users view own notifications"
  ON public.notifications FOR SELECT
  USING (auth.uid() = user_id OR public.is_admin());

CREATE POLICY "Users update own notifications read state"
  ON public.notifications FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admins can create notifications"
  ON public.notifications FOR INSERT
  WITH CHECK (public.is_admin());

-- ------------------------------------------------------------------------------
-- Feedback Policies
-- ------------------------------------------------------------------------------
CREATE POLICY "Citizens view own feedback and admins view all"
  ON public.feedback FOR SELECT
  USING (auth.uid() = citizen_id OR public.is_admin());

CREATE POLICY "Citizens submit feedback only on their own resolved complaints"
  ON public.feedback FOR INSERT
  WITH CHECK (
    auth.uid() = citizen_id
    AND EXISTS (
      SELECT 1 FROM public.complaints c
      WHERE c.id = feedback.complaint_id
        AND c.citizen_id = auth.uid()
        AND c.status = 'Resolved'
    )
  );

-- ------------------------------------------------------------------------------
-- System Settings Policies
-- ------------------------------------------------------------------------------
CREATE POLICY "Authenticated can read system settings"
  ON public.system_settings FOR SELECT
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Only admins can modify system settings"
  ON public.system_settings FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ------------------------------------------------------------------------------
-- Safe Public Tracking RPC (NO PII Exposed)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.track_complaint_public(p_tracking_id TEXT)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_complaint RECORD;
  v_history JSONB;
BEGIN
  SELECT
    c.tracking_id,
    c.title,
    c.category,
    c.status,
    c.priority,
    c.location_address,
    c.ward,
    c.resolution_notes,
    c.resolved_at,
    c.created_at,
    c.updated_at,
    d.name AS department_name
  INTO v_complaint
  FROM public.complaints c
  LEFT JOIN public.departments d ON d.id = c.assigned_department_id
  WHERE upper(trim(c.tracking_id)) = upper(trim(p_tracking_id))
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
  JOIN public.complaints c ON c.id = h.complaint_id
  WHERE upper(trim(c.tracking_id)) = upper(trim(p_tracking_id));

  RETURN jsonb_build_object(
    'tracking_id', v_complaint.tracking_id,
    'title', v_complaint.title,
    'category', v_complaint.category,
    'status', v_complaint.status,
    'priority', v_complaint.priority,
    'location_address', v_complaint.location_address,
    'ward', v_complaint.ward,
    'department_name', v_complaint.department_name,
    'resolution_notes', v_complaint.resolution_notes,
    'resolved_at', v_complaint.resolved_at,
    'created_at', v_complaint.created_at,
    'updated_at', v_complaint.updated_at,
    'status_history', v_history
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.track_complaint_public(TEXT) TO anon, authenticated;

-- ------------------------------------------------------------------------------
-- Safe Public Platform Statistics RPC (Aggregates Only, No PII)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_public_platform_stats()
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'total_complaints', COUNT(*),
    'resolved_complaints', COUNT(*) FILTER (WHERE status = 'Resolved'),
    'in_progress_complaints', COUNT(*) FILTER (WHERE status IN ('Under Review', 'In Progress')),
    'critical_complaints', COUNT(*) FILTER (WHERE priority = 'CRITICAL' AND status NOT IN ('Resolved', 'Rejected')),
    'avg_resolution_hours', COALESCE(
      ROUND(AVG(EXTRACT(EPOCH FROM (resolved_at - created_at)) / 3600.0) FILTER (WHERE resolved_at IS NOT NULL)::numeric, 1),
      0
    )
  )
  FROM public.complaints;
$$;

GRANT EXECUTE ON FUNCTION public.get_public_platform_stats() TO anon, authenticated;
