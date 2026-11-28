import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertOctagon,
  ArrowRight,
  BrainCircuit,
  CheckCircle2,
  ClipboardList,
  Clock,
  CopyCheck,
  Loader2,
  MapPin,
  SlidersHorizontal,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
} from 'recharts';
import { PortalLayout } from '../../components/Layout.jsx';
import ComplaintMap from '../../components/ComplaintMap.jsx';
import { CategoryBadge, PriorityBadge, StatusBadge } from '../../components/Badges.jsx';
import { LoadingBlock, PageHeader, StatCard, SurfaceCard } from '../../components/ui.jsx';
import { CATEGORIES, PRIORITY_META, PRIORITIES } from '../../constants/civic.js';
import {
  fetchAllComplaintsAdmin,
  fetchDepartments,
  fetchDuplicateGroups,
} from '../../services/dataService.js';
import { formatDate } from '../../utils/formatters.js';

const TOOLTIP_STYLE = {
  borderRadius: '12px',
  border: '1px solid #e2e8f0',
  boxShadow: '0 4px 12px rgba(20, 43, 59, 0.08)',
  fontSize: '12px',
};

export default function AdminDashboardPage() {
  const [complaints, setComplaints] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [dupGroups, setDupGroups] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([fetchAllComplaintsAdmin(), fetchDepartments(), fetchDuplicateGroups()])
      .then(([cList, dList, gList]) => {
        if (active) {
          setComplaints(cList);
          setDepartments(dList);
          setDupGroups(gList);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const kpis = useMemo(() => {
    const total = complaints.length;
    const pending = complaints.filter((c) =>
      ['Submitted', 'Under Review'].includes(c.status)
    ).length;
    const inProgress = complaints.filter((c) => c.status === 'In Progress').length;
    const resolved = complaints.filter((c) => c.status === 'Resolved').length;
    const critical = complaints.filter(
      (c) => c.priority === 'CRITICAL' && !['Resolved', 'Rejected'].includes(c.status)
    ).length;
    return { total, pending, inProgress, resolved, critical };
  }, [complaints]);

  const aiInsights = useMemo(() => {
    const unresolved = complaints.filter((c) => !['Resolved', 'Rejected'].includes(c.status));
    const unassigned = unresolved.filter((c) => !c.assigned_department_id).length;
    const suggestedDups = dupGroups.filter((g) => g.status === 'suggested').length;

    // Top active category
    let topCategory = 'None';
    let topCount = 0;
    for (const cat of CATEGORIES) {
      const cnt = unresolved.filter((c) => c.category === cat).length;
      if (cnt > topCount) {
        topCount = cnt;
        topCategory = cat;
      }
    }

    const apiCount = complaints.filter((c) => c.ai_analysis_method !== 'rule_based_fallback').length;
    const engineLabel =
      apiCount > 0 ? `${apiCount} LLM API + ${complaints.length - apiCount} Rule-Based` : 'Rule-Based Triage Active';

    return {
      topCategory,
      topCount,
      unassigned,
      suggestedDups,
      criticalOpen: kpis.critical,
      engineLabel,
    };
  }, [complaints, dupGroups, kpis.critical]);

  const byPriority = useMemo(
    () =>
      PRIORITIES.map((p) => ({
        name: p,
        value: complaints.filter((c) => c.priority === p).length,
        color: PRIORITY_META[p].markerColor,
      })),
    [complaints]
  );

  const deptPerformance = useMemo(
    () =>
      departments.map((d) => {
        const assigned = complaints.filter((c) => c.assigned_department_id === d.id);
        return {
          name: d.name.split(' ')[0],
          fullName: d.name,
          assigned: assigned.length,
          resolved: assigned.filter((c) => c.status === 'Resolved').length,
        };
      }),
    [departments, complaints]
  );

  const weeklyTrend = useMemo(() => {
    const map = new Map();
    complaints.forEach((c) => {
      const d = new Date(c.created_at);
      if (Number.isNaN(d.getTime())) return;
      const label = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
      map.set(label, (map.get(label) || 0) + 1);
    });
    return Array.from(map.entries())
      .map(([date, count]) => ({ date, count }))
      .reverse();
  }, [complaints]);

  const mappableComplaints = useMemo(
    () => complaints.filter((c) => c.latitude != null && c.longitude != null),
    [complaints]
  );

  return (
    <PortalLayout role="admin">
      <div className="space-y-6">
        <PageHeader
          eyebrow="CivicFlow Operations Center"
          title="Municipal Admin Dashboard"
          description="Monitor live civic reports, review AI triage insights, inspect city map hotspots, and dispatch teams."
          actions={
            <>
              <Link to="/admin/manage" className="btn-secondary">
                <SlidersHorizontal className="h-4 w-4 text-[#0F766E]" />
                Triage Queue
              </Link>
              <Link to="/admin/complaints" className="btn-teal">
                All Complaints
                <ArrowRight className="h-4 w-4" />
              </Link>
            </>
          }
        />

        {/* Overview KPIs */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <StatCard
            label="Total Complaints"
            value={kpis.total}
            caption="All tickets in system"
            icon={ClipboardList}
            tone="navy"
          />
          <StatCard
            label="Pending Triage"
            value={kpis.pending}
            caption="Submitted or under review"
            icon={Clock}
            tone="amber"
          />
          <StatCard
            label="In Progress"
            value={kpis.inProgress}
            caption="Active field repairs"
            icon={Loader2}
            tone="teal"
          />
          <StatCard
            label="Resolved"
            value={kpis.resolved}
            caption="Closed tickets"
            icon={CheckCircle2}
            tone="emerald"
          />
          <StatCard
            label="Critical Active"
            value={kpis.critical}
            caption="Immediate safety hazards"
            icon={AlertOctagon}
            tone="crimson"
          />
        </div>

        {/* AI-Generated Operational Insights + Interactive Map */}
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <SurfaceCard
              title="AI-Generated Operational Insights"
              subtitle={`Derived from database records (${aiInsights.engineLabel})`}
              action={
                <span className="inline-flex items-center gap-1 rounded-full bg-[#E8F5F1] px-2.5 py-1 text-[11px] font-bold text-[#0F766E]">
                  <BrainCircuit className="h-3.5 w-3.5" />
                  Live Triage
                </span>
              }
              className="h-full"
            >
              <div className="space-y-3 text-xs">
                <div className="rounded-xl border border-red-200 bg-red-50/70 p-3.5">
                  <p className="font-bold text-red-800">
                    {aiInsights.criticalOpen} Critical Safety Hazard(s) Open
                  </p>
                  <p className="mt-1 text-red-700">
                    Prioritize exposed electrical or structural hazards for immediate dispatch.
                  </p>
                </div>
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5">
                  <p className="font-bold text-amber-900">
                    {aiInsights.suggestedDups} Pending Duplicate Cluster(s)
                  </p>
                  <p className="mt-1 text-amber-800">
                    Group overlapping citizen reports to avoid dispatching duplicate crews.
                  </p>
                  <Link
                    to="/admin/duplicates"
                    className="mt-2 inline-flex items-center gap-1 font-bold text-amber-900 underline"
                  >
                    <CopyCheck className="h-3.5 w-3.5" />
                    Review Duplicate Groups &rarr;
                  </Link>
                </div>
                <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5">
                  <p className="font-bold text-[#142B3B]">
                    Top Active Category: {aiInsights.topCategory} ({aiInsights.topCount} open)
                  </p>
                  <p className="mt-1 text-slate-600">
                    {aiInsights.unassigned} unresolved ticket(s) still awaiting department
                    assignment.
                  </p>
                </div>
              </div>
            </SurfaceCard>
          </div>

          <div className="lg:col-span-7">
            <SurfaceCard
              title="Interactive City Complaint Map"
              subtitle={`${mappableComplaints.length} geotagged complaints plotted by severity`}
              action={
                <Link
                  to="/admin/map"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F766E] hover:underline"
                >
                  <MapPin className="h-3.5 w-3.5" />
                  Full Map View &rarr;
                </Link>
              }
            >
              <ComplaintMap
                complaints={mappableComplaints}
                heightClass="h-72"
                detailBasePath="/admin/complaints"
                zoom={12}
              />
            </SurfaceCard>
          </div>
        </div>

        {/* Charts: Trend, Severity Distribution, Department Performance */}
        <div className="grid gap-6 lg:grid-cols-3">
          <SurfaceCard title="Complaint Trends" subtitle="Submissions by date">
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={weeklyTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#475569' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Line
                    type="monotone"
                    dataKey="count"
                    stroke="#0F766E"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: '#0F766E', stroke: '#ffffff', strokeWidth: 2 }}
                    name="Complaints"
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </SurfaceCard>

          <SurfaceCard title="Severity Distribution" subtitle="LOW to CRITICAL share">
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={byPriority}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={44}
                    outerRadius={78}
                    paddingAngle={3}
                    label={({ name, value }) => (value > 0 ? `${name}: ${value}` : '')}
                  >
                    {byPriority.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </SurfaceCard>

          <SurfaceCard title="Department Performance" subtitle="Assigned vs resolved tickets">
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={deptPerformance}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#475569' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Bar dataKey="assigned" fill="#142B3B" radius={[6, 6, 0, 0]} name="Assigned" />
                  <Bar dataKey="resolved" fill="#0F766E" radius={[6, 6, 0, 0]} name="Resolved" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </SurfaceCard>
        </div>

        {/* Recent Complaints Table */}
        <SurfaceCard
          title="Recent Complaints"
          subtitle="Latest reports submitted across neighborhoods"
          noPadding
          action={
            <Link
              to="/admin/complaints"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F766E] hover:underline"
            >
              Open searchable table
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          }
        >
          {loading ? (
            <div className="p-6">
              <LoadingBlock rows={4} message="Loading recent tickets..." />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-[#F8FAFC] text-[11px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5 font-semibold">Tracking ID</th>
                    <th className="px-5 py-3.5 font-semibold">Title</th>
                    <th className="px-5 py-3.5 font-semibold">Category</th>
                    <th className="px-5 py-3.5 font-semibold">Severity</th>
                    <th className="px-5 py-3.5 font-semibold">Status</th>
                    <th className="px-5 py-3.5 font-semibold">Department</th>
                    <th className="px-5 py-3.5 font-semibold">Submitted</th>
                    <th className="px-5 py-3.5 text-right font-semibold">Quick Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {complaints.slice(0, 6).map((c) => (
                    <tr key={c.id} className="transition hover:bg-slate-50">
                      <td className="whitespace-nowrap px-5 py-3.5 font-mono font-bold text-[#142B3B]">
                        {c.tracking_id}
                      </td>
                      <td className="max-w-xs truncate px-5 py-3.5 font-medium text-[#142B3B]">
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
                      <td className="whitespace-nowrap px-5 py-3.5 text-slate-600">
                        {c.department_name || 'Unassigned'}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 tabular-nums text-slate-500">
                        {formatDate(c.created_at)}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-right">
                        <Link
                          to={`/admin/complaints/${c.id}`}
                          className="rounded-lg bg-[#E8F5F1] px-3 py-1.5 font-semibold text-[#0F766E] transition hover:bg-[#0F766E] hover:text-white"
                        >
                          Inspect
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SurfaceCard>
      </div>
    </PortalLayout>
  );
}
