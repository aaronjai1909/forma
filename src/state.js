export const KEY = 'forma_finance_v1';
export const SCHEMA_VERSION = 4;
export const TYPES = ['Spending', 'Sinking Fund', 'Long-Term Investing'];
export const CURRENCY = ['₱', '$', '€', '£', '¥', 'S$', 'A$'];

export function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function monthNow() {
  return today().slice(0, 7);
}

export function id() {
  return 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

export function clamp(n, min, max) {
  return Math.min(max, Math.max(min, Number.isFinite(Number(n)) ? Number(n) : min));
}

export function validMonth(v) {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(String(v || ''));
}

export function validDate(v) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(v || ''))) return false;
  const d = new Date(v + 'T00:00:00');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

export function validTimestamp(v) {
  return typeof v === 'string' && !Number.isNaN(Date.parse(v));
}

export function safeText(v, max = 120) {
  return String(v ?? '').slice(0, max);
}

export function createEmptyState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    history: [],
    lastSaved: null,
    lastExported: null,
    currency: '₱',
    theme: 'auto',
    mode: 'actual',
    allocationMode: 'blank',
    selectedMonth: monthNow(),
    baseIncome: 0,
    sideIncome: 0,
    bonus: 0,
    rollover: true,
    profile: { name: '', label: 'Your money, your direction.', initials: 'F' },
    buckets: [],
    transactions: [],
    scenario: 'moderate',
    growth: { conservative: 0, moderate: 0, optimistic: 0 },
    projectionYears: 10,
    projectionSalaryGrowth: 0,
    projectionScope: 'all'
  };
}

export function createDemoState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    history: [],
    lastSaved: null,
    lastExported: null,
    currency: '₱',
    theme: 'auto',
    mode: 'actual',
    allocationMode: 'custom',
    selectedMonth: monthNow(),
    baseIncome: 45000,
    sideIncome: 3000,
    bonus: 2000,
    rollover: true,
    profile: { name: '', label: 'Your money, your direction.', initials: 'F' },
    buckets: [
      { id: 'b1', name: 'Daily Spending', type: 'Spending', percent: 40, target: 0, targetDate: '', opening: 0, completed: false, archived: false },
      { id: 'b2', name: 'Emergency Fund', type: 'Sinking Fund', percent: 20, target: 100000, targetDate: '2027-12-31', opening: 15000, completed: false, archived: false },
      { id: 'b3', name: 'Travel Fund', type: 'Sinking Fund', percent: 10, target: 50000, targetDate: '2027-08-01', opening: 5000, completed: false, archived: false },
      { id: 'b4', name: 'Investments', type: 'Long-Term Investing', percent: 20, target: 0, targetDate: '', opening: 12000, completed: false, archived: false },
      { id: 'b5', name: 'Wedding Fund', type: 'Sinking Fund', percent: 10, target: 150000, targetDate: '2033-12-01', opening: 0, completed: false, archived: false }
    ],
    transactions: [
      { id: 't1', date: today(), type: 'Expense', bucket: 'b1', to: '', note: 'Groceries', amount: 1800 },
      { id: 't2', date: today(), type: 'Expense', bucket: 'b1', to: '', note: 'Transportation', amount: 650 },
      { id: 't3', date: today(), type: 'Transfer', bucket: 'b2', to: 'b4', note: 'Move to investments', amount: 1000 }
    ],
    scenario: 'moderate',
    growth: { conservative: 3, moderate: 6, optimistic: 9 },
    projectionYears: 10,
    projectionSalaryGrowth: 5,
    projectionScope: 'all'
  };
}

