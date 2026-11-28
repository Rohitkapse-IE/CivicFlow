import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, ClipboardList, Clock, Download, Star } from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  AreaChart,
  Area,
} from 'recharts';
import { PortalLayout } from '../../components/Layout.jsx';
import { LoadingBlock, PageHeader, StatCard, SurfaceCard } from '../../components/ui.jsx';
import { CATEGORIES, PRIORITIES, STATUSES } from '../../constants/civic.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { fetchAllComplaintsAdmin, fetchDepartments } from '../../services/dataService.js';
import { exportComplaintsToCsv } from '../../utils/csvExport.js';

const TOOLTIP_STYLE = {
  borderRadius: '12px',
  border: '1px solid #e2e8f0',
  boxShadow: '0 4px 12px rgba(20, 43, 59, 0.08)',
  fontSize: '12px',
};

export default function AdminAnalyticsPage() {
  const { isDemoMode } = useAuth();
  const [complaints, setComplaints] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);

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

  const summary = useMemo(() => {
    const total = complaints.length;
    const resolved = complaints.filter((c) => c.status === 'Resolved');
    const resolutionRate = total ? Math.round((resolved.length / total) * 100) : 0;

    const avgHours = resolved.length
      ? Number(
          (
            resolved.reduce(
              (acc, c) =>
                acc +
                (new Date(c.resolved_at || c.updated_at) - new Date(c.created_at)) / 3600000,
              0
            ) / resolved.length
          ).toFixed(1)
        )
      : 0;

    const ratings = complaints.filter((c) => c.feedback?.rating).map((c) => c.feedback.rating);
    const avgRating = ratings.length
      ? (ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(1)
      : '—';

    return {
      total,
      resolvedCount: resolved.length,
      resolutionRate,
      avgHours,
      avgRating,
      ratingsCount: ratings.length,
    };
  }, [complaints]);

  const categoryStats = useMemo(
    () =>
      CATEGORIES.map((cat) => {
        const items = complaints.filter((c) => c.category === cat);
        const resolved = items.filter((c) => c.status === 'Resolved');
        const avgResHours = resolved.length
          ? Number(
              (
                resolved.reduce(
                  (acc, c) =>
                    acc +
                    (new Date(c.resolved_at || c.updated_at) - new Date(c.created_at)) / 3600000,
                  0
                ) / resolved.length
              ).toFixed(1)
            )
          : 0;
        return {
          category: cat,
          shortName: cat.replace('/Waste', '').replace(' Damage', '').replace(' Leakage', ''),
          total: items.length,
          resolved: resolved.length,
          avgResHours,
        };
      }),
    [complaints]
  );

  const statusBreakdown = useMemo(
    () =>
      STATUSES.map((st) => ({
        status: st,
        count: complaints.filter((c) => c.status === st).length,
      })),
    [complaints]
  );

  const priorityBreakdown = useMemo(
    () =>
      PRIORITIES.map((pr) => ({
        priority: pr,
        count: complaints.filter((c) => c.priority === pr).length,
      })),
    [complaints]
  );

  const monthlySummary = useMemo(() => {
    const map = new Map();
    complaints.forEach((c) => {
      const d = new Date(c.created_at);
      if (Number.isNaN(d.getTime())) return;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const entry = map.get(key) || { month: key, submitted: 0, resolved: 0 };
      entry.submitted += 1;
      if (c.status === 'Resolved') entry.resolved += 1;
      map.set(key, entry);
    });
    return Array.from(map.values()).sort((a, b) => a.month.localeCompare(b.month));
  }, [complaints]);

  const deptSummary = useMemo(
    () =>
      departments.map((d) => {
        const assigned = complaints.filter((c) => c.assigned_department_id === d.id);
        const resolved = assigned.filter((c) => c.status === 'Resolved').length;
        return { name: d.name, total: assigned.length, resolved };
      }),
    [departments, complaints]
  );

  const geoDistribution = useMemo(() => {
    const map = new Map();
    complaints.forEach((c) => {
      const ward = (c.ward || 'Unspecified Ward').trim();
      map.set(ward, (map.get(ward) || 0) + 1);
    });
    return Array.from(map.entries())
      .map(([ward, count]) => ({ ward, count }))
      .sort((a, b) => b.count - a.count);
  }, [complaints]);

  return (
    <PortalLayout role="admin">
      <div className="space-y-6">
        <PageHeader
          eyebrow="Analytics & Reporting"
          title="CivicFlow Analytics & Reports"
          description="Database-driven complaint trends, turnaround times, departmental workload, and geographic ward distribution."
          actions={
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                  isDemoMode
                    ? 'border-amber-200 bg-amber-50 text-amber-800'
                    : 'border-[#0F766E]/25 bg-[#E8F5F1] text-[#0F766E]'
                }`}
              >
                {isDemoMode ? 'Demo Dataset Metrics' : 'Live PostgreSQL Metrics'}
              </span>
              <button
                type="button"
                onClick={() => exportComplaintsToCsv(complaints, 'civicflow-analytics-report.csv')}
                className="btn-primary"
              >
                <Download className="h-4 w-4" />
                Export Full CSV
              </button>
            </div>
          }
        />

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Total Complaints"
            value={summary.total}
            caption="All tickets recorded"
            icon={ClipboardList}
            tone="navy"
          />
          <StatCard
            label="Resolution Rate"
            value={`${summary.resolutionRate}%`}
            caption={`${summary.resolvedCount} resolved tickets`}
            icon={CheckCircle2}
            tone="teal"
          />
          <StatCard
            label="Avg. Resolution Time"
            value={summary.avgHours}
            unit="hrs"
            caption="Mean turnaround duration"
            icon={Clock}
            tone="emerald"
          />
          <StatCard
            label="Citizen Satisfaction"
            value={summary.avgRating}
            unit={summary.ratingsCount ? `(${summary.ratingsCount} reviews)` : ''}
            caption="Post-resolution feedback"
            icon={Star}
            tone="amber"
          />
        </div>

        {loading ? (
          <LoadingBlock rows={4} message="Computing database analytics..." />
        ) : (
          <>
            <div className="grid gap-6 lg:grid-cols-2">
              <SurfaceCard title="Complaint Trends (Monthly)" subtitle="Submitted vs resolved volume">
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={monthlySummary}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#475569' }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
                      <Tooltip contentStyle={TOOLTIP_STYLE} />
                      <Area
                        type="monotone"
                        dataKey="submitted"
                        stroke="#142B3B"
                        fill="#e2e8f0"
                        name="Submitted"
                      />
                      <Area
                        type="monotone"
                        dataKey="resolved"
                        stroke="#0F766E"
                        fill="#E8F5F1"
                        name="Resolved"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </SurfaceCard>

              <SurfaceCard title="Department Performance" subtitle="Assigned vs resolved tickets">
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={deptSummary} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                      <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
                      <YAxis
                        dataKey="name"
                        type="category"
                        width={150}
                        tick={{ fontSize: 10, fill: '#475569' }}
                      />
                      <Tooltip contentStyle={TOOLTIP_STYLE} />
                      <Bar dataKey="total" fill="#142B3B" name="Assigned" radius={[0, 6, 6, 0]} />
                      <Bar dataKey="resolved" fill="#0F766E" name="Resolved" radius={[0, 6, 6, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </SurfaceCard>

              <SurfaceCard title="Category Statistics & Resolution Time" subtitle="Volume and average hours to resolve">
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={categoryStats}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis dataKey="shortName" tick={{ fontSize: 11, fill: '#475569' }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
                      <Tooltip contentStyle={TOOLTIP_STYLE} />
                      <Bar dataKey="total" fill="#0F766E" name="Total Tickets" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="avgResHours" fill="#F59E0B" name="Avg Resolution (hrs)" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </SurfaceCard>

              <SurfaceCard title="Geographic Distribution (By Ward)" subtitle="Complaint density across municipal wards">
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={geoDistribution}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis dataKey="ward" tick={{ fontSize: 11, fill: '#475569' }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
                      <Tooltip contentStyle={TOOLTIP_STYLE} />
                      <Bar dataKey="count" fill="#142B3B" name="Complaints" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </SurfaceCard>
            </div>

            <div className="grid gap-6 lg:grid-cols-3">
              <SurfaceCard title="Breakdown by Category">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 text-slate-500">
                    <tr>
                      <th className="py-2 font-semibold">Category</th>
                      <th className="py-2 text-right font-semibold">Total</th>
                      <th className="py-2 text-right font-semibold">Resolved</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 tabular-nums">
                    {categoryStats.map((r) => (
                      <tr key={r.category}>
                        <td className="py-2.5 font-medium text-[#142B3B]">{r.category}</td>
                        <td className="py-2.5 text-right font-mono">{r.total}</td>
                        <td className="py-2.5 text-right font-mono font-semibold text-[#0F766E]">
                          {r.resolved}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </SurfaceCard>

              <SurfaceCard title="Breakdown by Status">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 text-slate-500">
                    <tr>
                      <th className="py-2 font-semibold">Status</th>
                      <th className="py-2 text-right font-semibold">Count</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 tabular-nums">
                    {statusBreakdown.map((r) => (
                      <tr key={r.status}>
                        <td className="py-2.5 font-medium text-[#142B3B]">{r.status}</td>
                        <td className="py-2.5 text-right font-mono">{r.count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </SurfaceCard>

              <SurfaceCard title="Breakdown by Severity">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 text-slate-500">
                    <tr>
                      <th className="py-2 font-semibold">Severity</th>
                      <th className="py-2 text-right font-semibold">Count</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 tabular-nums">
                    {priorityBreakdown.map((r) => (
                      <tr key={r.priority}>
                        <td className="py-2.5 font-medium text-[#142B3B]">{r.priority}</td>
                        <td className="py-2.5 text-right font-mono">{r.count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </SurfaceCard>
            </div>
          </>
        )}
      </div>
    </PortalLayout>
  );
}
