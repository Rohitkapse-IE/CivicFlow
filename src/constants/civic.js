export const CATEGORIES = [
  'Road Damage',
  'Garbage/Waste',
  'Water Leakage',
  'Streetlight',
  'Drainage',
  'Other',
];

export const STATUSES = [
  'Submitted',
  'Under Review',
  'In Progress',
  'Resolved',
  'Rejected',
];

export const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];

export const CATEGORY_META = {
  'Road Damage': {
    short: 'Roads',
    description: 'Potholes, broken roads, cracked asphalt, and unsafe footpaths.',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    color: '#D97706',
  },
  'Garbage/Waste': {
    short: 'Garbage',
    description: 'Overflowing bins, uncollected trash, and street dumping.',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    color: '#059669',
  },
  'Water Leakage': {
    short: 'Water',
    description: 'Leaking pipes, burst mains, and wasted drinking water.',
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
    color: '#0284C7',
  },
  'Streetlight': {
    short: 'Streetlights',
    description: 'Dark streets, broken lamps, flickering poles, and exposed wires.',
    badgeClass: 'bg-slate-100 text-[#142B3B] border-slate-300',
    color: '#142B3B',
  },
  'Drainage': {
    short: 'Drainage',
    description: 'Blocked drains, overflowing sewers, and open manholes.',
    badgeClass: 'bg-[#E8F5F1] text-[#0F766E] border-[#0F766E]/25',
    color: '#0F766E',
  },
  'Other': {
    short: 'Other',
    description: 'Fallen trees, damaged parks, or other neighborhood hazards.',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    color: '#64748B',
  },
};

export const PRIORITY_META = {
  LOW: {
    label: 'LOW',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    dotClass: 'bg-slate-500',
    markerColor: '#64748B',
    description: 'Minor non-urgent issue',
  },
  MEDIUM: {
    label: 'MEDIUM',
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
    dotClass: 'bg-sky-600',
    markerColor: '#0284C7',
    description: 'Moderate local disruption',
  },
  HIGH: {
    label: 'HIGH',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-300',
    dotClass: 'bg-[#F59E0B]',
    markerColor: '#F59E0B',
    description: 'Major inconvenience or escalation risk',
  },
  CRITICAL: {
    label: 'CRITICAL',
    badgeClass: 'bg-red-50 text-red-700 border-red-200',
    dotClass: 'bg-red-600',
    markerColor: '#DC2626',
    description: 'Immediate public safety hazard',
  },
};

export const STATUS_META = {
  Submitted: {
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    color: '#64748B',
  },
  'Under Review': {
    badgeClass: 'bg-slate-100 text-[#142B3B] border-slate-300',
    color: '#142B3B',
  },
  'In Progress': {
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    color: '#F59E0B',
  },
  Resolved: {
    badgeClass: 'bg-[#E8F5F1] text-[#0F766E] border-[#0F766E]/25',
    color: '#0F766E',
  },
  Rejected: {
    badgeClass: 'bg-red-50 text-red-700 border-red-200',
    color: '#DC2626',
  },
};

export const DEFAULT_MAP_CENTER = {
  lat: Number(import.meta.env.VITE_DEFAULT_MAP_LAT) || 28.6139,
  lng: Number(import.meta.env.VITE_DEFAULT_MAP_LNG) || 77.209,
};
