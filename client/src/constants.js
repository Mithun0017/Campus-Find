export const CATEGORIES = [
  'Electronics',
  'ID Cards & Documents',
  'Keys',
  'Bags & Wallets',
  'Books & Stationery',
  'Clothing & Accessories',
  'Jewellery',
  'Sports Equipment',
  'Water Bottles & Flasks',
  'Other',
];

export const LOCATIONS = [
  'Central Library',
  'Cafeteria',
  'Lecture Hall Complex',
  'Computer Lab',
  'Science Block',
  'Sports Complex',
  'Hostel Block',
  'Parking Lot',
  'Admin Block',
  'Main Gate / Bus Stop',
  'Auditorium',
  'Other',
];

export const DEPARTMENTS = [
  'Computer Science',
  'Electronics',
  'Mechanical Engineering',
  'Civil Engineering',
  'Biotechnology',
  'Physics',
  'Chemistry',
  'Mathematics',
  'Management',
  'Design',
  'Student Affairs',
  'Other',
];

export const STATUS_LABELS = {
  open: 'Open',
  claimed: 'Claimed',
  resolved: 'Returned',
  closed: 'Removed',
};

export const STATUS_TONES = {
  open: 'ok',
  claimed: 'info',
  resolved: 'brand',
  closed: 'muted',
};

export const CLAIM_STATUS_TONES = {
  pending: 'warn',
  approved: 'ok',
  rejected: 'danger',
  cancelled: 'muted',
};

export const CATEGORY_ICONS = {
  Electronics: '💻',
  'ID Cards & Documents': '🪪',
  Keys: '🔑',
  'Bags & Wallets': '🎒',
  'Books & Stationery': '📚',
  'Clothing & Accessories': '🧥',
  Jewellery: '💍',
  'Sports Equipment': '🏸',
  'Water Bottles & Flasks': '🧴',
  Other: '📦',
};

export const categoryIcon = (category) => CATEGORY_ICONS[category] || '📦';

export function formatDate(value) {
  if (!value) return '—';
  const d = new Date(String(value).length <= 10 ? `${value}T00:00:00` : value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatDateTime(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export function timeAgo(value) {
  if (!value) return '';
  const then = new Date(value).getTime();
  if (Number.isNaN(then)) return '';
  const secs = Math.round((Date.now() - then) / 1000);
  if (secs < 60) return 'just now';
  const mins = Math.round(secs / 60);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.round(days / 30);
  if (months < 12) return `${months}mo ago`;
  return `${Math.round(months / 12)}y ago`;
}

export function initials(name) {
  return String(name || '?')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');
}
