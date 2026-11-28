# CivicFlow — Privacy-First Anonymous Civic Complaint Reporting & Management System

**CivicFlow** (AI Smart Local Agent) is a privacy-first civic-tech platform that enables citizens to report local municipal problems and public-service grievances **without registration, accounts, emails, phone numbers, or personal profiles**, while giving municipal administrators AI-assisted triage, duplicate clustering, GIS mapping, department routing, and transparent resolution workflows.

---

## Key Privacy & Operational Features

### 1. Anonymous Guest Reporting (`/report`)
- **Zero-Account Submission**: Citizens submit complaints directly from `/report` without signing up or sharing a name, email, phone number, Aadhaar/national ID, or user profile.
- **Built-in Privacy Shield (`src/utils/privacyShield.js`)**:
  - Real-time client-side **PII detection** (`detectPII`) scans titles and descriptions for phone numbers, email addresses, ID numbers, URLs, and self-identifying phrases, displaying clear warnings and an explicit opt-in **"Redact Detected Info"** control (never mutating text silently).
  - **Automatic Photo EXIF Stripping** (`stripImageMetadata`) re-encodes uploaded images through an HTML5 Canvas before upload to remove embedded camera EXIF/GPS/device metadata.
  - **Optional & Approximate Location** (`approximateCoordinates`): Citizens choose between **Approximate Area (~400m privacy grid)**, **Area Text / Ward Only (No GPS)**, or **Exact Pin**, with an explicit pre-submission privacy notice.
  - **Pre-Submission Privacy Review**: Summarizes active privacy safeguards (EXIF status, location precision, PII scan status, AI scrubbing) before final submission.

### 2. Dual-Key Anonymous Tracking (`/track` & `/my-reports`)
- **Unpredictable Two-Part Credentials**: Every submission generates a random `CF-YYYY-XXXXXXXX` **Tracking ID** paired with a 16-character **Secret Access Code** (`XXXX-XXXX-XXXX-XXXX`).
- **Hash-Only Storage**: Only the SHA-256 hash (`access_token_hash`) is persisted in the database/store. Retrieval requires **both** the Tracking ID and Secret Access Code via `track_complaint_secure`, preventing ticket enumeration.
- **Optional Local Receipt Vault (`/my-reports`)**: Citizens can optionally store receipts solely in their own browser `localStorage` or download a `.txt` receipt offline.
- **Anonymous Post-Resolution Feedback**: Authorized exclusively via the dual-token pair once a complaint reaches `Resolved` status (`submit_anonymous_feedback`).

### 3. Privacy-Preserving AI Triage & Duplicate Detection
- **PII Scrubbing Before AI (`scrubTextForAI`)**: Detected PII is scrubbed before text is sent to `analyze-complaint` or external AI models.
- **AI Capabilities Preserved**:
  - Complaint **category** prediction (`Road Damage`, `Garbage/Waste`, `Water Leakage`, `Streetlight`, `Drainage`, `Other`).
  - **Severity classification** (`LOW`, `MEDIUM`, `HIGH`, `CRITICAL`).
  - **Recommended municipal department** (`ai_recommended_department`).
  - **Duplicate detection** via TF-IDF / embedding text similarity + Haversine geospatial matching (`detect-duplicates`).
  - Deterministic `rule_based_fallback` when external AI keys (`GEMINI_API_KEY` / `OPENAI_API_KEY`) are omitted.

### 4. Municipal Admin Console (Strictly `admin` Role)
- **Role-Protected Console (`/admin/*`)**: Authorities sign in at `/login` (`admin@demo.local` in Demo Mode).
- **Privacy by Design**: Administrators see `Anonymous Citizen` and never have access to reporter emails, phone numbers, accounts, or IP logs.
- **Operations Included**:
  - **Admin Dashboard (`/admin/dashboard`)**: KPI cards, 4 Recharts visualizations, AI operational insights, and mini GIS map.
  - **All Complaints & Queue (`/admin/complaints`, `/admin/manage`)**: Search, multi-filter, severity override, department assignment, status transitions with audit history, and PII-free CSV export.
  - **Duplicate Groups (`/admin/duplicates`)**: Global scan for similar nearby complaints.
  - **GIS Map (`/admin/map`)**: Leaflet + OpenStreetMap issue visualization with priority markers and hotspot overlay.
  - **Analytics & Departments (`/admin/analytics`, `/admin/departments`, `/admin/settings`)**: Resolution rates, turnaround times, department workload, and duplicate threshold controls.

---

## Honest Technical Anonymity Boundaries

