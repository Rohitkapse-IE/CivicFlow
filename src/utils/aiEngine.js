import { CATEGORIES, PRIORITIES } from '../constants/civic.js';
import { redactPII } from './privacyShield.js';

const STOPWORDS = new Set([
  'the', 'is', 'at', 'which', 'on', 'a', 'an', 'and', 'or', 'in', 'to', 'of',
  'for', 'with', 'near', 'by', 'from', 'this', 'that', 'there', 'here', 'has',
  'have', 'been', 'was', 'are', 'very', 'please', 'issue', 'problem', 'complaint',
  'since', 'last', 'days', 'road', 'area', 'street', 'sector', 'block',
]);

export const CATEGORY_TO_DEPARTMENT = {
  'Road Damage': 'Roads & Public Works Department',
  'Garbage/Waste': 'Sanitation & Solid Waste Management',
  'Water Leakage': 'Water Supply & Pipeline Division',
  'Streetlight': 'Electrical & Street Lighting Cell',
  'Drainage': 'Stormwater & Drainage Engineering',
  'Other': 'General Civic Grievance Cell',
};

const CATEGORY_KEYWORDS = {
  'Road Damage': [
    { term: 'pothole', weight: 3 },
    { term: 'potholes', weight: 3 },
    { term: 'asphalt', weight: 2 },
    { term: 'pavement', weight: 2 },
    { term: 'footpath', weight: 2 },
    { term: 'speed breaker', weight: 3 },
    { term: 'sinkhole', weight: 4 },
    { term: 'road collapse', weight: 4 },
    { term: 'cracked', weight: 2 },
    { term: 'uneven road', weight: 3 },
    { term: 'road damage', weight: 3 },
    { term: 'broken road', weight: 3 },
  ],
  'Garbage/Waste': [
    { term: 'garbage', weight: 3 },
    { term: 'waste', weight: 3 },
    { term: 'trash', weight: 3 },
    { term: 'dump', weight: 2 },
    { term: 'dumping', weight: 3 },
    { term: 'litter', weight: 2 },
    { term: 'dustbin', weight: 3 },
    { term: 'rubbish', weight: 3 },
    { term: 'stink', weight: 2 },
    { term: 'foul smell', weight: 3 },
    { term: 'uncollected', weight: 3 },
    { term: 'debris', weight: 2 },
  ],
  'Water Leakage': [
    { term: 'water leak', weight: 4 },
    { term: 'water leakage', weight: 4 },
    { term: 'leaking pipe', weight: 4 },
    { term: 'burst pipe', weight: 4 },
    { term: 'pipeline', weight: 3 },
    { term: 'water main', weight: 3 },
    { term: 'drinking water', weight: 3 },
    { term: 'water supply', weight: 2 },
    { term: 'valve leak', weight: 3 },
    { term: 'pipe', weight: 2 },
    { term: 'leakage', weight: 3 },
  ],
  'Streetlight': [
    { term: 'streetlight', weight: 4 },
    { term: 'street light', weight: 4 },
    { term: 'street lamp', weight: 4 },
    { term: 'lamp post', weight: 3 },
    { term: 'electric pole', weight: 3 },
    { term: 'flickering', weight: 2 },
    { term: 'bulb', weight: 2 },
    { term: 'dark street', weight: 3 },
    { term: 'no light', weight: 3 },
    { term: 'sparking wire', weight: 4 },
    { term: 'live wire', weight: 4 },
    { term: 'short circuit', weight: 3 },
  ],
  'Drainage': [
    { term: 'drain', weight: 3 },
    { term: 'drainage', weight: 4 },
    { term: 'sewer', weight: 3 },
    { term: 'manhole', weight: 4 },
    { term: 'clogged', weight: 3 },
    { term: 'waterlogging', weight: 4 },
    { term: 'stagnant water', weight: 3 },
    { term: 'stormwater', weight: 3 },
    { term: 'gutter', weight: 3 },
    { term: 'overflowing drain', weight: 4 },
  ],
};

