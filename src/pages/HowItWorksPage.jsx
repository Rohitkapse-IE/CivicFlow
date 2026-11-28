import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BrainCircuit,
  CheckCircle2,
  ClipboardCheck,
  CopyCheck,
  KeyRound,
  MapPinned,
  ShieldCheck,
} from 'lucide-react';
import { PublicLayout } from '../components/Layout.jsx';

const STEPS = [
  {
    num: '01',
    icon: ShieldCheck,
    title: 'Report with Privacy Shield',
    detail:
      'Describe the issue without signing up. CivicFlow warns if your text contains phone numbers, emails, or ID numbers, and strips EXIF metadata from any photo.',
  },
  {
    num: '02',
    icon: MapPinned,
    title: 'Choose location precision',
    detail:
      'Pick Approximate Area (~400 m block) to protect your home, place an exact pin on a public intersection, or submit landmark text without GPS.',
  },
  {
    num: '03',
    icon: BrainCircuit,
    title: 'PII-scrubbed AI triage',
    detail:
      'Structured identifiers are removed before AI predicts severity (Low to Critical), recommends a municipal department, and checks for nearby duplicates.',
  },
  {
    num: '04',
    icon: KeyRound,
    title: 'Get your 2-part private receipt',
    detail:
      'Receive a random Tracking ID and a 16-character Secret Access Code (stored only as a SHA-256 hash) so nobody can enumerate your ticket.',
  },
  {
    num: '05',
    icon: CopyCheck,
    title: 'Authority triage without PII',
    detail:
      'Municipal teams inspect map pins, group duplicate reports, and update repair status without ever seeing who filed the complaint.',
  },
  {
    num: '06',
    icon: CheckCircle2,
    title: 'Track & rate anonymously',
    detail:
      'Follow the 5-stage progress timeline anytime using your Tracking ID + Secret Access Code and submit anonymous feedback once resolved.',
  },
];

export default function HowItWorksPage() {
  return (
    <PublicLayout>
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="text-center">
          <p className="text-xs font-bold uppercase tracking-wider text-[#0F766E]">
            How CivicFlow Works
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#142B3B] sm:text-4xl">
            Privacy-first reporting from start to finish
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-sm text-slate-600 sm:text-base">
            Every step protects citizen identity while preserving fast municipal triage and tracking.
          </p>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {STEPS.map((s) => {
            const Icon = s.icon;
            return (
              <div key={s.num} className="saas-card-interactive flex flex-col justify-between p-6">
                <div>
                  <div className="flex items-center justify-between">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#E8F5F1] text-[#0F766E]">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="rounded-lg bg-[#142B3B] px-2.5 py-1 font-mono text-xs font-bold text-[#E8F5F1]">
                      STEP {s.num}
                    </span>
                  </div>
                  <h2 className="mt-5 font-display text-lg font-bold text-[#142B3B]">{s.title}</h2>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{s.detail}</p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-12 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#142B3B] p-8 text-white">
          <div className="flex items-start gap-3">
            <ClipboardCheck className="mt-1 h-6 w-6 shrink-0 text-[#5ebca3]" />
            <div>
              <h2 className="font-display text-xl font-bold">Ready to report an issue safely?</h2>
              <p className="mt-1 text-sm text-slate-300">
                No account or personal details needed—submit in under a minute.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/track"
              className="rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/15"
            >
              Track Existing Ticket
            </Link>
            <Link to="/report" className="btn-teal px-5 py-2.5">
              Report Anonymously
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}
