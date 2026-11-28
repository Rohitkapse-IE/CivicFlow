import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BrainCircuit,
  Check,
  CheckCircle2,
  Construction,
  Copy,
  CopyCheck,
  Crosshair,
  Download,
  Droplets,
  EyeOff,
  HelpCircle,
  ImagePlus,
  Lightbulb,
  Lock,
  MapPin,
  ShieldCheck,
  Sparkles,
  Trash2,
  Waves,
  X,
} from 'lucide-react';
import { PortalLayout } from '../../components/Layout.jsx';
import ComplaintMap from '../../components/ComplaintMap.jsx';
import { PriorityBadge } from '../../components/Badges.jsx';
import { PageHeader, SurfaceCard } from '../../components/ui.jsx';
import { CATEGORIES } from '../../constants/civic.js';
import {
  analyzeComplaint,
  checkPotentialDuplicatesPreview,
  saveDeviceReceipt,
  submitAnonymousComplaint,
} from '../../services/dataService.js';
import { formatAnalysisMethod, formatDistance } from '../../utils/formatters.js';
import {
  approximateCoordinates,
  detectPII,
  redactPII,
  stripImageMetadata,
} from '../../utils/privacyShield.js';

const CATEGORY_OPTIONS = [
  { name: 'Road Damage', label: 'Potholes & Roads', icon: Construction },
  { name: 'Garbage/Waste', label: 'Garbage & Waste', icon: Trash2 },
  { name: 'Water Leakage', label: 'Water Leakage', icon: Droplets },
  { name: 'Streetlight', label: 'Broken Streetlight', icon: Lightbulb },
  { name: 'Drainage', label: 'Drainage & Flooding', icon: Waves },
  { name: 'Other', label: 'Other / Public Service', icon: HelpCircle },
];

const STEPS = [
  { id: 1, label: '1. Issue & PII Check' },
  { id: 2, label: '2. Photo & AI Triage' },
  { id: 3, label: '3. Location & Privacy Review' },
];