export function sanitizeData(raw) {
  const d = raw && typeof raw === 'object' ? raw : {};
  const clean = {
    schemaVersion: SCHEMA_VERSION,
    history: [],
    lastSaved: validTimestamp(d.lastSaved) ? d.lastSaved : null,
    lastExported: validTimestamp(d.lastExported) ? d.lastExported : null,
    currency: CURRENCY.includes(d.currency) ? d.currency : '₱',
    theme: ['light', 'dark', 'auto'].includes(d.theme) ? d.theme : 'auto',
    mode: ['actual', 'projected'].includes(d.mode) ? d.mode : 'actual',
    allocationMode: ['blank', '50-30-20', '60-40', '70-20-10', '80-20', 'pay-yourself-first', 'custom'].includes(d.allocationMode)
      ? d.allocationMode
      : (Array.isArray(d.buckets) && d.buckets.length ? 'custom' : 'blank'),
    selectedMonth: validMonth(d.selectedMonth) ? d.selectedMonth : monthNow(),
    baseIncome: clamp(d.baseIncome ?? 0, 0, 1e12),
    sideIncome: clamp(d.sideIncome ?? 0, 0, 1e12),
    bonus: clamp(d.bonus ?? 0, 0, 1e12),
    rollover: d.rollover !== false,
    profile: {
      name: safeText(d.profile?.name || '', 40),
      label: 'Your money, your direction.',
      initials: safeText(d.profile?.initials || 'F', 3).toUpperCase()
    },
    buckets: [],
    transactions: [],
    scenario: ['conservative', 'moderate', 'optimistic'].includes(d.scenario) ? d.scenario : 'moderate',
    growth: {
      conservative: clamp(d.growth?.conservative ?? 0, 0, 20),
      moderate: clamp(d.growth?.moderate ?? 0, 0, 20),
      optimistic: clamp(d.growth?.optimistic ?? 0, 0, 20)
    },
    projectionYears: clamp(d.projectionYears ?? 10, 1, 40),
    projectionSalaryGrowth: clamp(d.projectionSalaryGrowth ?? 0, 0, 20),
    projectionScope: ['all', 'investing'].includes(d.projectionScope) ? d.projectionScope : 'all'
  };

  const ids = new Set();
  if (Array.isArray(d.buckets)) {
    d.buckets.slice(0, 200).forEach((b, i) => {
      if (!b || typeof b !== 'object') return;
      let bid = safeText(b.id || `bucket-${i}`, 80);
      if (ids.has(bid)) bid = `bucket-${i}-${ids.size}`;
      ids.add(bid);
      clean.buckets.push({
        id: bid,
        name: safeText(b.name || 'Untitled bucket', 35) || 'Untitled bucket',
        type: TYPES.includes(b.type) ? b.type : 'Spending',
        percent: clamp(b.percent, 0, 100),
        target: clamp(b.target, 0, 1e12),
        targetDate: validDate(b.targetDate) ? b.targetDate : '',
        opening: clamp(b.opening, 0, 1e12),
        completed: !!b.completed,
        archived: !!b.archived
      });
    });
  }

  const bucketIds = new Set(clean.buckets.map(b => b.id));
  const txIds = new Set();
  if (Array.isArray(d.transactions)) {
    d.transactions.slice(0, 10000).forEach((t, i) => {
      if (!t || typeof t !== 'object' || !['Income', 'Expense', 'Transfer'].includes(t.type)) return;
      if (!validDate(t.date)) return;
      const amount = clamp(t.amount, 0, 1e12);
      if (amount <= 0) return;

      let tid = safeText(t.id || `tx-${i}`, 80);
      if (txIds.has(tid)) tid = `tx-${i}-${txIds.size}`;
      txIds.add(tid);

      const bucket = bucketIds.has(t.bucket) ? t.bucket : '';
      const to = t.type === 'Transfer' && bucketIds.has(t.to) ? t.to : '';
      if (t.type === 'Expense' && !bucket) return;
      if (t.type === 'Transfer' && (!bucket || !to || bucket === to)) return;

      clean.transactions.push({
        id: tid,
        date: t.date,
        type: t.type,
        bucket,
        to,
        note: safeText(t.note, 120),
        amount
      });
    });
  }

  clean.history = Array.isArray(d.history)
    ? d.history
        .slice(-20)
        .filter(h => h && typeof h === 'object' && typeof h.label === 'string' && h.before && typeof h.before === 'object')
        .map(h => ({
          id: safeText(h.id || id(), 80),
          label: safeText(h.label, 80),
          at: validTimestamp(h.at) ? h.at : new Date().toISOString(),
          before: sanitizeSnapshot(h.before)
        }))
    : [];

  return clean;
}

// Strip nested history from snapshots so undo entries stay bounded.
export function sanitizeSnapshot(v) {
  const x = sanitizeData({ ...v, history: [] });
  return {
    schemaVersion: SCHEMA_VERSION,
    currency: x.currency,
    theme: x.theme,
    mode: x.mode,
    allocationMode: x.allocationMode,
    selectedMonth: x.selectedMonth,
    baseIncome: x.baseIncome,
    sideIncome: x.sideIncome,
    bonus: x.bonus,
    rollover: x.rollover,
    profile: x.profile,
    buckets: x.buckets,
    transactions: x.transactions,
    scenario: x.scenario,
    growth: x.growth,
    projectionYears: x.projectionYears,
    projectionSalaryGrowth: x.projectionSalaryGrowth,
    projectionScope: x.projectionScope,
    lastSaved: null,
    lastExported: null
  };
}

export function loadData() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      return sanitizeData(JSON.parse(raw));
    }
  } catch (e) {
    // Fall back to empty state when storage is unavailable or invalid.
  }
  return createEmptyState();
}

export function saveData(state) {
  state.schemaVersion = SCHEMA_VERSION;
  state.lastSaved = new Date().toISOString();
  localStorage.setItem(KEY, JSON.stringify(state));
}
