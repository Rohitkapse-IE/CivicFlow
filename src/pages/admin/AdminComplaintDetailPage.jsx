import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BrainCircuit,
  CheckCircle2,
  Clock,
  CopyCheck,
  EyeOff,
  MapPin,
  Star,
} from 'lucide-react';
import { PortalLayout } from '../../components/Layout.jsx';
import ComplaintMap from '../../components/ComplaintMap.jsx';
import ConfirmDialog from '../../components/ConfirmDialog.jsx';
import { CategoryBadge, PriorityBadge, StatusBadge } from '../../components/Badges.jsx';
import { ComplaintTimeline, LoadingBlock, SurfaceCard } from '../../components/ui.jsx';
import { PRIORITIES, STATUSES } from '../../constants/civic.js';
import { useAuth } from '../../context/AuthContext.jsx';
import {
  adminUpdateComplaint,
  fetchComplaintById,
  fetchDepartments,
  findDuplicatesForComplaint,
} from '../../services/dataService.js';
import {
  formatAnalysisMethod,
  formatDateTime,
  formatDistance,
} from '../../utils/formatters.js';

export default function AdminComplaintDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [complaint, setComplaint] = useState(null);
  const [departments, setDepartments] = useState([]);
  const [duplicates, setDuplicates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [status, setStatus] = useState('Submitted');
  const [priority, setPriority] = useState('MEDIUM');
  const [departmentId, setDepartmentId] = useState('');
  const [officer, setOfficer] = useState('');
  const [notes, setNotes] = useState('');
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [cmp, depts] = await Promise.all([
          fetchComplaintById(id),
          fetchDepartments(),
        ]);
        if (!active) return;
        setComplaint(cmp);
        setDepartments(depts);
        setStatus(cmp.status);
        setPriority(cmp.priority);
        setDepartmentId(cmp.assigned_department_id || '');
        setOfficer(cmp.assigned_officer || '');
        setResolutionNotes(cmp.resolution_notes || '');

        const dupList = await findDuplicatesForComplaint(cmp);
        if (active) setDuplicates(dupList);
      } catch (err) {
        if (active) setError(err?.message || 'Failed to load complaint.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [id]);

  const selectedDept = departments.find((d) => d.id === departmentId);

  const performSave = async () => {
    setConfirmOpen(false);
    setSaving(true);
    setSaveMessage('');
    setError('');
    try {
      const updated = await adminUpdateComplaint(
        complaint.id,
        {
          status,
          priority,
          assigned_department_id: departmentId || null,
          assigned_officer: officer || null,
          notes: notes.trim() || undefined,
          resolution_notes: resolutionNotes.trim() || null,
        },
        user
      );
      setComplaint(updated);
      setNotes('');
      setSaveMessage('Complaint updated and logged in audit history.');
    } catch (err) {
      setError(err?.message || 'Update failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSubmit = (e) => {
    e.preventDefault();
    if (status === 'Rejected' || status === 'Resolved') {
      setConfirmOpen(true);
    } else {
      performSave();
    }
  };

  return (
    <PortalLayout role="admin">
      <div className="mx-auto max-w-6xl space-y-6">
        <Link
          to="/admin/complaints"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F766E] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to All Complaints
        </Link>

        {loading ? (
          <LoadingBlock rows={5} message="Loading complaint record & duplicate analysis..." />
        ) : error && !complaint ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
            {error}
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="space-y-6 lg:col-span-2">
              <SurfaceCard>
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
                  <div>
                    <span className="rounded-lg bg-[#142B3B] px-2.5 py-1 font-mono text-xs font-bold text-[#E8F5F1]">
                      {complaint.tracking_id}
                    </span>
                    <h1 className="mt-3 font-display text-xl font-bold text-[#142B3B]">
                      {complaint.title}
                    </h1>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <CategoryBadge category={complaint.category} />
                      <StatusBadge status={complaint.status} />
                      <PriorityBadge priority={complaint.priority} />
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#F8FAFC] px-3.5 py-2 text-right text-xs">
                    <p className="text-slate-500">Submitted</p>
                    <p className="mt-0.5 font-semibold text-[#142B3B]">
                      {formatDateTime(complaint.created_at)}
                    </p>
                  </div>
                </div>

                <div className="mt-5">
                  <ComplaintTimeline
                    status={complaint.status}
                    hasAiAnalysis={Boolean(complaint.ai_analyzed_at || complaint.ai_analysis_method)}
                    hasDepartment={Boolean(complaint.department_name || complaint.assigned_department_id)}
                  />
                </div>

                <p className="mt-5 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                  {complaint.description}
                </p>

                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  <div className="flex items-start gap-2.5 rounded-xl border border-[#0F766E]/20 bg-[#E8F5F1]/60 p-3.5 text-xs">
                    <EyeOff className="mt-0.5 h-4 w-4 shrink-0 text-[#0F766E]" />
                    <div>
                      <p className="font-semibold text-[#142B3B]">Reporter Identity</p>
                      <p className="mt-0.5 font-bold text-[#0F766E]">
                        Anonymous Citizen (Protected)
                      </p>
                      <p className="text-slate-600">
                        No name, email, phone, or IP stored.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5 text-xs">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#0F766E]" />
                    <div>
                      <p className="font-semibold text-[#142B3B]">
                        Location ({complaint.location_precision || 'none'})
                      </p>
                      <p className="mt-0.5 text-slate-700">
                        {complaint.location_address || 'Area / ward only'}{' '}
                        {complaint.ward ? `(${complaint.ward})` : ''}
                      </p>
                      {complaint.latitude != null && (
                        <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                          {complaint.latitude}, {complaint.longitude}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </SurfaceCard>

              <SurfaceCard
                title="AI Analysis & Department Recommendation"
                action={
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#0F766E]/25 bg-[#E8F5F1] px-3 py-1 text-xs font-semibold text-[#0F766E]">
                    <BrainCircuit className="h-3.5 w-3.5" />
                    {formatAnalysisMethod(complaint.ai_analysis_method)}
                  </span>
                }
              >
                <div className="grid gap-3 text-xs sm:grid-cols-3">
                  <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5">
                    <span className="text-slate-500">AI Category</span>
                    <p className="mt-1 font-semibold text-[#142B3B]">
                      {complaint.ai_predicted_category || complaint.category}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5">
                    <span className="text-slate-500">AI Suggested Severity</span>
                    <div className="mt-1">
                      <PriorityBadge priority={complaint.ai_severity || complaint.priority} />
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5">
                    <span className="text-slate-500">Recommended Dept</span>
                    <p className="mt-1 font-semibold text-[#0F766E]">
                      {complaint.ai_recommended_department || 'Review manually'}
                    </p>
                  </div>
                </div>
                {complaint.ai_summary && (
                  <p className="mt-3 text-xs leading-relaxed text-slate-600">
                    {complaint.ai_summary}
                  </p>
                )}
              </SurfaceCard>

              <SurfaceCard
                title={`Potential Duplicate Complaints (${duplicates.length})`}
                action={
                  <Link
                    to="/admin/duplicates"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F766E] hover:underline"
                  >
                    <CopyCheck className="h-3.5 w-3.5" />
                    Duplicate Groups &rarr;
                  </Link>
                }
              >
                {duplicates.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No overlapping unresolved complaints matched similarity and radius thresholds.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {duplicates.map((d) => (
                      <div
                        key={d.complaint_id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/60 p-3.5 text-xs"
                      >
                        <div>
                          <Link
                            to={`/admin/complaints/${d.complaint_id}`}
                            className="font-mono font-bold text-[#142B3B] hover:underline"
                          >
                            {d.tracking_id}
                          </Link>
                          <p className="mt-0.5 font-semibold text-slate-900">{d.title}</p>
                          <p className="mt-0.5 text-slate-600">
                            Similarity:{' '}
                            <strong className="text-amber-900">
                              {Math.round(d.similarity_score * 100)}%
                            </strong>{' '}
                            &bull; {formatDistance(d.distance_meters)}
                          </p>
                        </div>
                        <StatusBadge status={d.status} />
                      </div>
                    ))}
                  </div>
                )}
              </SurfaceCard>

              {complaint.images?.length > 0 && (
                <SurfaceCard title="EXIF-Stripped Photo Evidence">
                  <div className="grid gap-3 sm:grid-cols-2">
                    {complaint.images.map((img) => (
                      <img
                        key={img.id}
                        src={img.public_url}
                        alt="Complaint evidence"
                        className="max-h-64 w-full rounded-xl border border-slate-200 object-cover"
                      />
                    ))}
                  </div>
                </SurfaceCard>
              )}

              {complaint.latitude != null && complaint.longitude != null && (
                <SurfaceCard title="Incident GIS Map">
                  <ComplaintMap
                    complaints={[complaint]}
                    detailBasePath=""
                    heightClass="h-64"
                    zoom={15}
                  />
                </SurfaceCard>
              )}

              <SurfaceCard title="Audit & Status History">
                <ol className="space-y-4 border-l-2 border-[#0F766E]/30 pl-5">
                  {(complaint.status_history || []).map((h) => (
                    <li key={h.id} className="relative">
                      <span className="absolute -left-[27px] top-1 h-3.5 w-3.5 rounded-full border-2 border-white bg-[#0F766E]" />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#142B3B]">
                          {h.change_type === 'priority'
                            ? `Priority Override: ${h.old_priority} → ${h.new_priority}`
                            : h.change_type === 'assignment'
                              ? 'Department / Officer Assignment'
                              : `Status: ${h.new_status}`}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                          <Clock className="h-3 w-3" />
                          {formatDateTime(h.created_at)}
                        </span>
                      </div>
                      {h.notes && <p className="mt-1 text-xs text-slate-600">{h.notes}</p>}
                    </li>
                  ))}
                </ol>
              </SurfaceCard>

              {complaint.feedback && (
                <SurfaceCard title="Anonymous Citizen Feedback">
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Star
                        key={n}
                        className={`h-4 w-4 ${
                          n <= complaint.feedback.rating
                            ? 'fill-[#F59E0B] text-[#F59E0B]'
                            : 'text-slate-300'
                        }`}
                      />
                    ))}
                    <span className="ml-2 text-xs font-bold text-[#142B3B]">
                      {complaint.feedback.rating} / 5
                    </span>
                  </div>
                  {complaint.feedback.comments && (
                    <p className="mt-2 text-xs text-slate-600">{complaint.feedback.comments}</p>
                  )}
                </SurfaceCard>
              )}
            </div>

            <div>
              <form
                onSubmit={handleSaveSubmit}
                className="saas-card sticky top-24 space-y-4 p-6"
              >
                <div className="border-b border-slate-100 pb-3">
                  <h2 className="font-display text-base font-bold text-[#142B3B]">
                    Authority Actions
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Updates are immediately visible on the reporter&apos;s private tracking link.
                  </p>
                </div>

                {saveMessage && (
                  <div className="flex items-center gap-2 rounded-xl border border-[#0F766E]/25 bg-[#E8F5F1] p-3 text-xs font-semibold text-[#0F766E]">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    {saveMessage}
                  </div>
                )}
                {error && (
                  <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                    {error}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-[#142B3B]">
                    Workflow Status
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    className="select-field mt-1.5 w-full"
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#142B3B]">
                    Severity Override
                  </label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value)}
                    className="select-field mt-1.5 w-full"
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
                    value={departmentId}
                    onChange={(e) => {
                      setDepartmentId(e.target.value);
                      const dept = departments.find((d) => d.id === e.target.value);
                      if (dept && !officer) {
                        setOfficer(dept.lead_officer || '');
                      }
                    }}
                    className="select-field mt-1.5 w-full"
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
                    Assigned Field Officer
                  </label>
                  <input
                    type="text"
                    value={officer}
                    onChange={(e) => setOfficer(e.target.value)}
                    list="dept-officers-list"
                    placeholder="Officer name"
                    className="input-field mt-1.5"
                  />
                  {selectedDept?.officers?.length > 0 && (
                    <datalist id="dept-officers-list">
                      {selectedDept.officers.map((o) => (
                        <option key={o} value={o} />
                      ))}
                    </datalist>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#142B3B]">
                    Status Update / Audit Note
                  </label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Reason for update or dispatch note..."
                    className="input-field mt-1.5"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#142B3B]">
                    Public Resolution Notes
                  </label>
                  <textarea
                    rows={2}
                    value={resolutionNotes}
                    onChange={(e) => setResolutionNotes(e.target.value)}
                    placeholder="Visible to reporter via their Secret Access Code..."
                    className="input-field mt-1.5"
                  />
                </div>

                <button type="submit" disabled={saving} className="btn-teal w-full">
                  {saving ? 'Saving Updates...' : 'Save Changes'}
                </button>
              </form>
            </div>
          </div>
        )}

        <ConfirmDialog
          open={confirmOpen}
          title={`Confirm "${status}" Status`}
          message={`Are you sure you want to mark ${complaint?.tracking_id} as ${status}? This logs an official audit entry.`}
          confirmLabel={`Confirm ${status}`}
          variant={status === 'Rejected' ? 'danger' : 'primary'}
          onConfirm={performSave}
          onCancel={() => setConfirmOpen(false)}
        />
      </div>
    </PortalLayout>
  );
}
