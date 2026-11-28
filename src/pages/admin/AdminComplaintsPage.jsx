import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpDown,
  CheckCircle2,
  ClipboardList,
  Download,
  ExternalLink,
  EyeOff,
  MapPin,
  Search,
  X,
} from 'lucide-react';
import { PortalLayout } from '../../components/Layout.jsx';
import { CategoryBadge, PriorityBadge, StatusBadge } from '../../components/Badges.jsx';
import { EmptyState, LoadingBlock, PageHeader } from '../../components/ui.jsx';
import { CATEGORIES, PRIORITIES, STATUSES } from '../../constants/civic.js';
import { useAuth } from '../../context/AuthContext.jsx';
import {
  adminUpdateComplaint,
  fetchAllComplaintsAdmin,
  fetchDepartments,
} from '../../services/dataService.js';
import { exportComplaintsToCsv } from '../../utils/csvExport.js';
import { formatDate, formatDateTime } from '../../utils/formatters.js';

const PRIORITY_RANK = { CRITICAL: 4, HIGH: 3, MEDIUM: 2, LOW: 1 };
const PAGE_SIZE = 10;

export default function AdminComplaintsPage() {
  const { user } = useAuth();
  const [complaints, setComplaints] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [departmentFilter, setDepartmentFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('newest');
  const [page, setPage] = useState(1);

  const [drawerComplaint, setDrawerComplaint] = useState(null);
  const [drawerStatus, setDrawerStatus] = useState('Submitted');
  const [drawerPriority, setDrawerPriority] = useState('MEDIUM');
  const [drawerDeptId, setDrawerDeptId] = useState('');
  const [drawerNotes, setDrawerNotes] = useState('');
  const [drawerSaving, setDrawerSaving] = useState(false);
  const [drawerSavedMsg, setDrawerSavedMsg] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([fetchAllComplaintsAdmin(), fetchDepartments()])
      .then(([cList, dList]) => {
        if (active) {
          setComplaints(cList);
          setDepartments(dList);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const openDrawer = (c) => {
    setDrawerComplaint(c);
    setDrawerStatus(c.status);
    setDrawerPriority(c.priority);
    setDrawerDeptId(c.assigned_department_id || '');
    setDrawerNotes('');
    setDrawerSavedMsg('');
  };

  const handleDrawerSave = async (e) => {
    e.preventDefault();
    if (!drawerComplaint) return;
    setDrawerSaving(true);
    setDrawerSavedMsg('');
    try {
      const dept = departments.find((d) => d.id === drawerDeptId);
      const updated = await adminUpdateComplaint(
        drawerComplaint.id,
        {
          status: drawerStatus,
          priority: drawerPriority,
          assigned_department_id: drawerDeptId || null,
          assigned_officer: dept?.lead_officer || drawerComplaint.assigned_officer || null,
          notes: drawerNotes.trim() || undefined,
        },
        user
      );
      setComplaints((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      setDrawerComplaint(updated);
      setDrawerNotes('');
      setDrawerSavedMsg('Updated and logged in audit history.');
    } finally {
      setDrawerSaving(false);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = complaints.filter((c) => {
      if (categoryFilter !== 'ALL' && c.category !== categoryFilter) return false;
      if (statusFilter !== 'ALL' && c.status !== statusFilter) return false;
      if (priorityFilter !== 'ALL' && c.priority !== priorityFilter) return false;
      if (departmentFilter === 'UNASSIGNED' && c.assigned_department_id) return false;
      if (
        departmentFilter !== 'ALL' &&
        departmentFilter !== 'UNASSIGNED' &&
        c.assigned_department_id !== departmentFilter
      ) {
        return false;
      }
      if (q) {
        const hay = `${c.tracking_id} ${c.title} ${c.location_address || ''} ${c.department_name || ''} ${c.ward || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (sortBy === 'priority') {
        return (PRIORITY_RANK[b.priority] || 0) - (PRIORITY_RANK[a.priority] || 0);
      }
      if (sortBy === 'oldest') {
        return new Date(a.created_at) - new Date(b.created_at);
      }
      return new Date(b.created_at) - new Date(a.created_at);
    });

    return list;
  }, [complaints, search, categoryFilter, statusFilter, priorityFilter, departmentFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginated = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  return (
    <PortalLayout role="admin">
      <div className="space-y-6">
        <PageHeader
          eyebrow="Privacy-Preserving Operations"
          title="All Complaints"
          description="Manage reported civic issues without exposing complainant identity. Filter by category, status, severity, or department."
          actions={
            <button
              type="button"
              onClick={() => exportComplaintsToCsv(filtered)}
              className="btn-secondary"
            >
              <Download className="h-4 w-4 text-[#0F766E]" />
              Export Anonymous CSV ({filtered.length})
            </button>
          }
        />

        <div className="saas-card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search ID, title, landmark, ward..."
              className="input-field pl-10"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="select-field"
          >
            <option value="ALL">All Categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="select-field"
          >
            <option value="ALL">All Statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <select
            value={priorityFilter}
            onChange={(e) => {
              setPriorityFilter(e.target.value);
              setPage(1);
            }}
            className="select-field"
          >
            <option value="ALL">All Severities</option>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          <select
            value={departmentFilter}
            onChange={(e) => {
              setDepartmentFilter(e.target.value);
              setPage(1);
            }}
            className="select-field"
          >
            <option value="ALL">All Departments</option>
            <option value="UNASSIGNED">Unassigned Only</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span className="font-medium tabular-nums">
            Showing {paginated.length} of {filtered.length} complaints
          </span>
          <div className="flex items-center gap-2">
            <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-[#142B3B]"
            >
              <option value="newest">Sort: Newest First</option>
              <option value="oldest">Sort: Oldest First</option>
              <option value="priority">Sort: Highest Severity</option>
            </select>
          </div>
        </div>

        {loading ? (
          <LoadingBlock rows={5} message="Loading complaint registry..." />
        ) : paginated.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title="No complaints match your filters"
            description="Adjust the search text or filters to view other complaints."
          />
        ) : (
          <div className="saas-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-[#F8FAFC] text-[11px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5 font-semibold">Tracking ID</th>
                    <th className="px-5 py-3.5 font-semibold">Title</th>
                    <th className="px-5 py-3.5 font-semibold">Category</th>
                    <th className="px-5 py-3.5 font-semibold">Severity</th>
                    <th className="px-5 py-3.5 font-semibold">Status</th>
                    <th className="px-5 py-3.5 font-semibold">Location</th>
                    <th className="px-5 py-3.5 font-semibold">Department</th>
                    <th className="px-5 py-3.5 font-semibold">Submitted</th>
                    <th className="px-5 py-3.5 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginated.map((c) => (
                    <tr key={c.id} className="transition hover:bg-slate-50">
                      <td className="whitespace-nowrap px-5 py-3.5 font-mono font-bold text-[#142B3B]">
                        {c.tracking_id}
                      </td>
                      <td className="max-w-[220px] truncate px-5 py-3.5 font-medium text-[#142B3B]">
                        {c.title}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5">
                        <CategoryBadge category={c.category} />
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5">
                        <PriorityBadge priority={c.priority} />
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5">
                        <StatusBadge status={c.status} />
                      </td>
                      <td className="max-w-[170px] truncate px-5 py-3.5 text-slate-600">
                        {c.location_address ||
                          (c.latitude != null ? `${c.latitude}, ${c.longitude}` : c.ward || '—')}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-slate-600">
                        {c.department_name || 'Unassigned'}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 tabular-nums text-slate-500">
                        {formatDate(c.created_at)}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openDrawer(c)}
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-semibold text-[#142B3B] hover:bg-slate-100"
                          >
                            Quick Edit
                          </button>
                          <Link
                            to={`/admin/complaints/${c.id}`}
                            className="rounded-lg bg-[#0F766E] px-2.5 py-1 font-semibold text-white hover:bg-[#0d645d]"
                          >
                            Open
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-between">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="btn-secondary py-1.5 text-xs"
            >
              Previous
            </button>
            <span className="text-xs font-medium tabular-nums text-slate-600">
              Page {currentPage} of {totalPages}
            </span>
            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="btn-secondary py-1.5 text-xs"
            >
              Next
            </button>
          </div>
        )}
      </div>

      {/* Quick Triage Drawer */}
      {drawerComplaint && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-[#142B3B]/45 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl animate-fade-in">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <span className="font-mono text-xs font-bold text-[#0F766E]">
                  {drawerComplaint.tracking_id}
                </span>
                <h2 className="font-display text-base font-bold text-[#142B3B]">
                  Quick Triage Drawer
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDrawerComplaint(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Close drawer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-6">
              <div>
                <h3 className="font-display text-sm font-bold text-[#142B3B]">
                  {drawerComplaint.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  {drawerComplaint.description}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <CategoryBadge category={drawerComplaint.category} />
                  <StatusBadge status={drawerComplaint.status} />
                  <PriorityBadge priority={drawerComplaint.priority} />
                </div>
              </div>

              <div className="space-y-1.5 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5 text-xs">
                <p className="flex items-center gap-1.5 font-semibold text-[#142B3B]">
                  <MapPin className="h-3.5 w-3.5 text-[#0F766E]" />
                  {drawerComplaint.location_address || 'Area / landmark only'} (
                  {drawerComplaint.location_precision || 'none'})
                </p>
                <p className="flex items-center gap-1.5 text-slate-500">
                  <EyeOff className="h-3.5 w-3.5 text-[#0F766E]" />
                  Reporter: Anonymous &bull; {formatDateTime(drawerComplaint.created_at)}
                </p>
                {drawerComplaint.ai_recommended_department && (
                  <p className="font-medium text-[#0F766E]">
                    AI Recommended: {drawerComplaint.ai_recommended_department}
                  </p>
                )}
              </div>

              {drawerSavedMsg && (
                <div className="flex items-center gap-2 rounded-xl border border-[#0F766E]/25 bg-[#E8F5F1] p-3 text-xs font-semibold text-[#0F766E]">
                  <CheckCircle2 className="h-4 w-4" />
                  {drawerSavedMsg}
                </div>
              )}

              <form onSubmit={handleDrawerSave} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#142B3B]">Status</label>
                  <select
                    value={drawerStatus}
                    onChange={(e) => setDrawerStatus(e.target.value)}
                    className="select-field mt-1 w-full"
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#142B3B]">Severity</label>
                  <select
                    value={drawerPriority}
                    onChange={(e) => setDrawerPriority(e.target.value)}
                    className="select-field mt-1 w-full"
                  >
                    {PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#142B3B]">
                    Assign Department
                  </label>
                  <select
                    value={drawerDeptId}
                    onChange={(e) => setDrawerDeptId(e.target.value)}
                    className="select-field mt-1 w-full"
                  >
                    <option value="">-- Unassigned --</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#142B3B]">
                    Update Note (Optional)
                  </label>
                  <textarea
                    rows={2}
                    value={drawerNotes}
                    onChange={(e) => setDrawerNotes(e.target.value)}
                    placeholder="Add status note or dispatch comment..."
                    className="input-field mt-1"
                  />
                </div>

                <button type="submit" disabled={drawerSaving} className="btn-teal w-full">
                  {drawerSaving ? 'Saving...' : 'Save Changes'}
                </button>
              </form>
            </div>

            <div className="border-t border-slate-200 bg-[#F8FAFC] px-6 py-4">
              <Link
                to={`/admin/complaints/${drawerComplaint.id}`}
                className="btn-secondary w-full text-xs"
              >
                Open Full Complaint Workspace
                <ExternalLink className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </PortalLayout>
  );
}
