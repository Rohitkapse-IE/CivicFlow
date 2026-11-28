import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  BrainCircuit,
  Camera,
  CheckCircle2,
  Clock,
  Construction,
  CopyCheck,
  Droplets,
  EyeOff,
  HelpCircle,
  Lightbulb,
  Lock,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
  Waves,
} from 'lucide-react';
import { PublicLayout } from '../components/Layout.jsx';
import { StatCard } from '../components/ui.jsx';
import { fetchPublicStats } from '../services/dataService.js';

const CATEGORY_CARDS = [
  {
    name: 'Road Damage',
    label: 'Potholes & Roads',
    icon: Construction,
    desc: 'Deep potholes, broken pavement, damaged speed bumps, and unsafe sidewalks.',
    iconStyle: 'bg-amber-50 text-amber-700',
  },
  {
    name: 'Garbage/Waste',
    label: 'Garbage & Waste',
    icon: Trash2,
    desc: 'Overflowing public bins, uncollected trash piles, and illegal dumping.',
    iconStyle: 'bg-emerald-50 text-emerald-700',
  },
  {
    name: 'Water Leakage',
    label: 'Water Leakage',
    icon: Droplets,
    desc: 'Burst municipal pipes, leaking street valves, and clean water wastage.',
    iconStyle: 'bg-sky-50 text-sky-700',
  },
  {
    name: 'Streetlight',
    label: 'Broken Streetlights',
    icon: Lightbulb,
    desc: 'Dark neighborhood lanes, flickering lamps, and dangerous exposed wires.',
    iconStyle: 'bg-slate-100 text-[#142B3B]',
  },
  {
    name: 'Drainage',
    label: 'Drainage & Flooding',
    icon: Waves,
    desc: 'Blocked storm drains, overflowing sewers, and uncovered manholes.',
    iconStyle: 'bg-[#E8F5F1] text-[#0F766E]',
  },
  {
    name: 'Other',
    label: 'Other Civic Issues',
    icon: HelpCircle,
    desc: 'Public service grievances, fallen trees, or neighborhood safety hazards.',
    iconStyle: 'bg-slate-100 text-slate-700',
  },
];

