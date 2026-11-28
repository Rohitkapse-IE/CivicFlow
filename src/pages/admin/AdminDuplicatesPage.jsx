import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, CopyCheck, RefreshCw, XCircle } from 'lucide-react';
import { PortalLayout } from '../../components/Layout.jsx';
import { CategoryBadge, PriorityBadge, StatusBadge } from '../../components/Badges.jsx';
import { EmptyState, LoadingBlock, PageHeader } from '../../components/ui.jsx';
import {
  fetchDuplicateGroups,
  runGlobalDuplicateScan,
  updateDuplicateGroupStatus,
} from '../../services/dataService.js';
import { formatDate, formatDistance } from '../../utils/formatters.js';

export default function AdminDuplicatesPage() {
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [scanMsg, setScanMsg] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const data = await fetchDuplicateGroups();
      setGroups(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleScan = async () => {
    setScanning(true);
    setScanMsg('');
    try {
      const res = await runGlobalDuplicateScan();
      await load();
      setScanMsg(
        `Scanned ${res.scanned} unresolved complaints. Found ${res.new_groups} new potential duplicate group(s).`
      );
    } finally {
      setScanning(false);
    }
  };

  const handleGroupAction = async (groupId, status, primaryComplaintId = null) => {
    await updateDuplicateGroupStatus(groupId, status, primaryComplaintId);
    await load();
  };

  return (
    <PortalLayout role="admin">
      <div className="space-y-6">
        <PageHeader
          eyebrow="Duplicate Clustering"
          title="Duplicate Complaint Groups"
          description="Review overlapping reports matched by text similarity and geographic distance. Every citizen's ticket stays preserved."
          actions={
            <button
              type="button"
              onClick={handleScan}
              disabled={scanning}
              className="btn-teal"
            >
              <RefreshCw className={`h-4 w-4 ${scanning ? 'animate-spin' : ''}`} />
              {scanning ? 'Scanning...' : 'Run Duplicate Scan'}
            </button>
          }
        />

        {scanMsg && (
          <div className="rounded-2xl border border-[#0F766E]/25 bg-[#E8F5F1] p-4 text-xs font-semibold text-[#0F766E]">
            {scanMsg}
          </div>
        )}

        {loading ? (
          <LoadingBlock rows={3} message="Loading duplicate complaint clusters..." />
        ) : groups.length === 0 ? (
          <EmptyState
            icon={CopyCheck}
            title="No duplicate groups detected"
            description='Click "Run Duplicate Scan" to compare unresolved tickets across categories and locations.'
          />
        ) : (
          <div className="space-y-5">
            {groups.map((grp) => (
              <div key={grp.id} className="saas-card p-6">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                          grp.status === 'confirmed'
                            ? 'bg-[#E8F5F1] text-[#0F766E]'
                            : grp.status === 'dismissed'
                              ? 'bg-slate-100 text-slate-500'
                              : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {grp.status}
                      </span>
                      {grp.category && <CategoryBadge category={grp.category} />}
                    </div>
                    <h2 className="mt-2 font-display text-base font-bold text-[#142B3B]">
                      {grp.title}
                    </h2>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {grp.status !== 'confirmed' && (
                      <button
                        type="button"
                        onClick={() =>
                          handleGroupAction(grp.id, 'confirmed', grp.primary_complaint_id)
                        }
                        className="btn-teal py-1.5 px-3 text-xs"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Confirm Group
                      </button>
                    )}
                    {grp.status !== 'dismissed' && (
                      <button
                        type="button"
                        onClick={() => handleGroupAction(grp.id, 'dismissed')}
                        className="btn-secondary py-1.5 px-3 text-xs"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Dismiss Suggestion
                      </button>
                    )}
                  </div>
                </div>

                <div className="mt-4 grid gap-4 md:grid-cols-2">
                  {grp.members.map((m) => {
                    const c = m.complaint;
                    if (!c) return null;
                    const matchPct = Math.round(Number(m.similarity_score) * 100);
                    return (
                      <div
                        key={m.id}
                        className={`rounded-xl border p-4 text-xs transition ${
                          m.is_primary
                            ? 'border-[#0F766E]/35 bg-[#E8F5F1]/60'
                            : 'border-slate-200 bg-[#F8FAFC]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <Link
                            to={`/admin/complaints/${c.id}`}
                            className="font-mono font-bold text-[#142B3B] hover:underline"
                          >
                            {c.tracking_id}
                          </Link>
                          {m.is_primary ? (
                            <span className="rounded-md bg-[#142B3B] px-2 py-0.5 text-[10px] font-bold text-[#E8F5F1]">
                              PRIMARY TICKET
                            </span>
                          ) : (
                            <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900 tabular-nums">
                              {matchPct}% SIMILARITY
                            </span>
                          )}
                        </div>
                        <p className="mt-2 font-display text-sm font-bold text-[#142B3B]">
                          {c.title}
                        </p>
                        <p className="mt-1 line-clamp-2 leading-relaxed text-slate-600">
                          {c.description}
                        </p>

                        {!m.is_primary && (
                          <div className="mt-3">
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                              <div
                                className="h-full rounded-full bg-[#0F766E]"
                                style={{ width: `${matchPct}%` }}
                              />
                            </div>
                          </div>
                        )}

                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                          <div className="flex items-center gap-1.5">
                            <StatusBadge status={c.status} />
                            <PriorityBadge priority={c.priority} />
                          </div>
                          <span>
                            {m.is_primary
                              ? `Reported ${formatDate(c.created_at)}`
                              : formatDistance(m.distance_meters)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </PortalLayout>
  );
}
