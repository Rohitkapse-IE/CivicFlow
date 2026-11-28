import { Check } from 'lucide-react';

export function CivicFlowLogo({ dark = false, size = 'md' }) {
  const boxSize = size === 'sm' ? 'h-8 w-8' : 'h-9 w-9';
  return (
    <div className="flex items-center gap-2.5">
      <div
        className={`flex ${boxSize} items-center justify-center rounded-xl shadow-sm ${
          dark
            ? 'bg-[#0F766E] text-white ring-1 ring-white/15'
            : 'bg-[#142B3B] text-white'
        }`}
      >
        <svg
          viewBox="0 0 24 24"
          className="h-5 w-5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M12 21s-6-5.2-6-10a6 6 0 1 1 12 0c0 4.8-6 10-6 10Z" />
          <circle cx="12" cy="11" r="2.2" fill="#E8F5F1" stroke="none" />
        </svg>
      </div>
      <div className="leading-tight">
        <span
          className={`block font-display text-[15px] font-extrabold tracking-tight ${
            dark ? 'text-white' : 'text-[#142B3B]'
          }`}
        >
          CivicFlow
        </span>
        <span
          className={`block text-[10px] font-medium tracking-wide ${
            dark ? 'text-slate-300' : 'text-slate-500'
          }`}
        >
          Smart Civic Agent
        </span>
      </div>
    </div>
  );
}

export function PageHeader({ eyebrow, title, description, actions }) {
  return (
    <div className="flex flex-col gap-4 border-b border-slate-200/80 pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow && (
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#0F766E]">
            {eyebrow}
          </p>
        )}
        <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#142B3B] sm:text-[26px]">
          {title}
        </h1>
        {description && (
          <p className="mt-1 max-w-2xl text-sm text-slate-600">{description}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  );
}

const TONE_MAP = {
  navy: {
    card: 'border-slate-200 bg-white',
    iconBox: 'bg-slate-100 text-[#142B3B]',
    value: 'text-[#142B3B]',
  },
  teal: {
    card: 'border-slate-200 bg-white',
    iconBox: 'bg-[#E8F5F1] text-[#0F766E]',
    value: 'text-[#0F766E]',
  },
  amber: {
    card: 'border-slate-200 bg-white',
    iconBox: 'bg-amber-50 text-amber-600',
    value: 'text-amber-700',
  },
  emerald: {
    card: 'border-slate-200 bg-white',
    iconBox: 'bg-emerald-50 text-emerald-700',
    value: 'text-emerald-700',
  },
  crimson: {
    card: 'border-red-200 bg-red-50/50',
    iconBox: 'bg-red-100 text-red-700',
    value: 'text-red-700',
  },
};

export function StatCard({ label, value, caption, icon: Icon, tone = 'navy', unit }) {
  const styles = TONE_MAP[tone] || TONE_MAP.navy;
  return (
    <div className={`saas-card p-5 transition hover:border-slate-300 ${styles.card}`}>
      <div className="flex items-start justify-between gap-3">
        <span className="text-xs font-semibold text-slate-500">{label}</span>
        {Icon && (
          <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${styles.iconBox}`}>
            <Icon className="h-4 w-4" />
          </div>
        )}
      </div>
      <div className="mt-3 flex items-baseline gap-1.5">
        <span className={`font-display text-3xl font-bold tracking-tight tabular-nums ${styles.value}`}>
          {value}
        </span>
        {unit && <span className="text-xs font-semibold text-slate-500">{unit}</span>}
      </div>
      {caption && <p className="mt-1.5 text-xs text-slate-500">{caption}</p>}
    </div>
  );
}

export function SurfaceCard({ title, subtitle, action, children, className = '', noPadding = false }) {
  return (
    <div className={`saas-card ${className}`}>
      {(title || action) && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-4">
          <div>
            {title && <h2 className="font-display text-base font-bold text-[#142B3B]">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
          </div>
          {action && <div>{action}</div>}
        </div>
      )}
      <div className={noPadding ? '' : 'p-6'}>{children}</div>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
      {Icon && (
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E8F5F1] text-[#0F766E]">
          <Icon className="h-6 w-6" />
        </div>
      )}
      <h3 className="mt-4 font-display text-base font-bold text-[#142B3B]">{title}</h3>
      {description && (
        <p className="mt-1.5 max-w-md text-xs leading-relaxed text-slate-500">{description}</p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function LoadingBlock({ rows = 3, message = 'Loading data...' }) {
  return (
    <div className="saas-card p-6">
      <div className="mb-4 flex items-center gap-2 text-xs font-semibold text-slate-500">
        <span className="h-2 w-2 animate-pulse rounded-full bg-[#0F766E]" />
        {message}
      </div>
      <div className="space-y-3">
        {Array.from({ length: rows }).map((_, idx) => (
          <div key={idx} className="h-12 animate-pulse rounded-xl bg-slate-100" />
        ))}
      </div>
    </div>
  );
}

/**
 * 5-stage visual complaint timeline requested for tracking & detail views:
 * 1. Complaint submitted
 * 2. AI analysis
 * 3. Assigned to department
 * 4. Work in progress
 * 5. Resolution
 */
export function ComplaintTimeline({ status, hasAiAnalysis = true, hasDepartment = false }) {
  if (status === 'Rejected') {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
        Complaint closed with status: Rejected
      </div>
    );
  }

  const isResolved = status === 'Resolved';
  const isInProgress = status === 'In Progress' || isResolved;
  const isAssigned = hasDepartment || status === 'Under Review' || isInProgress;

  const stages = [
    { key: 'submitted', label: 'Complaint submitted', done: true, active: status === 'Submitted' && !hasAssigned(hasDepartment) },
    { key: 'ai', label: 'AI analysis', done: hasAiAnalysis, active: false },
    { key: 'assigned', label: 'Assigned to department', done: isAssigned, active: status === 'Under Review' },
    { key: 'progress', label: 'Work in progress', done: isInProgress, active: status === 'In Progress' },
    { key: 'resolved', label: 'Resolution', done: isResolved, active: isResolved },
  ];

  const completedCount = stages.filter((s) => s.done).length;
  const progressPct = Math.round((completedCount / stages.length) * 100);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold text-[#142B3B]">Resolution Progress</span>
        <span className="font-mono font-semibold text-[#0F766E] tabular-nums">
          {progressPct}%
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
        <div
          className="h-full rounded-full bg-[#0F766E] transition-all duration-300"
          style={{ width: `${progressPct}%` }}
        />
      </div>
      <div className="grid gap-2 sm:grid-cols-5">
        {stages.map((stage, idx) => (
          <div
            key={stage.key}
            className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs transition ${
              stage.active
                ? 'border-[#0F766E] bg-[#E8F5F1] font-semibold text-[#0F766E]'
                : stage.done
                  ? 'border-slate-200 bg-white text-[#142B3B]'
                  : 'border-slate-200/70 bg-slate-50 text-slate-400'
            }`}
          >
            <span
              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                stage.done
                  ? 'bg-[#0F766E] text-white'
                  : 'bg-slate-200 text-slate-500'
              }`}
            >
              {stage.done ? <Check className="h-3 w-3" /> : idx + 1}
            </span>
            <span className="leading-tight font-medium">{stage.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function hasAssigned(v) {
  return Boolean(v);
}

export function WorkflowStepper({ status }) {
  return <ComplaintTimeline status={status} />;
}