export default function LandingPage() {
  const [stats, setStats] = useState(null);

  useEffect(() => {
    let active = true;
    fetchPublicStats()
      .then((res) => {
        if (active) setStats(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return (
    <PublicLayout>
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-200 bg-white">
        <div
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{
            backgroundImage: 'radial-gradient(#cbd5e1 1px, transparent 1px)',
            backgroundSize: '26px 26px',
          }}
        />
        <div className="relative mx-auto grid max-w-7xl gap-12 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:items-center lg:py-20">
          <div className="lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#0F766E]/20 bg-[#E8F5F1] px-3.5 py-1 text-xs font-semibold text-[#0F766E]">
              <ShieldCheck className="h-3.5 w-3.5" />
              Privacy-First Civic Reporting &bull; Zero Sign-Up Needed
            </div>
            <h1 className="mt-5 font-display text-4xl font-extrabold tracking-tight text-[#142B3B] sm:text-5xl sm:leading-[1.1]">
              Your city. Your voice.{' '}
              <span className="text-[#0F766E]">Better streets.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
              Report potholes, garbage, water leaks, drainage problems, or broken public services
              without exposing your name, phone number, or email. Protected by CivicFlow&apos;s
              built-in Privacy Shield.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link to="/report" className="btn-teal px-6 py-3.5 text-sm">
                Report an Issue
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/track" className="btn-secondary px-6 py-3.5 text-sm">
                <Search className="h-4 w-4 text-[#0F766E]" />
                Track Complaint
              </Link>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <EyeOff className="h-4 w-4 text-[#0F766E]" />
                No account or phone required
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Camera className="h-4 w-4 text-[#0F766E]" />
                Photo EXIF stripped automatically
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Lock className="h-4 w-4 text-[#0F766E]" />
                Dual-key private tracking
              </span>
            </div>
          </div>

          {/* Integrated CivicFlow Privacy & Operations Preview */}
          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
              <div className="flex items-center justify-between border-b border-slate-200 bg-[#142B3B] px-4 py-3 text-white">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-red-400" />
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                  <span className="ml-2 font-mono text-[11px] text-slate-300">
                    civicflow.city/privacy-shield
                  </span>
                </div>
                <span className="rounded-full bg-[#0F766E] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                  Privacy Shield Active
                </span>
              </div>

              <div className="space-y-4 bg-[#F8FAFC] p-5">
                {/* Mini KPI Strip */}
                <div className="grid grid-cols-3 gap-3">
                  <div className="rounded-xl border border-slate-200 bg-white p-3">
                    <p className="text-[10px] font-semibold text-slate-500">Anonymous Reports</p>
                    <p className="mt-1 font-display text-xl font-bold text-[#142B3B] tabular-nums">
                      {stats ? stats.total_complaints : '—'}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-3">
                    <p className="text-[10px] font-semibold text-slate-500">In Progress</p>
                    <p className="mt-1 font-display text-xl font-bold text-[#F59E0B] tabular-nums">
                      {stats ? stats.in_progress_complaints : '—'}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#0F766E]/25 bg-[#E8F5F1] p-3">
                    <p className="text-[10px] font-semibold text-[#0F766E]">Resolved</p>
                    <p className="mt-1 font-display text-xl font-bold text-[#0F766E] tabular-nums">
                      {stats ? stats.resolved_complaints : '—'}
                    </p>
                  </div>
                </div>

                {/* Stylized Map & Privacy Shield Preview */}
                <div className="relative h-44 overflow-hidden rounded-xl border border-slate-200 bg-white p-4">
                  <svg
                    viewBox="0 0 400 160"
                    className="absolute inset-0 h-full w-full opacity-60"
                    aria-hidden="true"
                  >
                    <rect width="400" height="160" fill="#f1f5f9" />
                    <path d="M0 45 H400 M0 105 H400 M85 0 V160 M210 0 V160 M325 0 V160" stroke="#ffffff" strokeWidth="6" />
                    <circle cx="205" cy="80" r="34" fill="#E8F5F1" stroke="#0F766E" strokeDasharray="4 4" strokeWidth="1.5" />
                  </svg>

                  <div className="relative flex h-full flex-col justify-between">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-[#142B3B] shadow-sm ring-1 ring-slate-200">
                        <MapPin className="h-3.5 w-3.5 text-[#0F766E]" />
                        ~400 m Approximate Area Option
                      </span>
                      <span className="rounded-lg bg-[#E8F5F1] px-2 py-0.5 text-[10px] font-bold text-[#0F766E]">
                        EXIF Stripped
                      </span>
                    </div>

                    <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white/95 px-3 py-2.5 shadow-sm backdrop-blur-sm">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[10px] font-bold text-[#0F766E]">
                            CF-2026-RD4821A9
                          </span>
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                            Reporter: Anonymous
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-xs font-semibold text-[#142B3B]">
                          Deep pothole near Central Market bus stop
                        </p>
                      </div>
                      <Link
                        to="/track"
                        className="ml-2 shrink-0 text-[11px] font-bold text-[#0F766E] hover:underline"
                      >
                        Track &rarr;
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Statistics Section */}
      <section className="border-b border-slate-200 bg-[#F8FAFC] py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-sm font-bold uppercase tracking-wider text-[#142B3B]">
                Live Platform Snapshot
              </h2>
              <p className="text-xs text-slate-500">
                Aggregate counts only—zero reporter identities or device fingerprints are stored
              </p>
            </div>
            {stats && (
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
                  stats.isDemoData
                    ? 'border-amber-200 bg-amber-50 text-amber-800'
                    : 'border-[#0F766E]/25 bg-[#E8F5F1] text-[#0F766E]'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    stats.isDemoData ? 'bg-[#F59E0B]' : 'bg-[#0F766E]'
                  }`}
                />
                {stats.isDemoData
                  ? 'Demo / Sample Statistics (Local Browser Store)'
                  : 'Live PostgreSQL Database Statistics'}
              </span>
            )}
          </div>

          {!stats ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white"
                />
              ))}
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard
                label="Total Complaints"
                value={stats.total_complaints}
                caption="Submitted anonymously"
                icon={Activity}
                tone="navy"
              />
              <StatCard
                label="Resolved Issues"
                value={stats.resolved_complaints}
                caption="Verified & closed by teams"
                icon={CheckCircle2}
                tone="teal"
              />
              <StatCard
                label="Active Work"
                value={stats.in_progress_complaints}
                caption="Under review or in progress"
                icon={Clock}
                tone="amber"
              />
              <StatCard
                label="Avg. Turnaround"
                value={stats.avg_resolution_hours}
                unit="hrs"
                caption="Mean time to resolution"
                icon={Sparkles}
                tone="navy"
              />
            </div>
          )}
        </div>
      </section>

      {/* How It Works — 3 Simple Steps */}
      <section className="bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-wider text-[#0F766E]">
              Effortless &amp; Private
            </p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#142B3B]">
              Speak up for your neighborhood in 3 private steps
            </h2>
            <p className="mt-2.5 text-sm text-slate-600 sm:text-base">
              No sign-up wall, no phone verification, and automatic privacy checks before you submit.
            </p>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {[
              {
                step: '01',
                icon: ShieldCheck,
                title: 'Describe safely with Privacy Shield',
                desc: 'CivicFlow scans your text for phone numbers, emails, or ID numbers and strips GPS/camera EXIF metadata from photos.',
                bg: 'bg-[#E8F5F1] text-[#0F766E]',
              },
              {
                step: '02',
                icon: BrainCircuit,
                title: 'AI sorts urgency & suggests department',
                desc: 'Redacted text is analyzed for severity (Low to Critical), department recommendation, and nearby duplicate reports.',
                bg: 'bg-slate-100 text-[#142B3B]',
              },
              {
                step: '03',
                icon: Lock,
                title: 'Track privately with your 2-part receipt',
                desc: 'Receive a random Tracking ID and Secret Access Code to view progress and submit post-resolution feedback anonymously.',
                bg: 'bg-amber-50 text-amber-700',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.step} className="saas-card-interactive p-7">
                  <div className="flex items-center justify-between">
                    <div className={`flex h-12 w-12 items-center justify-center rounded-2xl ${item.bg}`}>
                      <Icon className="h-6 w-6" />
                    </div>
                    <span className="font-mono text-xs font-bold text-slate-400">
                      STEP {item.step}
                    </span>
                  </div>
                  <h3 className="mt-5 font-display text-lg font-bold text-[#142B3B]">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Complaint Categories */}
      <section className="border-t border-slate-200 bg-[#F8FAFC] py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-wider text-[#0F766E]">
                What You Can Report
              </p>
              <h2 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-[#142B3B]">
                Every civic issue, routed without exposing you
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Report physical street hazards or public service breakdowns across six categories.
              </p>
            </div>
            <Link to="/report" className="btn-teal">
              Report an Issue
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {CATEGORY_CARDS.map((cat) => {
              const Icon = cat.icon;
              return (
                <div key={cat.name} className="saas-card-interactive p-6">
                  <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${cat.iconStyle}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 font-display text-base font-bold text-[#142B3B]">
                    {cat.label}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{cat.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Community Impact & Privacy-by-Design */}
      <section className="border-t border-slate-200 bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid gap-8 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-8">
              <div className="inline-flex items-center gap-2 rounded-full bg-[#E8F5F1] px-3 py-1 text-xs font-semibold text-[#0F766E]">
                <Users className="h-3.5 w-3.5" />
                Community Impact
              </div>
              <h2 className="mt-4 font-display text-2xl font-bold text-[#142B3B]">
                Safe reporting encourages faster civic fixes
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">
                People hesitate to report broken public services or local negligence when forced to
                submit their phone number or ID. CivicFlow removes that barrier while giving city
                departments duplicate clustering and map insights.
              </p>
              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <CopyCheck className="h-5 w-5 text-[#0F766E]" />
                  <p className="mt-2 text-sm font-bold text-[#142B3B]">Duplicate Grouping</p>
                  <p className="mt-1 text-xs text-slate-600">
                    Combines overlapping reports to surface urgent neighborhood hotspots.
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <Sparkles className="h-5 w-5 text-[#F59E0B]" />
                  <p className="mt-2 text-sm font-bold text-[#142B3B]">Anonymous Feedback</p>
                  <p className="mt-1 text-xs text-slate-600">
                    Use your Secret Access Code to rate repairs without an account.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-2xl bg-[#142B3B] p-8 text-white">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold text-[#E8F5F1]">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#5ebca3]" />
                  Privacy by Design
                </div>
                <h2 className="mt-4 font-display text-2xl font-bold text-white">
                  Honest privacy protections, built into every layer
                </h2>
                <ul className="mt-5 space-y-3.5 text-sm text-slate-200">
                  <li className="flex items-start gap-3">
                    <EyeOff className="mt-0.5 h-4 w-4 shrink-0 text-[#5ebca3]" />
                    <span>
                      <strong className="text-white">Zero reporter attribution:</strong> Admins never
                      see a complainant name, email, phone, or IP address.
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#5ebca3]" />
                    <span>
                      <strong className="text-white">Hashed Secret Access Codes:</strong> Tracking
                      requires both ID and a 16-char secret code verified via SHA-256 hash.
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]" />
                    <span>
                      <strong className="text-white">Approximate or optional GPS:</strong> Choose a
                      ~400 m neighborhood grid or text-only location instead of your exact doorstep.
                    </span>
                  </li>
                </ul>
              </div>
              <div className="mt-8 flex flex-wrap gap-3 border-t border-white/10 pt-6">
                <Link to="/report" className="btn-teal">
                  Report Anonymously
                </Link>
                <Link
                  to="/about"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/15"
                >
                  Read Privacy Limits
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