CivicFlow minimizes data collection by design at the application and database layers (no accounts, no cookies/fingerprints, no IP columns, EXIF stripping, SHA-256 access tokens), but cannot guarantee cryptographic network anonymity on its own:
1. **Network-Layer Infrastructure**: Standard HTTPS requests to hosting providers (e.g., Vercel, Supabase) and third-party OpenStreetMap map tiles carry standard network/TCP metadata unless accessed over Tor or a trusted VPN.
2. **Photo & Text Context Clues**: Stripping EXIF removes metadata, not visual clues inside the photograph (house numbers, vehicles, faces) or identifying details described in prose.
3. **Device Receipt Storage**: Choosing *"Save receipt on this device"* stores the Tracking ID and Secret Access Code in browser `localStorage` on that device until cleared.

---

## Technology Stack
- **Frontend**: React 18, Vite, JavaScript, Tailwind CSS (`#0F766E` teal, `#142B3B` navy, `#E8F5F1` soft mint, `#F8FAFC` slate canvas), React Router, Lucide React
- **Maps & Charts**: Leaflet, React-Leaflet, OpenStreetMap tiles, Recharts
- **Backend & Database**: Supabase (PostgreSQL, Row Level Security, Auth, Storage, Edge Functions)
- **Testing**: Vitest, React Testing Library, JSDOM

---

## Project Structure

```text
├── .env.example
├── vercel.json
├── supabase/
│   ├── migrations/
│   │   ├── 001_initial_schema.sql              # Core tables, triggers, constraints
│   │   ├── 002_rls_policies.sql                # Base RLS + public stats RPC
│   │   ├── 003_storage_and_seed.sql            # Storage bucket + municipal departments
│   │   └── 004_anonymous_privacy_schema.sql    # Nullable citizen_id, access_token_hash, dual-token RPCs
│   └── functions/
│       ├── submit-anonymous-complaint/index.ts # Unauthenticated guest submission + PII scrub + base64 photo upload
│       ├── analyze-complaint/index.ts          # PII-scrubbed AI category/severity/dept with rule-based fallback
│       ├── detect-duplicates/index.ts          # Embeddings/TF-IDF + Haversine duplicate detection
│       ├── track-complaint/index.ts            # Dual-token tracking + anonymous feedback endpoint
│       └── admin-action/index.ts               # Privileged admin workflow (anonymous-safe)
└── src/
    ├── constants/civic.js                      # Categories, statuses, priorities, styling metadata
    ├── context/AuthContext.jsx                 # Authority auth + Local Demo Mode session provider
    ├── lib/supabase.js                         # Supabase client initialization
    ├── services/
    │   ├── dataService.js                      # Unified Supabase + Local Demo privacy-first repository
    │   └── demoSeed.js                         # Anonymous sample complaints + SHA-256 demo receipts
    ├── utils/
    │   ├── privacyShield.js                    # PII detection/redaction, EXIF strip, geo snap, SHA-256 access codes
    │   ├── aiEngine.js                         # PII-scrubbed classifier, dept mapping, TF-IDF/Haversine matcher
    │   ├── csvExport.js                        # Anonymous-safe CSV exporter
    │   └── formatters.js                       # Random CF tracking ID, distance & date formatters
    ├── components/                             # Layout, ComplaintMap, Badges, ProtectedRoute, ConfirmDialog
    └── pages/                                  # Public, Anonymous Reporting/Tracking, and Admin pages
```

---

## Running Locally

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment (Optional for Local Demo Mode)
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```
- **Without `.env` credentials**: Runs automatically in **Local Demo Mode** (stored in browser `localStorage`) with instant sample anonymous receipts on `/track` and quick Demo Admin login (`admin@demo.local`) on `/login`.
- **With Supabase**: Fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.

### 3. Start Development Server
```bash
npm run dev
```

### 4. Run Automated Tests & Production Build
```bash
npm test
npm run build
```

---

## Supabase Backend Setup

1. Run SQL migrations **in order** inside the **Supabase SQL Editor**:
   1. `supabase/migrations/001_initial_schema.sql`
   2. `supabase/migrations/002_rls_policies.sql`
   3. `supabase/migrations/003_storage_and_seed.sql`
   4. `supabase/migrations/004_anonymous_privacy_schema.sql`
2. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to `.env`.
3. Create an admin account via Supabase Auth and promote it in SQL Editor:
   ```sql
   UPDATE public.profiles SET role = 'admin' WHERE email = 'your-admin@example.com';
   ```
4. Deploy Edge Functions (including `--no-verify-jwt` on public guest endpoints as needed by your Supabase CLI setup):
   ```bash
   supabase functions deploy submit-anonymous-complaint --no-verify-jwt
   supabase functions deploy analyze-complaint --no-verify-jwt
   supabase functions deploy detect-duplicates --no-verify-jwt
   supabase functions deploy track-complaint --no-verify-jwt
   supabase functions deploy admin-action
   ```
5. Set optional AI secrets server-side only (never in Vite `.env`):
   ```bash
   supabase secrets set GEMINI_API_KEY=your_gemini_api_key
   ```
