import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Database,
  EyeOff,
  Lock,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import { PublicLayout } from '../components/Layout.jsx';

export default function AboutPage() {
  return (
    <PublicLayout>
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 space-y-8">
        <div className="saas-card overflow-hidden">
          <div className="bg-[#142B3B] px-8 py-10 text-white sm:px-10">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold text-[#E8F5F1]">
              <ShieldCheck className="h-4 w-4 text-[#5ebca3]" />
              Privacy-First Civic Architecture
            </div>
            <h1 className="mt-4 font-display text-3xl font-bold tracking-tight sm:text-4xl">
              About CivicFlow &amp; Our Privacy Shield
            </h1>
            <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-300 sm:text-base">
              CivicFlow (built on AI Smart Local Agent) allows residents to report street hazards
              and public service issues without registering an account or exposing personal identity
              to municipal administrators.
            </p>
          </div>

          <div className="grid gap-6 p-8 sm:grid-cols-2 sm:p-10">
            {[
              {
                icon: EyeOff,
                title: 'Zero Mandatory Identity',
                desc: 'Citizens submit issues as guests with no name, email, phone number, Aadhaar, or server account linkage. Administrators see only the civic issue, never who reported it.',
              },
              {
                icon: ShieldCheck,
                title: 'Built-In Privacy Shield',
                desc: 'Warns before submission if phone numbers, emails, or ID patterns appear in text, and automatically strips EXIF GPS & camera tags from uploaded photos in your browser.',
              },
              {
                icon: MapPin,
                title: 'Approximate or Text-Only Location',
                desc: 'GPS is completely optional. Choose a ~400 m neighborhood grid instead of an exact doorstep pin, or submit only a landmark/ward.',
              },
              {
                icon: Lock,
                title: 'Dual-Token Anonymous Tracking',
                desc: 'Every report returns a random non-sequential Tracking ID and a 16-character Secret Access Code (stored only as a SHA-256 hash) to prevent ticket enumeration.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-6 transition hover:border-[#0F766E]/40 hover:bg-white"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E8F5F1] text-[#0F766E]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h2 className="mt-4 font-display text-lg font-bold text-[#142B3B]">
                    {item.title}
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.desc}</p>
                </div>
              );
            })}
          </div>

          {/* Honest Technical Limitations */}
          <div className="border-t border-slate-200 bg-amber-50/60 px-8 py-7 sm:px-10">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#F59E0B]" />
              <div>
                <h2 className="font-display text-base font-bold text-[#142B3B]">
                  Honest Technical Boundaries of Anonymity
                </h2>
                <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-700">
                  <li>
                    <strong>Network Metadata:</strong> CivicFlow does not store IP addresses or
                    browser fingerprints in the database, but standard HTTPS hosting and map tile
                    requests (OpenStreetMap) still pass through network/CDN servers. For sensitive
                    whistleblowing, use a trusted VPN or Tor Browser.
                  </li>
                  <li>
                    <strong>Photo Visual Clues:</strong> EXIF metadata is stripped automatically,
                    but visual details inside photos (faces, license plates, house numbers) can
                    still identify a location or person.
                  </li>
                  <li>
                    <strong>AI Redaction Scope:</strong> Automated PII scrubbing catches structured
                    identifiers (phones, emails, 12-digit IDs) before AI processing, though
                    contextual self-references in free text remain the reporter&apos;s responsibility.
                  </li>
                </ul>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 bg-[#F8FAFC] px-8 py-5 sm:px-10">
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <Database className="h-4 w-4 text-[#0F766E]" />
              <span>Supabase + PostgreSQL RLS + Privacy-Safe Edge Functions</span>
            </div>
            <div className="flex gap-3">
              <Link to="/track" className="btn-secondary py-2 text-xs">
                Track a Complaint
              </Link>
              <Link to="/report" className="btn-teal py-2 text-xs">
                Report Anonymously
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}