export default function ReportComplaintPage() {
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({
    title: '',
    description: '',
    category: 'Road Damage',
    location_address: '',
    ward: '',
    latitude: '',
    longitude: '',
    location_precision: 'approximate',
  });

  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [exifStatus, setExifStatus] = useState(null);
  const [dragActive, setDragActive] = useState(false);

  const [aiPreview, setAiPreview] = useState(null);
  const [analyzingAi, setAnalyzingAi] = useState(false);
  const [dupSuggestions, setDupSuggestions] = useState([]);

  const [saveLocalReceipt, setSaveLocalReceipt] = useState(true);
  const [locating, setLocating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState(null);
  const [copiedField, setCopiedField] = useState('');

  // Real-time Privacy Shield PII detection
  const titlePii = detectPII(form.title);
  const descPii = detectPII(form.description);
  const addrPii = detectPII(form.location_address);
  const anyPiiDetected = titlePii.hasPII || descPii.hasPII || addrPii.hasPII;
  const allFindings = [...titlePii.findings, ...descPii.findings, ...addrPii.findings];

  const handleField = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const handleRedactAllPii = () => {
    setForm((prev) => ({
      ...prev,
      title: redactPII(prev.title),
      description: redactPII(prev.description),
      location_address: redactPII(prev.location_address),
    }));
  };

  const acceptFile = async (file) => {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Please upload a JPG, PNG, or WebP image.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Photo must be 5 MB or smaller.');
      return;
    }
    setError('');
    const result = await stripImageMetadata(file);
    setPhotoFile(result.file);
    setExifStatus({ stripped: result.stripped, details: result.details });
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    setPhotoPreview(URL.createObjectURL(result.file));
  };

  const handlePhotoChange = (e) => {
    acceptFile(e.target.files?.[0]);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragActive(false);
    acceptFile(e.dataTransfer.files?.[0]);
  };

  const clearPhoto = () => {
    setPhotoFile(null);
    setExifStatus(null);
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    setPhotoPreview('');
  };

  const runSmartPreview = async (latOverride = null, lngOverride = null) => {
    if (form.title.trim().length < 5 && form.description.trim().length < 10) return;
    setAnalyzingAi(true);
    try {
      const res = await analyzeComplaint({
        title: form.title,
        description: form.description,
        category: form.category,
      });
      setAiPreview(res);

      const lat = latOverride ?? (form.latitude === '' ? null : Number(form.latitude));
      const lng = lngOverride ?? (form.longitude === '' ? null : Number(form.longitude));
      const matches = await checkPotentialDuplicatesPreview({
        id: 'draft',
        title: form.title,
        description: form.description,
        category: form.category,
        latitude: lat,
        longitude: lng,
      });
      setDupSuggestions(matches);
    } finally {
      setAnalyzingAi(false);
    }
  };

  const goToStep = async (nextStep) => {
    setError('');
    if (nextStep > 1) {
      if (form.title.trim().length < 5) {
        setError('Please enter a short summary title (at least 5 characters).');
        return;
      }
      if (form.description.trim().length < 15) {
        setError('Please describe the issue in at least 15 characters.');
        return;
      }
    }
    setStep(nextStep);
    if (nextStep === 2 && !aiPreview) {
      await runSmartPreview();
    }
  };

  const handleDetectGps = () => {
    if (!navigator.geolocation) {
      setError('Browser GPS is unavailable. You can click the map or enter a neighborhood/ward.');
      return;
    }
    setLocating(true);
    setError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setForm((prev) => ({
          ...prev,
          latitude: lat,
          longitude: lng,
          location_precision: prev.location_precision === 'none' ? 'approximate' : prev.location_precision,
        }));
        setLocating(false);
        runSmartPreview(lat, lng);
      },
      (geoErr) => {
        setError(`GPS permission unavailable (${geoErr.message}). Click the map or type a landmark.`);
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleMapSelect = ({ lat, lng }) => {
    setForm((prev) => ({
      ...prev,
      latitude: lat,
      longitude: lng,
      location_precision: prev.location_precision === 'none' ? 'approximate' : prev.location_precision,
    }));
    runSmartPreview(lat, lng);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (form.title.trim().length < 5 || form.description.trim().length < 15) {
      setError('Please provide a valid title (min 5 chars) and description (min 15 chars).');
      return;
    }

    const lat = form.latitude === '' ? null : Number(form.latitude);
    const lng = form.longitude === '' ? null : Number(form.longitude);

    if (
      form.location_precision !== 'none' &&
      lat === null &&
      lng === null &&
      !form.location_address.trim() &&
      !form.ward.trim()
    ) {
      setError('Please select a map/GPS point, enter a neighborhood/address, or choose Text-Only.');
      return;
    }

    if (form.location_precision === 'none' && !form.location_address.trim() && !form.ward.trim()) {
      setError('Please enter at least a ward or landmark description so city teams know the area.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await submitAnonymousComplaint(
        {
          ...form,
          latitude: form.location_precision === 'none' ? null : lat,
          longitude: form.location_precision === 'none' ? null : lng,
        },
        photoFile
      );

      if (saveLocalReceipt) {
        saveDeviceReceipt({
          tracking_id: result.tracking_id,
          access_code: result.access_code,
          title: form.title.trim(),
          category: form.category,
          created_at: result.complaint?.created_at,
        });
      }

      setReceipt(result);
    } catch (err) {
      setError(err?.message || 'Unable to submit anonymous complaint.');
    } finally {
      setSubmitting(false);
    }
  };

  const copyText = (key, value) => {
    navigator.clipboard?.writeText(value);
    setCopiedField(key);
    setTimeout(() => setCopiedField(''), 2000);
  };

  const downloadReceiptFile = () => {
    if (!receipt) return;
    const text = [
      'CivicFlow Anonymous Complaint Receipt',
      '======================================',
      `Tracking ID:        ${receipt.tracking_id}`,
      `Secret Access Code: ${receipt.access_code}`,
      `Category:           ${receipt.complaint?.category}`,
      `AI Severity:        ${receipt.complaint?.priority}`,
      `Recommended Dept:   ${receipt.complaint?.ai_recommended_department || 'Pending'}`,
      `Submitted At:       ${receipt.complaint?.created_at}`,
      '',
      'IMPORTANT: Keep both your Tracking ID and Secret Access Code safe.',
      'They are required together to check status updates or submit feedback.',
    ].join('\n');
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${receipt.tracking_id}-receipt.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  if (receipt) {
    return (
      <PortalLayout role="citizen">
        <div className="mx-auto max-w-2xl">
          <div className="saas-card overflow-hidden animate-fade-in">
            <div className="border-b border-[#0F766E]/20 bg-[#E8F5F1] px-8 py-6">
              <div className="flex items-center gap-3.5">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0F766E] text-white shadow-sm">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <div>
                  <h1 className="font-display text-xl font-bold text-[#142B3B]">
                    Anonymous Report Submitted
                  </h1>
                  <p className="text-xs text-[#0F766E]">
                    Zero personal profile or account was created or linked to this report.
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-6 p-8">
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950">
                <strong>Save Your Two-Part Receipt Now:</strong> Your Secret Access Code is shown
                only once and cannot be recovered if lost. Both codes are required to track updates
                privately.
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Tracking ID
                    </span>
                    <button
                      type="button"
                      onClick={() => copyText('id', receipt.tracking_id)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F766E]"
                    >
                      {copiedField === 'id' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      {copiedField === 'id' ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <p className="mt-2 font-mono text-lg font-bold text-[#142B3B]">
                    {receipt.tracking_id}
                  </p>
                </div>

                <div className="rounded-2xl border border-[#0F766E]/30 bg-[#E8F5F1]/60 p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#0F766E]">
                      Secret Access Code
                    </span>
                    <button
                      type="button"
                      onClick={() => copyText('code', receipt.access_code)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F766E]"
                    >
                      {copiedField === 'code' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      {copiedField === 'code' ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <p className="mt-2 font-mono text-lg font-bold text-[#142B3B]">
                    {receipt.access_code}
                  </p>
                </div>
              </div>

              <div className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-4 text-xs sm:grid-cols-3">
                <div>
                  <span className="text-slate-500">Category</span>
                  <p className="mt-1 font-semibold text-[#142B3B]">
                    {receipt.complaint?.category}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">AI Severity</span>
                  <div className="mt-1">
                    <PriorityBadge priority={receipt.complaint?.priority} />
                  </div>
                </div>
                <div>
                  <span className="text-slate-500">Recommended Dept</span>
                  <p className="mt-1 font-semibold text-[#142B3B]">
                    {receipt.complaint?.ai_recommended_department || 'Triage Pending'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <button type="button" onClick={downloadReceiptFile} className="btn-secondary">
                  <Download className="h-4 w-4 text-[#0F766E]" />
                  Download Receipt (.txt)
                </button>
                <Link
                  to="/track"
                  state={{
                    prefillId: receipt.tracking_id,
                    prefillCode: receipt.access_code,
                  }}
                  className="btn-teal"
                >
                  Track This Complaint
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setReceipt(null);
                    setStep(1);
                    setForm({
                      title: '',
                      description: '',
                      category: 'Road Damage',
                      location_address: '',
                      ward: '',
                      latitude: '',
                      longitude: '',
                      location_precision: 'approximate',
                    });
                    clearPhoto();
                    setAiPreview(null);
                    setDupSuggestions([]);
                  }}
                  className="rounded-xl px-4 py-2.5 text-sm font-semibold text-[#0F766E] hover:bg-[#E8F5F1]"
                >
                  Submit Another Report
                </button>
              </div>
            </div>
          </div>
        </div>
      </PortalLayout>
    );
  }

  const previewMapPoint = (() => {
    if (form.location_precision === 'none' || form.latitude === '' || form.longitude === '') {
      return null;
    }
    if (form.location_precision === 'approximate') {
      return approximateCoordinates(form.latitude, form.longitude, 400);
    }
    return { lat: Number(form.latitude), lng: Number(form.longitude) };
  })();

  return (
    <PortalLayout role="citizen">
      <div className="mx-auto max-w-4xl space-y-6">
        <PageHeader
          eyebrow="Anonymous Citizen Reporting • Zero Account Needed"
          title="Report a Civic Problem Privately"
          description="No name, email, or phone number required. CivicFlow's Privacy Shield helps prevent accidental personal data exposure."
        />

        {/* Step Bar */}
        <div className="grid grid-cols-3 gap-2.5">
          {STEPS.map((s) => {
            const active = step === s.id;
            const completed = step > s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => goToStep(s.id)}
                className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                  active
                    ? 'border-[#0F766E] bg-[#E8F5F1] text-[#0F766E]'
                    : completed
                      ? 'border-slate-200 bg-white text-[#142B3B]'
                      : 'border-slate-200 bg-slate-50 text-slate-400'
                }`}
              >
                {completed && <Check className="h-3.5 w-3.5 text-[#0F766E]" />}
                <span className="truncate">{s.label}</span>
              </button>
            );
          })}
        </div>

        {/* Live Privacy Shield PII Warning */}
        {anyPiiDetected && (
          <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950 animate-fade-in">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]" />
                <div>
                  <p className="font-bold">
                    Privacy Shield Warning: Possible Personal Info Detected
                  </p>
                  <p className="mt-1 text-amber-900">
                    Found{' '}
                    {allFindings.map((f) => `${f.label} (${f.samples.join(', ')})`).join(', ')}.
                    To stay anonymous, avoid putting your phone, email, or ID in the report.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleRedactAllPii}
                className="rounded-xl bg-[#142B3B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1b3a50]"
              >
                Redact Detected Info
              </button>
            </div>
          </div>
        )}

        {error && (
          <div className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* STEP 1 */}
          {step === 1 && (
            <SurfaceCard
              title="Step 1: What happened?"
              subtitle="Pick a category and describe the issue without including your personal details"
            >
              <div className="space-y-5">
                <div>
                  <label className="block text-xs font-semibold text-[#142B3B]">
                    Select a Category *
                  </label>
                  <div className="mt-2.5 grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {CATEGORY_OPTIONS.map((opt) => {
                      const Icon = opt.icon;
                      const selected = form.category === opt.name;
                      return (
                        <button
                          key={opt.name}
                          type="button"
                          onClick={() => setForm((p) => ({ ...p, category: opt.name }))}
                          className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition ${
                            selected
                              ? 'border-[#0F766E] bg-[#E8F5F1] text-[#0F766E] ring-2 ring-[#0F766E]/20'
                              : 'border-slate-200 bg-white text-[#142B3B] hover:border-slate-300 hover:bg-slate-50'
                          }`}
                        >
                          <div
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                              selected ? 'bg-[#0F766E] text-white' : 'bg-slate-100 text-[#142B3B]'
                            }`}
                          >
                            <Icon className="h-4 w-4" />
                          </div>
                          <span className="text-xs font-bold">{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  <select
                    value={form.category}
                    onChange={handleField('category')}
                    className="sr-only"
                    aria-label="Category"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="cmp-title" className="block text-xs font-semibold text-[#142B3B]">
                    Short Title *
                  </label>
                  <input
                    id="cmp-title"
                    type="text"
                    value={form.title}
                    onChange={handleField('title')}
                    placeholder="e.g. Deep pothole near Central Market bus stop"
                    className="input-field mt-1.5"
                    required
                  />
                </div>

                <div>
                  <label htmlFor="cmp-desc" className="block text-xs font-semibold text-[#142B3B]">
                    Description (Avoid personal names, phone numbers, or IDs) *
                  </label>
                  <textarea
                    id="cmp-desc"
                    rows={4}
                    value={form.description}
                    onChange={handleField('description')}
                    placeholder="Describe what happened, safety hazards, and public landmarks..."
                    className="input-field mt-1.5"
                    required
                  />
                </div>

                <div className="flex justify-end pt-2">
                  <button type="button" onClick={() => goToStep(2)} className="btn-teal px-6">
                    Next: Photo &amp; AI Triage
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </SurfaceCard>
          )}

          {/* STEP 2 */}
          {step === 2 && (
            <SurfaceCard
              title="Step 2: Optional Photo & Smart AI Check"
              subtitle="Photos are automatically scrubbed of EXIF GPS & camera metadata in your browser before upload."
            >
              <div className="space-y-6">
                <div>
                  <label className="block text-xs font-semibold text-[#142B3B]">
                    Upload Photo (Optional &bull; Drag &amp; drop JPG, PNG, or WebP)
                  </label>
                  {!photoPreview ? (
                    <label
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragActive(true);
                      }}
                      onDragLeave={() => setDragActive(false)}
                      onDrop={handleDrop}
                      className={`mt-2 flex cursor-pointer flex-col items-center justify-center gap-2.5 rounded-2xl border-2 border-dashed px-6 py-8 text-center transition ${
                        dragActive
                          ? 'border-[#0F766E] bg-[#E8F5F1]'
                          : 'border-slate-300 bg-[#F8FAFC] hover:border-[#0F766E] hover:bg-[#E8F5F1]/40'
                      }`}
                    >
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-[#0F766E] shadow-sm ring-1 ring-slate-200">
                        <ImagePlus className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-[#142B3B]">
                          Drag &amp; drop a photo here, or click to browse
                        </p>
                        <p className="mt-1 text-[11px] text-slate-500">
                          EXIF location &amp; camera tags are stripped automatically. Avoid capturing faces or house numbers.
                        </p>
                      </div>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handlePhotoChange}
                        className="hidden"
                      />
                    </label>
                  ) : (
                    <div className="mt-2 space-y-2.5">
                      <div className="relative inline-block">
                        <img
                          src={photoPreview}
                          alt="Stripped complaint preview"
                          className="h-44 w-auto rounded-2xl border border-slate-200 object-cover shadow-sm"
                        />
                        <button
                          type="button"
                          onClick={clearPhoto}
                          className="absolute -right-2 -top-2 rounded-full bg-[#142B3B] p-1.5 text-white shadow hover:bg-red-600"
                          aria-label="Remove photo"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      {exifStatus && (
                        <div className="inline-flex items-center gap-2 rounded-xl border border-[#0F766E]/25 bg-[#E8F5F1] px-3 py-1.5 text-xs font-semibold text-[#0F766E]">
                          <ShieldCheck className="h-4 w-4" />
                          {exifStatus.details}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* AI Triage Feedback */}
                <div className="rounded-2xl border border-[#0F766E]/25 bg-[#E8F5F1]/60 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-bold text-[#142B3B]">
                      <BrainCircuit className="h-4 w-4 text-[#0F766E]" />
                      AI Triage &amp; Department Recommendation
                    </div>
                    <button
                      type="button"
                      onClick={() => runSmartPreview()}
                      disabled={analyzingAi}
                      className="btn-secondary py-1.5 px-3 text-xs"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-[#0F766E]" />
                      {analyzingAi ? 'Checking...' : 'Refresh Check'}
                    </button>
                  </div>

                  {aiPreview ? (
                    <div className="mt-3 space-y-2.5 border-t border-[#0F766E]/15 pt-3 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-slate-600">Category:</span>
                        <button
                          type="button"
                          onClick={() =>
                            setForm((p) => ({ ...p, category: aiPreview.predicted_category }))
                          }
                          className="rounded-lg bg-[#0F766E] px-2.5 py-1 font-semibold text-white hover:bg-[#0d645d]"
                        >
                          {aiPreview.predicted_category}{' '}
                          {form.category !== aiPreview.predicted_category ? '(Apply)' : '✓'}
                        </button>
                        <span className="text-slate-600">Severity:</span>
                        <PriorityBadge priority={aiPreview.severity} />
                        <span className="rounded-md bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 ring-1 ring-slate-200">
                          {formatAnalysisMethod(aiPreview.analysis_method)}
                        </span>
                      </div>
                      <p className="font-semibold text-[#142B3B]">
                        Recommended Department: {aiPreview.recommended_department}
                      </p>
                      <p className="text-[11px] text-slate-600">
                        Structured personal identifiers are redacted before any AI processing.
                      </p>
                    </div>
                  ) : (
                    <p className="mt-2 text-xs text-slate-500">
                      Analyzing redacted complaint text...
                    </p>
                  )}
                </div>

                {dupSuggestions.length > 0 && (
                  <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs">
                    <div className="flex items-center gap-2 font-bold text-amber-950">
                      <CopyCheck className="h-4 w-4 text-amber-700" />
                      Similar unresolved report(s) found
                    </div>
                    <p className="mt-1 text-amber-800">
                      You can still submit anonymously—authorities will review and group related reports.
                    </p>
                    <div className="mt-2 space-y-1.5">
                      {dupSuggestions.slice(0, 2).map((d) => (
                        <div
                          key={d.complaint_id}
                          className="flex items-center justify-between rounded-xl bg-white p-2.5 ring-1 ring-amber-200"
                        >
                          <span className="font-medium text-[#142B3B]">{d.title}</span>
                          <span className="font-semibold text-amber-800">
                            {Math.round(d.similarity_score * 100)}% match
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap justify-between gap-3 pt-2">
                  <button type="button" onClick={() => setStep(1)} className="btn-secondary">
                    <ArrowLeft className="h-4 w-4" />
                    Back
                  </button>
                  <button type="button" onClick={() => goToStep(3)} className="btn-teal px-6">
                    Next: Location &amp; Privacy Review
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </SurfaceCard>
          )}

          {/* STEP 3: Location Privacy + Pre-Submission Privacy Review */}
          {step === 3 && (
            <div className="space-y-6">
              <SurfaceCard
                title="Step 3: Optional Location & Privacy Control"
                subtitle="GPS is optional. Choose approximate area (~400 m) to avoid pinpointing your home."
                action={
                  form.location_precision !== 'none' && (
                    <button
                      type="button"
                      onClick={handleDetectGps}
                      disabled={locating}
                      className="btn-teal py-2 text-xs"
                    >
                      <Crosshair className="h-4 w-4" />
                      {locating ? 'Detecting GPS...' : 'Detect GPS'}
                    </button>
                  )
                }
              >
                <div className="space-y-5">
                  <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5 text-xs text-slate-600">
                    <strong className="text-[#142B3B]">Location Privacy Notice:</strong> Location
                    helps city crews find the issue and spot neighborhood duplicates. When set to{' '}
                    <strong>Approximate Area</strong>, coordinates are rounded to a ~400 m block
                    before saving.
                  </div>

                  {/* Precision Selector */}
                  <div className="grid gap-3 sm:grid-cols-3">
                    {[
                      {
                        id: 'approximate',
                        title: 'Approximate Area (~400 m)',
                        desc: 'Recommended • Masks exact doorstep',
                      },
                      {
                        id: 'exact',
                        title: 'Exact Map / GPS Pin',
                        desc: 'Pinpoints exact street coordinate',
                      },
                      {
                        id: 'none',
                        title: 'No GPS (Text Only)',
                        desc: 'Share only ward or landmark text',
                      },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          setForm((p) => ({ ...p, location_precision: opt.id }))
                        }
                        className={`rounded-xl border p-3.5 text-left transition ${
                          form.location_precision === opt.id
                            ? 'border-[#0F766E] bg-[#E8F5F1] text-[#0F766E] ring-2 ring-[#0F766E]/20'
                            : 'border-slate-200 bg-white text-[#142B3B] hover:bg-slate-50'
                        }`}
                      >
                        <p className="text-xs font-bold">{opt.title}</p>
                        <p className="mt-0.5 text-[11px] opacity-80">{opt.desc}</p>
                      </button>
                    ))}
                  </div>

                  {form.location_precision !== 'none' && (
                    <ComplaintMap
                      selectable={true}
                      selectedLocation={previewMapPoint}
                      onSelectLocation={handleMapSelect}
                      heightClass="h-64"
                    />
                  )}

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="cmp-addr"
                        className="block text-xs font-semibold text-[#142B3B]"
                      >
                        Public Landmark / Street Area
                      </label>
                      <div className="relative mt-1.5">
                        <MapPin className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                        <input
                          id="cmp-addr"
                          type="text"
                          value={form.location_address}
                          onChange={handleField('location_address')}
                          placeholder="e.g. Near Central Market Bus Stand"
                          className="input-field pl-10"
                        />
                      </div>
                    </div>
                    <div>
                      <label
                        htmlFor="cmp-ward"
                        className="block text-xs font-semibold text-[#142B3B]"
                      >
                        Ward / Neighborhood
                      </label>
                      <input
                        id="cmp-ward"
                        type="text"
                        value={form.ward}
                        onChange={handleField('ward')}
                        placeholder="e.g. Ward 14"
                        className="input-field mt-1.5"
                      />
                    </div>
                  </div>
                </div>
              </SurfaceCard>

              {/* Pre-Submission Privacy Review */}
              <SurfaceCard
                title="Final Privacy Review Before Submitting"
                subtitle="Verify what leaves your device before clicking Submit"
              >
                <div className="space-y-3 text-xs">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="flex items-start gap-2.5 rounded-xl border border-[#0F766E]/20 bg-[#E8F5F1]/60 p-3.5">
                      <EyeOff className="mt-0.5 h-4 w-4 shrink-0 text-[#0F766E]" />
                      <div>
                        <p className="font-bold text-[#142B3B]">Account &amp; Identity</p>
                        <p className="text-slate-600">
                          No name, email, phone, IP, or browser fingerprint stored.
                        </p>
                      </div>
                    </div>
                    <div className="flex items-start gap-2.5 rounded-xl border border-[#0F766E]/20 bg-[#E8F5F1]/60 p-3.5">
                      <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#0F766E]" />
                      <div>
                        <p className="font-bold text-[#142B3B]">Photo &amp; Text Shield</p>
                        <p className="text-slate-600">
                          {photoFile
                            ? exifStatus?.stripped
                              ? 'EXIF GPS & camera tags stripped.'
                              : 'Photo attached.'
                            : 'No photo attached.'}{' '}
                          {anyPiiDetected
                            ? 'Warning: potential PII still in text!'
                            : 'No phone/email/ID detected.'}
                        </p>
                      </div>
                    </div>
                  </div>

                  {dupSuggestions.length > 0 && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-900">
                      Similar report detected ({dupSuggestions[0].tracking_id},{' '}
                      {formatDistance(dupSuggestions[0].distance_meters)}).
                    </div>
                  )}

                  <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 text-xs font-medium text-[#142B3B]">
                    <input
                      type="checkbox"
                      checked={saveLocalReceipt}
                      onChange={(e) => setSaveLocalReceipt(e.target.checked)}
                      className="rounded accent-[#0F766E]"
                    />
                    Save my Tracking Receipt in this browser only (uncheck if using a shared/public computer)
                  </label>
                </div>

                <div className="mt-6 flex flex-wrap justify-between gap-3 border-t border-slate-100 pt-4">
                  <button type="button" onClick={() => setStep(2)} className="btn-secondary">
                    <ArrowLeft className="h-4 w-4" />
                    Back
                  </button>
                  <button type="submit" disabled={submitting} className="btn-teal px-7">
                    {submitting ? 'Submitting Anonymously...' : 'Submit Anonymous Report'}
                  </button>
                </div>
              </SurfaceCard>
            </div>
          )}
        </form>
      </div>
    </PortalLayout>
  );
}
