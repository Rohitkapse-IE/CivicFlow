import { useEffect, useMemo, useState } from 'react';
import { Flame, MapPin } from 'lucide-react';
import { PortalLayout } from '../../components/Layout.jsx';
import ComplaintMap from '../../components/ComplaintMap.jsx';
import { LoadingBlock, PageHeader } from '../../components/ui.jsx';
import { CATEGORIES, PRIORITIES, PRIORITY_META, STATUSES } from '../../constants/civic.js';
import { fetchAllComplaintsAdmin } from '../../services/dataService.js';

export default function AdminMapPage() {
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [showDensity, setShowDensity] = useState(false);

  useEffect(() => {
    let active = true;
    fetchAllComplaintsAdmin()
      .then((data) => {
        if (active) setComplaints(data);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(
    () =>
      complaints.filter((c) => {
        if (categoryFilter !== 'ALL' && c.category !== categoryFilter) return false;
        if (statusFilter !== 'ALL' && c.status !== statusFilter) return false;
        if (priorityFilter !== 'ALL' && c.priority !== priorityFilter) return false;
        return true;
      }),
    [complaints, categoryFilter, statusFilter, priorityFilter]
  );

  const mappable = filtered.filter((c) => c.latitude != null && c.longitude != null);
  const missingCoords = filtered.length - mappable.length;

  return (
    <PortalLayout role="admin">
      <div className="space-y-5">
        <PageHeader
          eyebrow="CivicFlow Geospatial Map"
          title="Live Complaint Map"
          description="Inspect reported street issues across OpenStreetMap with severity-distinct pins and optional hotspot density overlay."
          actions={
            <button
              type="button"
              onClick={() => setShowDensity((v) => !v)}
              className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold transition ${
                showDensity
                  ? 'border-amber-300 bg-amber-50 text-amber-800 shadow-sm'
                  : 'border-slate-300 bg-white text-[#142B3B] hover:bg-slate-50'
              }`}
            >
              <Flame className="h-4 w-4 text-[#F59E0B]" />
              {showDensity ? 'Density Heatmap: ON' : 'Density Heatmap: OFF'}
            </button>
          }
        />

        <div className="saas-card grid gap-3 p-4 sm:grid-cols-3">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="select-field"
            aria-label="Filter by category"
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
            onChange={(e) => setStatusFilter(e.target.value)}
            className="select-field"
            aria-label="Filter by status"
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
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="select-field"
            aria-label="Filter by severity"
          >
            <option value="ALL">All Severities</option>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>

        {/* Map Legend & Plotted Counter */}
        <div className="saas-card flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-xs">
          <div className="flex flex-wrap items-center gap-4">
            <span className="font-bold text-[#142B3B]">Severity Legend:</span>
            {PRIORITIES.map((p) => (
              <span key={p} className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                <span className={`h-2.5 w-2.5 rounded-full ${PRIORITY_META[p].dotClass}`} />
                {p}
              </span>
            ))}
          </div>
          <div className="flex items-center gap-3 text-slate-600">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#142B3B] tabular-nums">
              <MapPin className="h-3.5 w-3.5 text-[#0F766E]" />
              {mappable.length} plotted on map
            </span>
            {missingCoords > 0 && (
              <span className="rounded-lg bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium">
                {missingCoords} without GPS coordinates
              </span>
            )}
          </div>
        </div>

        {loading ? (
          <LoadingBlock rows={4} message="Loading complaint map pins..." />
        ) : (
          <ComplaintMap
            complaints={mappable}
            showDensity={showDensity}
            heightClass="h-[540px]"
            detailBasePath="/admin/complaints"
            zoom={12}
          />
        )}
      </div>
    </PortalLayout>
  );
}
