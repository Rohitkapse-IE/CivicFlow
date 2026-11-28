import { useEffect, useState } from 'react';
import { Building2, Mail, Plus, UserCheck } from 'lucide-react';
import { PortalLayout } from '../../components/Layout.jsx';
import { LoadingBlock, PageHeader, SurfaceCard } from '../../components/ui.jsx';
import { CATEGORIES } from '../../constants/civic.js';
import {
  createOrUpdateDepartment,
  fetchAllComplaintsAdmin,
  fetchDepartments,
} from '../../services/dataService.js';

export default function AdminDepartmentsPage() {
  const [departments, setDepartments] = useState([]);
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    name: '',
    description: '',
    contact_email: '',
    lead_officer: '',
    officersText: '',
    categories: [],
  });
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [depts, cmps] = await Promise.all([fetchDepartments(), fetchAllComplaintsAdmin()]);
      setDepartments(depts);
      setComplaints(cmps);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({
      name: '',
      description: '',
      contact_email: '',
      lead_officer: '',
      officersText: '',
      categories: [],
    });
    setShowForm(true);
  };

  const openEdit = (dept) => {
    setEditing(dept);
    setForm({
      name: dept.name || '',
      description: dept.description || '',
      contact_email: dept.contact_email || '',
      lead_officer: dept.lead_officer || '',
      officersText: (dept.officers || []).join(', '),
      categories: dept.categories || [],
    });
    setShowForm(true);
  };

  const toggleCategory = (cat) => {
    setForm((prev) => ({
      ...prev,
      categories: prev.categories.includes(cat)
        ? prev.categories.filter((c) => c !== cat)
        : [...prev.categories, cat],
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await createOrUpdateDepartment({
        id: editing?.id,
        name: form.name.trim(),
        description: form.description.trim(),
        contact_email: form.contact_email.trim(),
        lead_officer: form.lead_officer.trim(),
        officers: form.officersText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        categories: form.categories,
      });
      setShowForm(false);
      await load();
    } finally {
      setSaving(false);
    }
  };

  return (
    <PortalLayout role="admin">
      <div className="space-y-6">
        <PageHeader
          eyebrow="City Structure"
          title="Department Management"
          description="Manage municipal engineering departments, lead officers, and handled issue categories."
          actions={
            <button type="button" onClick={openCreate} className="btn-teal">
              <Plus className="h-4 w-4" />
              Add Department
            </button>
          }
        />

        {showForm && (
          <SurfaceCard
            title={editing ? `Edit ${editing.name}` : 'Create Municipal Department'}
            className="border-[#0F766E]/40"
          >
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#142B3B]">
                    Department Name *
                  </label>
                  <input
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                    className="input-field mt-1.5"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#142B3B]">
                    Contact Email
                  </label>
                  <input
                    type="email"
                    value={form.contact_email}
                    onChange={(e) => setForm((p) => ({ ...p, contact_email: e.target.value }))}
                    className="input-field mt-1.5"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#142B3B]">Lead Officer</label>
                  <input
                    type="text"
                    value={form.lead_officer}
                    onChange={(e) => setForm((p) => ({ ...p, lead_officer: e.target.value }))}
                    className="input-field mt-1.5"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#142B3B]">
                    Field Officers (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={form.officersText}
                    onChange={(e) => setForm((p) => ({ ...p, officersText: e.target.value }))}
                    placeholder="Er. Sharma, Er. Nair"
                    className="input-field mt-1.5"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#142B3B]">Description</label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                  className="input-field mt-1.5"
                />
              </div>
              <div>
                <span className="block text-xs font-semibold text-[#142B3B]">
                  Handled Categories
                </span>
                <div className="mt-2 flex flex-wrap gap-2">
                  {CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => toggleCategory(cat)}
                      className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                        form.categories.includes(cat)
                          ? 'border-[#0F766E] bg-[#0F766E] text-white'
                          : 'border-slate-300 bg-white text-[#142B3B] hover:bg-slate-50'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="btn-secondary py-2 text-xs"
                >
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="btn-teal py-2 text-xs">
                  {saving ? 'Saving...' : 'Save Department'}
                </button>
              </div>
            </form>
          </SurfaceCard>
        )}

        {loading ? (
          <LoadingBlock rows={4} message="Loading municipal departments..." />
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {departments.map((d) => {
              const assignedCount = complaints.filter(
                (c) => c.assigned_department_id === d.id
              ).length;
              return (
                <div
                  key={d.id}
                  className="saas-card flex flex-col justify-between p-6 transition hover:border-[#0F766E]/40"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#142B3B] text-[#E8F5F1]">
                          <Building2 className="h-5 w-5" />
                        </div>
                        <div>
                          <h2 className="font-display text-base font-bold text-[#142B3B]">
                            {d.name}
                          </h2>
                          <span className="text-xs font-medium text-slate-500 tabular-nums">
                            {assignedCount} assigned complaint(s)
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => openEdit(d)}
                        className="btn-secondary px-3 py-1.5 text-xs"
                      >
                        Edit
                      </button>
                    </div>
                    {d.description && (
                      <p className="mt-3 text-xs leading-relaxed text-slate-600">
                        {d.description}
                      </p>
                    )}
                    <div className="mt-4 space-y-1.5 text-xs text-slate-600">
                      {d.lead_officer && (
                        <p className="flex items-center gap-2">
                          <UserCheck className="h-3.5 w-3.5 text-[#0F766E]" />
                          Lead: <strong className="text-[#142B3B]">{d.lead_officer}</strong>
                        </p>
                      )}
                      {d.contact_email && (
                        <p className="flex items-center gap-2">
                          <Mail className="h-3.5 w-3.5 text-slate-400" />
                          {d.contact_email}
                        </p>
                      )}
                    </div>
                  </div>
                  {d.categories?.length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-1.5 border-t border-slate-100 pt-3.5">
                      {d.categories.map((cat) => (
                        <span
                          key={cat}
                          className="rounded-lg border border-[#0F766E]/20 bg-[#E8F5F1] px-2.5 py-0.5 text-[11px] font-semibold text-[#0F766E]"
                        >
                          {cat}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </PortalLayout>
  );
}
