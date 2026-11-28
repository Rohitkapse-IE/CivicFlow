import { useEffect, useState } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import {
  Building2,
  CheckCircle2,
  Clock,
  KeyRound,
  Lock,
  MapPin,
  Search,
  ShieldCheck,
  Star,
} from 'lucide-react';
import { PublicLayout } from '../components/Layout.jsx';
import { CategoryBadge, PriorityBadge, StatusBadge } from '../components/Badges.jsx';
import { ComplaintTimeline } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { DEMO_SAMPLE_RECEIPTS } from '../services/demoSeed.js';
import {
  getSavedDeviceReceipts,
  submitAnonymousFeedback,
  trackComplaintSecure,
} from '../services/dataService.js';
import { formatDateTime } from '../utils/formatters.js';

export default function TrackComplaintPage() {
  const { trackingId: paramTrackingId } = useParams();
  const location = useLocation();
  const { isDemoMode } = useAuth();

  const [trackingId, setTrackingId] = useState(
    location.state?.prefillId || paramTrackingId || ''
  );
  const [accessCode, setAccessCode] = useState(location.state?.prefillCode || '');
  const [result, setResult] = useState(null);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Anonymous feedback state
  const [rating, setRating] = useState(5);
  const [comments, setComments] = useState('');
  const [savingFeedback, setSavingFeedback] = useState(false);
  const [feedbackError, setFeedbackError] = useState('');

  const deviceReceipts = getSavedDeviceReceipts();

  const runSearch = async (idToTrack, codeToUse) => {
    const cleanId = (idToTrack || '').trim();
    const cleanCode = (codeToUse || '').trim();
    if (!cleanId || !cleanCode) {
      setError('Please enter both your Tracking ID and Secret Access Code.');
      return;
    }
    setLoading(true);
    setError('');
    setSearched(true);
    try {
      const data = await trackComplaintSecure(cleanId, cleanCode);
      setResult(data);
    } catch (err) {
      setError(err?.message || 'Unable to verify Tracking ID and Access Code.');
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (location.state?.prefillId && location.state?.prefillCode) {
      runSearch(location.state.prefillId, location.state.prefillCode);
    }
  }, [location.state]);

  const handleSubmit = (e) => {
    e.preventDefault();
    runSearch(trackingId, accessCode);
  };

  const handleFeedbackSubmit = async (e) => {
    e.preventDefault();
    setFeedbackError('');
    setSavingFeedback(true);
    try {
      const fb = await submitAnonymousFeedback({
        trackingId,
        accessCode,
        rating,
        comments,
      });
      setResult((prev) => ({ ...prev, has_feedback: true, feedback: fb }));
    } catch (err) {
      setFeedbackError(err?.message || 'Unable to submit anonymous feedback.');
    } finally {
      setSavingFeedback(false);
    }
  };

  return (
    <PublicLayout>
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <div className="text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#0F766E]/20 bg-[#E8F5F1] px-3.5 py-1 text-xs font-semibold text-[#0F766E]">
            <ShieldCheck className="h-4 w-4" />
            Dual-Key Anonymous Ticket Tracker
          </div>
          <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-[#142B3B]">
            Track Complaint Status
          </h1>
          <p className="mx-auto mt-2 max-w-xl text-sm text-slate-600">
            To prevent unauthorized ticket enumeration, enter both your{' '}
            <code className="rounded bg-slate-200/70 px-1.5 py-0.5 font-mono text-xs">Tracking ID</code>{' '}
            and your <code className="rounded bg-slate-200/70 px-1.5 py-0.5 font-mono text-xs">Secret Access Code</code>.
          </p>
        </div>

        <div className="saas-card mt-8 p-5 sm:p-6">
          <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-12">
            <div className="relative sm:col-span-5">
              <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={trackingId}
                onChange={(e) => setTrackingId(e.target.value.toUpperCase())}
                placeholder="Tracking ID (e.g. CF-2026-RD4821A9)"
                className="input-field pl-10 font-mono uppercase"
              />
            </div>
            <div className="relative sm:col-span-5">
              <KeyRound className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={accessCode}
                onChange={(e) => setAccessCode(e.target.value.toUpperCase())}
                placeholder="Secret Access Code (XXXX-XXXX-XXXX-XXXX)"
                className="input-field pl-10 font-mono uppercase"
              />
            </div>
            <button type="submit" disabled={loading} className="btn-teal sm:col-span-2">
              {loading ? 'Checking...' : 'Track Status'}
            </button>
          </form>

          {deviceReceipts.length > 0 && (
            <div className="mt-4 border-t border-slate-100 pt-3">
              <p className="text-[11px] font-semibold text-slate-500">
                Saved Receipts on This Device:
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {deviceReceipts.slice(0, 4).map((r) => (
                  <button
                    key={r.tracking_id}
                    type="button"
                    onClick={() => {
                      setTrackingId(r.tracking_id);
                      setAccessCode(r.access_code);
                      runSearch(r.tracking_id, r.access_code);
                    }}
                    className="rounded-lg border border-[#0F766E]/25 bg-[#E8F5F1] px-2.5 py-1 font-mono text-[11px] font-semibold text-[#0F766E] hover:bg-[#0F766E] hover:text-white"
                  >
                    {r.tracking_id}
                  </button>
                ))}
              </div>
            </div>
          )}

          {isDemoMode && (
            <div className="mt-4 border-t border-slate-100 pt-3">
              <p className="text-[11px] font-semibold text-slate-500">
                Sample Demo Receipts (One-Click Fill &amp; Verify):
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {DEMO_SAMPLE_RECEIPTS.map((sample) => (
                  <button
                    key={sample.tracking_id}
                    type="button"
                    onClick={() => {
                      setTrackingId(sample.tracking_id);
                      setAccessCode(sample.access_code);
                      runSearch(sample.tracking_id, sample.access_code);
                    }}
                    className="rounded-lg border border-slate-200 bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-medium text-[#142B3B] transition hover:border-[#0F766E] hover:bg-[#E8F5F1]"
                  >
                    <span className="font-mono font-bold">{sample.tracking_id}</span> &bull;{' '}
                    {sample.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {error && (
          <div className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {searched && !loading && !error && !result && (
          <div className="saas-card mt-8 p-10 text-center">
            <p className="font-display text-base font-bold text-[#142B3B]">
              Invalid Tracking ID or Secret Access Code
            </p>
            <p className="mt-1 text-sm text-slate-500">
              For security, both your Tracking ID and Secret Access Code must match.
            </p>
          </div>
        )}

        {result && (
          <div className="saas-card mt-8 space-y-6 p-6 sm:p-8 animate-fade-in">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-lg bg-[#142B3B] px-2.5 py-1 font-mono text-xs font-bold text-[#E8F5F1]">
                    {result.tracking_id}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0F766E]">
                    <Lock className="h-3 w-3" />
                    Verified Anonymous Ticket
                  </span>
                </div>
                <h2 className="mt-3 font-display text-xl font-bold text-[#142B3B]">
                  {result.title}
                </h2>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <CategoryBadge category={result.category} />
                  <StatusBadge status={result.status} />
                  <PriorityBadge priority={result.priority} />
                </div>
              </div>
              <div className="rounded-xl bg-[#F8FAFC] px-3.5 py-2 text-right text-xs">
                <p className="text-slate-500">Submitted on</p>
                <p className="mt-0.5 font-semibold text-[#142B3B]">
                  {formatDateTime(result.created_at)}
                </p>
              </div>
            </div>

            <ComplaintTimeline
              status={result.status}
              hasAiAnalysis={true}
              hasDepartment={Boolean(result.department_name || result.ai_recommended_department)}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 text-xs">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#0F766E]" />
                <div>
                  <p className="font-semibold text-[#142B3B]">
                    Location ({result.location_precision || 'none'})
                  </p>
                  <p className="mt-1 text-slate-600">
                    {result.location_address || 'Area recorded'}{' '}
                    {result.ward ? `(${result.ward})` : ''}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 text-xs">
                <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-[#142B3B]" />
                <div>
                  <p className="font-semibold text-[#142B3B]">Department Handling</p>
                  <p className="mt-1 text-slate-600">
                    {result.department_name ||
                      (result.ai_recommended_department
                        ? `AI Suggested: ${result.ai_recommended_department}`
                        : 'Awaiting assignment')}
                  </p>
                </div>
              </div>
            </div>

            {result.resolution_notes && (
              <div className="rounded-xl border border-[#0F766E]/25 bg-[#E8F5F1] p-4">
                <div className="flex items-center gap-2 text-xs font-bold text-[#0F766E]">
                  <CheckCircle2 className="h-4 w-4" />
                  Resolution Summary
                </div>
                <p className="mt-1.5 text-sm text-[#142B3B]">{result.resolution_notes}</p>
              </div>
            )}

            <div>
              <h3 className="font-display text-sm font-bold text-[#142B3B]">Status History</h3>
              <ol className="mt-4 space-y-4 border-l-2 border-[#0F766E]/30 pl-5">
                {(result.status_history || []).map((entry) => (
                  <li key={entry.id} className="relative">
                    <span className="absolute -left-[27px] top-1 flex h-3.5 w-3.5 items-center justify-center rounded-full border-2 border-white bg-[#0F766E]" />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#142B3B]">{entry.new_status}</span>
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                        <Clock className="h-3 w-3" />
                        {formatDateTime(entry.created_at)}
                      </span>
                    </div>
                    {entry.notes && <p className="mt-1 text-xs text-slate-600">{entry.notes}</p>}
                  </li>
                ))}
              </ol>
            </div>

            {/* Anonymous Post-Resolution Feedback */}
            {result.status === 'Resolved' && (
              <div className="border-t border-slate-100 pt-6">
                <h3 className="font-display text-sm font-bold text-[#142B3B]">
                  Anonymous Resolution Feedback
                </h3>
                {result.has_feedback ? (
                  <div className="mt-3 rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 text-xs">
                    <p className="font-semibold text-[#0F766E]">
                      Thank you! Feedback has been recorded anonymously for this ticket.
                    </p>
                    {result.feedback?.rating && (
                      <p className="mt-1 text-slate-600">
                        Rating: {result.feedback.rating} / 5{' '}
                        {result.feedback.comments ? `— "${result.feedback.comments}"` : ''}
                      </p>
                    )}
                  </div>
                ) : (
                  <form onSubmit={handleFeedbackSubmit} className="mt-3 space-y-3">
                    {feedbackError && (
                      <p className="rounded-xl bg-red-50 p-3 text-xs text-red-700">
                        {feedbackError}
                      </p>
                    )}
                    <div className="flex items-center gap-1.5">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setRating(n)}
                          className="rounded-lg p-1 hover:bg-slate-100"
                          aria-label={`Rate ${n} stars`}
                        >
                          <Star
                            className={`h-6 w-6 ${
                              n <= rating ? 'fill-[#F59E0B] text-[#F59E0B]' : 'text-slate-300'
                            }`}
                          />
                        </button>
                      ))}
                      <span className="ml-2 text-xs font-semibold text-slate-600">
                        {rating} / 5
                      </span>
                    </div>
                    <textarea
                      rows={2}
                      value={comments}
                      onChange={(e) => setComments(e.target.value)}
                      placeholder="Optional feedback on repair quality (avoid personal details)..."
                      className="input-field"
                    />
                    <button type="submit" disabled={savingFeedback} className="btn-teal py-2 text-xs">
                      {savingFeedback ? 'Submitting...' : 'Submit Anonymous Feedback'}
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </PublicLayout>
  );
}