const CRITICAL_TERMS = [
  'live wire',
  'electrocution',
  'sparking',
  'electric shock',
  'road collapse',
  'collapsed',
  'sinkhole',
  'open manhole',
  'uncovered manhole',
  'major flood',
  'gas leak',
  'fire hazard',
  'emergency',
  'life threatening',
  'near school',
  'outside hospital',
  'burst main',
  'severe accident',
];

const HIGH_TERMS = [
  'large pothole',
  'deep pothole',
  'heavy leak',
  'continuous leak',
  'waterlogging',
  'overflowing',
  'blocked road',
  'major leak',
  'broken pole',
  'no water',
  'urgent',
  'serious',
  'dangerous',
  'traffic jam',
  'knee deep',
];

const MEDIUM_TERMS = [
  'broken',
  'flickering',
  'dark',
  'clogged',
  'garbage pile',
  'smell',
  'damaged',
  'cracked',
  'leaking',
  'blocked',
  'moderate',
  'overflow',
];

/**
 * Strips structured PII before passing text to any AI classification pipeline.
 */
export function scrubTextForAI(text = '') {
  return redactPII(text);
}

/**
 * Deterministic rule-based category, severity & department recommendation analyzer.
 * Scrubs structured PII first and never invents confidence scores.
 */
export function analyzeComplaintRuleBased({ title = '', description = '', category = '' } = {}) {
  const safeTitle = scrubTextForAI(title);
  const safeDescription = scrubTextForAI(description);
  const combined = `${safeTitle} ${safeDescription}`.toLowerCase();

  let bestCategory = CATEGORIES.includes(category) ? category : 'Other';
  let bestScore = 0;
  const matchedSignals = [];

  for (const [cat, rules] of Object.entries(CATEGORY_KEYWORDS)) {
    let score = 0;
    for (const rule of rules) {
      if (combined.includes(rule.term)) {
        score += rule.weight;
        matchedSignals.push(rule.term);
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestCategory = cat;
    }
  }

  let severity = 'LOW';
  let severityReason = 'No acute safety hazard keywords detected; classified as routine maintenance.';

  const critMatch = CRITICAL_TERMS.find((t) => combined.includes(t));
  const highMatch = HIGH_TERMS.find((t) => combined.includes(t));
  const medMatch = MEDIUM_TERMS.find((t) => combined.includes(t));

  if (critMatch) {
    severity = 'CRITICAL';
    severityReason = `Immediate safety indicator detected ("${critMatch}").`;
  } else if (highMatch) {
    severity = 'HIGH';
    severityReason = `High-impact disruption indicator detected ("${highMatch}").`;
  } else if (medMatch || bestCategory === 'Streetlight' || bestCategory === 'Drainage') {
    severity = 'MEDIUM';
    severityReason = medMatch
      ? `Moderate civic impact keyword detected ("${medMatch}").`
      : `Category baseline (${bestCategory}) warrants medium priority review.`;
  }

  if (!PRIORITIES.includes(severity)) {
    severity = 'MEDIUM';
  }

  const recommendedDepartment =
    CATEGORY_TO_DEPARTMENT[bestCategory] || CATEGORY_TO_DEPARTMENT.Other;

  return {
    predicted_category: bestCategory,
    severity,
    recommended_department: recommendedDepartment,
    confidence: null,
    analysis_method: 'rule_based_fallback',
    summary: `Rule-based analysis suggested ${bestCategory} (${severity}) → ${recommendedDepartment}. ${severityReason}`,
    matched_signals: [...new Set(matchedSignals)].slice(0, 5),
    analyzed_at: new Date().toISOString(),
  };
}

export function tokenizeText(text = '') {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 2 && !STOPWORDS.has(t));
}

