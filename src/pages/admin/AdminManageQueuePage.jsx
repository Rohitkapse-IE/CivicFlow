import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, SlidersHorizontal } from 'lucide-react';
import { PortalLayout } from '../../components/Layout.jsx';
import { CategoryBadge, PriorityBadge, StatusBadge } from '../../components/Badges.jsx';
import { EmptyState, LoadingBlock, PageHeader } from '../../components/ui.jsx';
import { PRIORITIES, STATUSES } from '../../constants/civic.js';
import { useAuth } from '../../context/AuthContext.jsx';
import {
  adminUpdateComplaint,
  fetchAllComplaintsAdmin,
  fetchDepartments,
} from '../../services/dataService.js';

export default function AdminManageQueuePage() {
  const { user } = useAuth();
  const [complaints, setComplaints] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [toast, setToast] = useState('');

  const loadData = async () => {
    setLoading(true);
    try {
      const [cList, dList] = await Promise.all([fetchAllComplaintsAdmin(), fetchDepartments()]);
      setComplaints(cList);
      setDepartments(dList);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const quickUpdate = async (complaintId, patch) => {
    setBusyId(complaintId);
    setToast('');
    try {
      const updated = await adminUpdateComplaint(complaintId, patch, user);
      setComplaints((prev) => prev.map((c) => (c.id === complaintId ? updated : c)));
      setToast(`Updated ${updated.tracking_id}`);
    } finally {
      setBusyId(null);
    }
  };

  const activeQueue = complaints.filter((c) => !['Resolved', 'Rejected'].includes(c.status));

  return (
    <PortalLayout role="admin">
      <div className="space-y-6">
        <PageHeader
          eyebrow="Rapid Operations"
          title="Complaint Triage Queue"
          description="Assign departments, override severity, and update active anonymous complaints."
          actions={
            toast && (
              <div className="inline-flex items-center gap-1.5 rounded-xl border border-[#0F766E]/25 bg-[#E8F5F1] px-3.5 py-2 text-xs font-semibold text-[#0F766E]">
                <CheckCircle2 className="h-4 w-4" />
                {toast}
              </div>
            )
          }
        />

        {loading ? (
          <LoadingBlock rows={4} message="Loading active triage queue..." />
        ) : activeQueue.length === 0 ? (
          <EmptyState
            icon={SlidersHorizontal}
            title="All active complaints are closed"
            description="No unresolved tickets are pending triage right now."
          />
        ) : (
          <div className="space-y-3.5">
            {activeQueue.map((c) => (
              <div
                key={c.id}
                className="saas-card flex flex-col gap-4 p-5 transition hover:border-[#0F766E]/40 lg:flex-row lg:items-center lg:justify-between"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/admin/complaints/${c.id}`}
                      className="rounded-md bg-[#142B3B] px-2 py-0.5 font-mono text-[11px] font-bold text-[#E8F5F1] hover:bg-[#1b3a50]"
                    >
                      {c.tracking_id}
                    </Link>
                    <CategoryBadge category={c.category} />
                    <PriorityBadge priority={c.priority} />
                    <StatusBadge status={c.status} />
                  </div>
                  <p className="font-display text-sm font-bold text-[#142B3B]">{c.title}</p>
                  <p className="text-xs text-slate-500">
                    {c.location_address || 'Area / ward only'} &bull; Reporter: Anonymous (
                    {c.location_precision || 'none'} location)
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label={`Priority for ${c.tracking_id}`}
                    value={c.priority}
                    disabled={busyId === c.id}
                    onChange={(e) => quickUpdate(c.id, { priority: e.target.value })}
                    className="select-field py-2 text-xs font-medium"
                  >
                    {PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        Severity: {p}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label={`Department for ${c.tracking_id}`}
                    value={c.assigned_department_id || ''}
                    disabled={busyId === c.id}
                    onChange={(e) => {
                      const dept = departments.find((d) => d.id === e.target.value);
                      quickUpdate(c.id, {
                        assigned_department_id: e.target.value || null,
                        assigned_officer: dept?.lead_officer || null,
                      });
                    }}
                    className="select-field max-w-[210px] py-2 text-xs font-medium"
                  >
                    <option value="">Assign Department...</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label={`Status for ${c.tracking_id}`}
                    value={c.status}
                    disabled={busyId === c.id}
                    onChange={(e) => quickUpdate(c.id, { status: e.target.value })}
                    className="select-field py-2 text-xs font-medium"
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>

                  <Link
                    to={`/admin/complaints/${c.id}`}
                    className="btn-secondary py-2 px-3 text-xs"
                  >
                    Details
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </PortalLayout>
  );
}
