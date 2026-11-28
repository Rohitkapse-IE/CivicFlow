import { useEffect, useState } from 'react';
import { CheckCircle2, Database, RotateCcw, Sliders } from 'lucide-react';
import { PortalLayout } from '../../components/Layout.jsx';
import ConfirmDialog from '../../components/ConfirmDialog.jsx';
import { PageHeader, SurfaceCard } from '../../components/ui.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import {
  getSystemSettings,
  resetDemoDatabase,
  updateSystemSettings,
} from '../../services/dataService.js';

export default function AdminSettingsPage() {
  const { user, updateProfile, isDemoMode } = useAuth();
  const [profileForm, setProfileForm] = useState({
    full_name: user?.full_name || '',
    phone: user?.phone || '',
    ward_locality: user?.ward_locality || '',
  });
  const [dupConfig, setDupConfig] = useState({
    similarity_threshold: 0.45,
    radius_meters: 500,
    require_category_match: true,
  });
  const [savedMsg, setSavedMsg] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    getSystemSettings().then((cfg) => {
      if (cfg) setDupConfig(cfg);
    });
  }, []);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavedMsg('');
    await updateProfile(profileForm);
    setSavedMsg('Administrator profile saved.');
  };

  const handleSaveDupSettings = async (e) => {
    e.preventDefault();
    setSavedMsg('');
    await updateSystemSettings({
      similarity_threshold: Number(dupConfig.similarity_threshold),
      radius_meters: Number(dupConfig.radius_meters),
      require_category_match: Boolean(dupConfig.require_category_match),
    });
    setSavedMsg('Duplicate detection settings updated.');
  };

  const handleResetDemo = () => {
    resetDemoDatabase();
    setConfirmReset(false);
    setSavedMsg('Demo dataset restored to initial sample records.');
  };

  return (
    <PortalLayout role="admin">
      <div className="mx-auto max-w-4xl space-y-6">
        <PageHeader
          eyebrow="Configuration"
          title="Admin Profile & System Settings"
          description="Update authority profile details, tune duplicate matching thresholds, and view backend status."
        />

        {savedMsg && (
          <div className="flex items-center gap-2 rounded-2xl border border-[#0F766E]/25 bg-[#E8F5F1] p-4 text-xs font-semibold text-[#0F766E]">
            <CheckCircle2 className="h-4 w-4" />
            {savedMsg}
          </div>
        )}

        <div className="grid gap-6 md:grid-cols-2">
          <SurfaceCard title="Administrator Profile">
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#142B3B]">Full Name</label>
                <input
                  type="text"
                  value={profileForm.full_name}
                  onChange={(e) => setProfileForm((p) => ({ ...p, full_name: e.target.value }))}
                  className="input-field mt-1.5"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#142B3B]">Phone</label>
                <input
                  type="text"
                  value={profileForm.phone}
                  onChange={(e) => setProfileForm((p) => ({ ...p, phone: e.target.value }))}
                  className="input-field mt-1.5"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#142B3B]">
                  Office / Division
                </label>
                <input
                  type="text"
                  value={profileForm.ward_locality}
                  onChange={(e) =>
                    setProfileForm((p) => ({ ...p, ward_locality: e.target.value }))
                  }
                  className="input-field mt-1.5"
                />
              </div>
              <button type="submit" className="btn-primary py-2 text-xs">
                Save Profile
              </button>
            </form>
          </SurfaceCard>

          <SurfaceCard
            title="Duplicate Detection Thresholds"
            action={<Sliders className="h-4 w-4 text-[#0F766E]" />}
          >
            <form onSubmit={handleSaveDupSettings} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#142B3B] tabular-nums">
                  Similarity Threshold ({Math.round(dupConfig.similarity_threshold * 100)}%)
                </label>
                <input
                  type="range"
                  min="0.25"
                  max="0.85"
                  step="0.05"
                  value={dupConfig.similarity_threshold}
                  onChange={(e) =>
                    setDupConfig((p) => ({ ...p, similarity_threshold: Number(e.target.value) }))
                  }
                  className="mt-2 w-full accent-[#0F766E]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#142B3B]">
                  Maximum Geo Radius (meters)
                </label>
                <input
                  type="number"
                  min="50"
                  max="5000"
                  step="50"
                  value={dupConfig.radius_meters}
                  onChange={(e) =>
                    setDupConfig((p) => ({ ...p, radius_meters: Number(e.target.value) }))
                  }
                  className="input-field mt-1.5 font-mono"
                />
              </div>
              <label className="flex items-center gap-2 text-xs font-medium text-[#142B3B]">
                <input
                  type="checkbox"
                  checked={dupConfig.require_category_match}
                  onChange={(e) =>
                    setDupConfig((p) => ({ ...p, require_category_match: e.target.checked }))
                  }
                  className="rounded accent-[#0F766E]"
                />
                Require matching complaint category
              </label>
              <button type="submit" className="btn-teal py-2 text-xs">
                Update Thresholds
              </button>
            </form>
          </SurfaceCard>
        </div>

        <SurfaceCard title="Backend & AI Status">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#142B3B] text-[#E8F5F1]">
                <Database className="h-5 w-5" />
              </div>
              <div>
                <p className="font-display text-sm font-bold text-[#142B3B]">
                  {isDemoMode
                    ? 'Demo Mode (Local Browser Storage)'
                    : 'Live Supabase PostgreSQL Connected'}
                </p>
                <p className="mt-0.5 text-xs text-slate-600">
                  {isDemoMode
                    ? 'Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env to connect live Supabase Auth, PostgreSQL, Storage, and Edge Functions.'
                    : 'Connected to live Supabase PostgreSQL, Auth, Storage, and Edge Functions.'}
                </p>
              </div>
            </div>
            {isDemoMode && (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-100"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Demo Data
              </button>
            )}
          </div>
        </SurfaceCard>

        <ConfirmDialog
          open={confirmReset}
          title="Reset Local Demo Data?"
          message="This will restore the initial sample complaints, duplicate groups, and notifications in browser localStorage."
          confirmLabel="Reset Data"
          variant="danger"
          onConfirm={handleResetDemo}
          onCancel={() => setConfirmReset(false)}
        />
      </div>
    </PortalLayout>
  );
}