function getBigrams(tokens) {
  const bigrams = [];
  for (let i = 0; i < tokens.length - 1; i++) {
    bigrams.push(`${tokens[i]}_${tokens[i + 1]}`);
  }
  return bigrams;
}

export function computeTextSimilarity(textA = '', textB = '') {
  const tokensA = tokenizeText(textA);
  const tokensB = tokenizeText(textB);
  if (tokensA.length === 0 || tokensB.length === 0) return 0;

  const featuresA = [...tokensA, ...getBigrams(tokensA)];
  const featuresB = [...tokensB, ...getBigrams(tokensB)];

  const freqA = new Map();
  const freqB = new Map();
  for (const f of featuresA) freqA.set(f, (freqA.get(f) || 0) + 1);
  for (const f of featuresB) freqB.set(f, (freqB.get(f) || 0) + 1);

  const vocab = new Set([...freqA.keys(), ...freqB.keys()]);
  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (const term of vocab) {
    const a = freqA.get(term) || 0;
    const b = freqB.get(term) || 0;
    dot += a * b;
    normA += a * a;
    normB += b * b;
  }

  if (!normA || !normB) return 0;
  return Number((dot / (Math.sqrt(normA) * Math.sqrt(normB))).toFixed(3));
}

export function haversineDistanceMeters(lat1, lon1, lat2, lon2) {
  if (
    lat1 == null ||
    lon1 == null ||
    lat2 == null ||
    lon2 == null ||
    Number.isNaN(Number(lat1)) ||
    Number.isNaN(Number(lon1)) ||
    Number.isNaN(Number(lat2)) ||
    Number.isNaN(Number(lon2))
  ) {
    return null;
  }
  const R = 6371000;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(Number(lat2) - Number(lat1));
  const dLon = toRad(Number(lon2) - Number(lon1));
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(Number(lat1))) *
      Math.cos(toRad(Number(lat2))) *
      Math.sin(dLon / 2) ** 2;
  return Math.round(2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export function findPotentialDuplicatesLocal(targetComplaint, existingComplaints, config = {}) {
  const threshold = Number(config.similarity_threshold ?? 0.45);
  const maxRadius = Number(config.radius_meters ?? 500);
  const requireCategoryMatch = config.require_category_match ?? true;

  const targetText = `${targetComplaint.title || ''} ${targetComplaint.description || ''}`;
  const matches = [];

  for (const candidate of existingComplaints) {
    if (candidate.id === targetComplaint.id) continue;
    if (candidate.status === 'Resolved' || candidate.status === 'Rejected') continue;
    if (requireCategoryMatch && candidate.category !== targetComplaint.category) continue;

    const candText = `${candidate.title || ''} ${candidate.description || ''}`;
    const textSim = computeTextSimilarity(targetText, candText);

    if (textSim < 0.22) continue;

    const distanceMeters = haversineDistanceMeters(
      targetComplaint.latitude,
      targetComplaint.longitude,
      candidate.latitude,
      candidate.longitude
    );

    let geoBoost = 0;
    if (distanceMeters !== null) {
      if (distanceMeters > maxRadius && textSim < 0.72) {
        continue;
      }
      if (distanceMeters <= maxRadius) {
        geoBoost = Math.max(0, (1 - distanceMeters / maxRadius) * 0.2);
      }
    }

    const combinedScore = Math.min(1, Number((textSim * 0.82 + geoBoost).toFixed(3)));
    if (combinedScore >= threshold) {
      matches.push({
        complaint_id: candidate.id,
        tracking_id: candidate.tracking_id,
        title: candidate.title,
        category: candidate.category,
        status: candidate.status,
        priority: candidate.priority,
        location_address: candidate.location_address,
        similarity_score: combinedScore,
        text_similarity: textSim,
        distance_meters: distanceMeters,
        match_method: 'tfidf_geo_hybrid',
      });
    }
  }

  return matches.sort((a, b) => b.similarity_score - a.similarity_score);
}
