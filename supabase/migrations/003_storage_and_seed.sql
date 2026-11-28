-- ==============================================================================
-- Smart Local Agent: Storage Bucket, Policies & Default Seed Data
-- Migration: 003_storage_and_seed.sql
-- ==============================================================================

-- Create Storage Bucket for complaint images (public read for verified URLs, authenticated upload)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'complaint-images',
  'complaint-images',
  TRUE,
  5242880, -- 5MB max
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

-- Storage RLS Policies
CREATE POLICY "Public read access for complaint images"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'complaint-images');

CREATE POLICY "Authenticated users can upload complaint images into own folder"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'complaint-images'
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Users can delete own uploaded complaint images"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'complaint-images'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_admin()
    )
  );

-- Seed Municipal Departments
INSERT INTO public.departments (name, description, contact_email, lead_officer, officers, categories)
VALUES
  (
    'Roads & Public Works Department',
    'Maintains municipal roads, pavements, potholes, speed breakers, and footpath repairs.',
    'roads.pwd@smartlocal.gov.in',
    'Er. Rajesh Sharma',
    ARRAY['Er. Rajesh Sharma', 'Er. Anita Verma', 'S. K. Tiwari'],
    ARRAY['Road Damage']
  ),
  (
    'Sanitation & Solid Waste Management',
    'Manages garbage collection, illegal dumping clearance, bin maintenance, and street sweeping.',
    'sanitation@smartlocal.gov.in',
    'Dr. Meera Nair',
    ARRAY['Dr. Meera Nair', 'Vikram Rathore', 'Pooja Deshmukh'],
    ARRAY['Garbage/Waste']
  ),
  (
    'Water Supply & Pipeline Division',
    'Repairs burst water mains, pipeline leaks, contaminated supply, and valve faults.',
    'water.supply@smartlocal.gov.in',
    'Er. Suresh Patel',
    ARRAY['Er. Suresh Patel', 'Karan Malhotra', 'Neha Kulkarni'],
    ARRAY['Water Leakage']
  ),
  (
    'Electrical & Street Lighting Cell',
    'Maintains LED streetlights, electric poles, exposed wiring hazards, and feeder pillars.',
    'lighting@smartlocal.gov.in',
    'Er. Arvind Krishnan',
    ARRAY['Er. Arvind Krishnan', 'Deepak Joshi', 'Ritu Menon'],
    ARRAY['Streetlight']
  ),
  (
    'Stormwater & Drainage Engineering',
    'Clears clogged storm drains, open manholes, waterlogging hotspots, and sewer overflows.',
    'drainage@smartlocal.gov.in',
    'Er. Harpreet Singh',
    ARRAY['Er. Harpreet Singh', 'Manoj Yadav', 'Swati Iyer'],
    ARRAY['Drainage']
  ),
  (
    'General Civic Grievance Cell',
    'Coordinates cross-departmental civic complaints, park maintenance, and miscellaneous issues.',
    'grievance@smartlocal.gov.in',
    'Priya Sengupta',
    ARRAY['Priya Sengupta', 'Amitabh Roy'],
    ARRAY['Other']
  )
ON CONFLICT (name) DO NOTHING;

-- Seed Configurable System Settings
INSERT INTO public.system_settings (key, value)
VALUES
  ('duplicate_detection', '{"similarity_threshold": 0.45, "radius_meters": 500, "require_category_match": true}'::jsonb)
ON CONFLICT (key) DO NOTHING;
