export function formatDate(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDistance(meters) {
  if (meters == null) return 'Distance unknown';
  if (meters < 1000) return `${meters} m apart`;
  return `${(meters / 1000).toFixed(2)} km apart`;
}

/**
 * Generates an unpredictable, non-sequential random tracking ID (CF-YYYY-XXXXXXXX).
 */
export function generateTrackingId(existingSet = new Set()) {
  const year = new Date().getUTCFullYear();
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(8);

  for (let attempt = 0; attempt < 25; attempt++) {
    if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
      globalThis.crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < 8; i++) bytes[i] = Math.floor(Math.random() * 256);
    }
    let suffix = '';
    for (let i = 0; i < 8; i++) {
      suffix += chars[bytes[i] % chars.length];
    }
    const candidate = `CF-${year}-${suffix}`;
    if (!existingSet.has(candidate)) {
      return candidate;
    }
  }
  return `CF-${year}-${Date.now().toString(36).toUpperCase().slice(-8)}`;
}

export function formatAnalysisMethod(method) {
  switch (method) {
    case 'gemini_api':
      return 'Gemini AI (PII-Scrubbed)';
    case 'openai_api':
      return 'OpenAI API (PII-Scrubbed)';
    case 'rule_based_fallback':
    default:
      return 'Rule-Based Engine (On-Device / Local)';
  }
}
