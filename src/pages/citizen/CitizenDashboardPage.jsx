import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  FileText,
  KeyRound,
  Lock,
  PlusCircle,
  Search,
  Trash2,
} from 'lucide-react';
import { PortalLayout } from '../../components/Layout.jsx';
import { CategoryBadge } from '../../components/Badges.jsx';
import { EmptyState, PageHeader, SurfaceCard } from '../../components/ui.jsx';
import { clearDeviceReceipts, getSavedDeviceReceipts } from '../../services/dataService.js';
import { formatDate } from '../../utils/formatters.js';

export default function CitizenDashboardPage() {
  const [receipts, setReceipts] = useState(() => getSavedDeviceReceipts());

  const handleClear = () => {
    clearDeviceReceipts();
    setReceipts([]);
  };

  return (
    <PortalLayout role="citizen">
      <div className="space-y-6">
        <PageHeader
          eyebrow="Zero-Account Citizen Workspace"
          title="Device Receipt Vault"
          description="Receipts saved here stay strictly in this browser's storage—never linked to a server profile."
          actions={
            <>
              <Link to="/track" className="btn-secondary">
                <Search className="h-4 w-4 text-[#0F766E]" />
                Track Ticket
              </Link>
              <Link to="/report" className="btn-teal">
                <PlusCircle className="h-4 w-4" />
                Report a Problem
              </Link>
            </>
          }
        />

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#0F766E]/20 bg-[#E8F5F1] px-5 py-4 text-xs">
          <div className="flex items-center gap-2.5 text-[#142B3B]">
            <Lock className="h-4 w-4 shrink-0 text-[#0F766E]" />
            <span>
              <strong>On-Device Privacy:</strong> If you are on a public or shared computer, clear
              saved receipts before closing your browser.
            </span>
          </div>
          {receipts.length > 0 && (
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-1.5 font-semibold text-red-700 hover:bg-red-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear Local Receipts
            </button>
          )}
        </div>

        <SurfaceCard
          title={`Saved Receipts on This Device (${receipts.length})`}
          subtitle="Click any saved receipt to immediately open its live status timeline"
        >
          {receipts.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="No receipts saved on this device"
              description="When you submit an anonymous report, you can optionally store its Tracking ID and Secret Access Code in this browser for one-click tracking."
              action={
                <Link to="/report" className="btn-teal">
                  <PlusCircle className="h-4 w-4" />
                  Submit Anonymous Report
                </Link>
              }
            />
          ) : (
            <div className="grid gap-3.5 md:grid-cols-2">
              {receipts.map((r) => (
                <Link
                  key={r.tracking_id}
                  to="/track"
                  state={{ prefillId: r.tracking_id, prefillCode: r.access_code }}
                  className="saas-card-interactive flex flex-col justify-between p-5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-md bg-[#142B3B] px-2 py-0.5 font-mono text-[11px] font-bold text-[#E8F5F1]">
                        {r.tracking_id}
                      </span>
                      <span className="text-xs text-slate-400">{formatDate(r.created_at)}</span>
                    </div>
                    <h2 className="mt-2.5 font-display text-sm font-bold text-[#142B3B]">
                      {r.title}
                    </h2>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                    <CategoryBadge category={r.category} />
                    <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-[#0F766E]">
                      <KeyRound className="h-3 w-3" />
                      {r.access_code}
                      <ArrowRight className="h-3 w-3" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </SurfaceCard>
      </div>
    </PortalLayout>
  );
}
