// Privacy Shield Utilities
// - Detects personal identifiers (phone, email, Aadhaar/PAN-like numbers, URLs, self-ID)
// - Redacts detected PII explicitly when requested by the user (never silently)
// - Strips EXIF/GPS/device metadata from uploaded images using offscreen canvas re-encoding
// - Approximates GPS coordinates to protect exact home/doorstep identity
// - Generates high-entropy secret access codes and SHA-256 hashes

const PII_RULES = [
  {
    type: 'email',
    label: 'Email address',
    regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
    replacement: '[REDACTED EMAIL]',
  },
  {
    type: 'phone',
    label: 'Phone number',
    regex: /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3,5}\)?[\s.-]?)?\d{3,5}[\s.-]?\d{4,5}\b/g,
    replacement: '[REDACTED PHONE]',
    validate: (match) => {
      const digits = match.replace(/\D/g, '');
      return digits.length >= 10 && digits.length <= 13;
    },
  },
  {
    type: 'aadhaar',
    label: '12-digit ID / Aadhaar-like number',
    regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
    replacement: '[REDACTED ID]',
  },
  {
    type: 'pan',
    label: 'Tax / PAN-like ID',
    regex: /\b[A-Z]{5}\d{4}[A-Z]\b/g,
    replacement: '[REDACTED ID]',
  },
  {
    type: 'url',
    label: 'Web link / profile URL',
    regex: /https?:\/\/[^\s]+/gi,
    replacement: '[REDACTED URL]',
  },
  {
    type: 'self_id',
    label: 'Possible name disclosure',
    regex: /\b(?:my name is|i am|this is|call me)\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?/gi,
    replacement: '[REDACTED NAME]',
  },
];

/**
 * Scans text for common PII patterns and returns structured findings.
 */
export function detectPII(text = '') {
  if (!text || typeof text !== 'string') {
    return { hasPII: false, findings: [] };
  }

  const findings = [];
  for (const rule of PII_RULES) {
    const matches = text.match(rule.regex) || [];
    const validMatches = rule.validate ? matches.filter(rule.validate) : matches;
    if (validMatches.length > 0) {
      findings.push({
        type: rule.type,
        label: rule.label,
        count: validMatches.length,
        samples: validMatches.slice(0, 2).map(maskPreview),
      });
    }
  }

  return {
    hasPII: findings.length > 0,
    findings,
  };
}

function maskPreview(val) {
  const s = String(val).trim();
  if (s.length <= 4) return '****';
  return `${s.slice(0, 2)}***${s.slice(-2)}`;
}

/**
 * Replaces detected PII with explicit redaction placeholders.
 * Should only be applied on explicit user action or right before third-party AI calls.
 */
export function redactPII(text = '') {
  if (!text || typeof text !== 'string') return '';
  let result = text;
  for (const rule of PII_RULES) {
    result = result.replace(rule.regex, (match) => {
      if (rule.validate && !rule.validate(match)) return match;
      return rule.replacement;
    });
  }
  return result;
}

/**
 * Approximates coordinates to an ~radiusMeters grid cell to protect exact street/house address.
 * Default ~400m grid (~0.0036 degrees).
 */
export function approximateCoordinates(lat, lng, gridMeters = 400) {
  if (lat == null || lng == null || Number.isNaN(Number(lat)) || Number.isNaN(Number(lng))) {
    return null;
  }
  const latNum = Number(lat);
  const lngNum = Number(lng);
  const degStepLat = gridMeters / 111320;
  const cosLat = Math.max(0.2, Math.cos((latNum * Math.PI) / 180));
  const degStepLng = gridMeters / (111320 * cosLat);

  const approxLat = Math.round(latNum / degStepLat) * degStepLat;
  const approxLng = Math.round(lngNum / degStepLng) * degStepLng;

  return {
    lat: Number(approxLat.toFixed(4)),
    lng: Number(approxLng.toFixed(4)),
  };
}

/**
 * Re-encodes an image File via HTML5 Canvas to strip EXIF metadata (GPS, camera model, timestamps).
 * Returns { file, stripped, details }.
 */
export async function stripImageMetadata(file) {
  if (!file) return { file: null, stripped: false, details: 'No image provided' };

  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return {
      file,
      stripped: false,
      details: 'Canvas metadata stripper unavailable in non-browser environment.',
    };
  }

  try {
    const objectUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Image decode failed'));
        el.src = objectUrl;
      });

      const maxDim = 1600;
      let width = img.naturalWidth || img.width;
      let height = img.naturalHeight || img.height;
      if (width > maxDim || height > maxDim) {
        const scale = maxDim / Math.max(width, height);
        width = Math.round(width * scale);
        height = Math.round(height * scale);
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        return { file, stripped: false, details: '2D canvas context unavailable.' };
      }

      ctx.drawImage(img, 0, 0, width, height);

      const outputMime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
      const blob = await new Promise((resolve) =>
        canvas.toBlob(resolve, outputMime, 0.88)
      );

      if (!blob) {
        return { file, stripped: false, details: 'Canvas export returned empty blob.' };
      }

      const cleanExt = outputMime === 'image/png' ? 'png' : 'jpg';
      const cleanFile = new File([blob], `civic-upload-${Date.now()}.${cleanExt}`, {
        type: outputMime,
        lastModified: Date.now(),
      });

      return {
        file: cleanFile,
        stripped: true,
        details: 'EXIF GPS, camera model, and original capture timestamps removed.',
      };
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  } catch {
    return {
      file,
      stripped: false,
      details: 'Could not re-encode image; original file retained.',
    };
  }
}

/**
 * Generates a high-entropy, non-identifying Secret Access Code (16 chars grouped as XXXX-XXXX-XXXX-XXXX).
 */
export function generateAccessCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(16);
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let raw = '';
  for (let i = 0; i < 16; i++) {
    raw += alphabet[bytes[i] % alphabet.length];
  }
  return `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}-${raw.slice(12, 16)}`;
}

/**
 * Computes SHA-256 hex digest of an access code (normalized uppercase trimmed).
 */
export async function hashAccessCode(code) {
  const normalized = String(code || '').trim().toUpperCase();
  const encoder = new TextEncoder();
  const data = encoder.encode(normalized);

  if (typeof globalThis !== 'undefined' && globalThis.crypto?.subtle) {
    const hashBuffer = await globalThis.crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }

  // Fallback non-cryptographic hex only for environments lacking WebCrypto subtle
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < data.length; i++) {
    h1 = Math.imul(h1 ^ data[i], 2654435761);
    h2 = Math.imul(h2 ^ data[i], 1597334677);
  }
  return (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0');
}
