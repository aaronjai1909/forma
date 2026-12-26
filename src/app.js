import {
  CURRENCY,
  SCHEMA_VERSION,
  TYPES,
  clamp,
  createDemoState,
  createEmptyState,
  id,
  loadData,
  monthNow,
  safeText,
  sanitizeData,
  sanitizeSnapshot,
  saveData,
  today,
  validMonth
} from './state.js';
import {
  allocationUsed,
  availableCash,
  bucketBalanceAt,
  computeProjection,
  findCompletedGoal,
  loggedIncome,
  monthOut,
  monthTransactions,
  monthlyIncome,
  rolloverCarry,
  spendingAvailable,
  targetAmount,
  totalPercent
} from './finance.js';
import { drawProjectionChart } from './chart.js';

const colors = {
  Spending: { main: '#8eaf98', bg: 'var(--green-bg)', icon: '◈', class: 'spending' },
  'Sinking Fund': { main: '#aa95cc', bg: 'var(--purple-bg)', icon: '◎', class: 'sinking' },
  'Long-Term Investing': { main: '#7d9fc5', bg: 'var(--blue-bg)', icon: '↗', class: 'investing' }
};

const ALLOCATION_PRESETS = {
  '50-30-20': [
    ['Needs / Spending', 'Spending', 50],
    ['Wants / Lifestyle', 'Spending', 30],
    ['Savings & Investments', 'Long-Term Investing', 20]
  ],
  '60-40': [
    ['Living & Essentials', 'Spending', 40],
    ['Wealth-Building / Savings & Investments', 'Long-Term Investing', 60]
  ],
  '70-20-10': [
    ['Living Expenses', 'Spending', 70],
    ['Savings & Debt Payoff', 'Sinking Fund', 20],
    ['Investing / Giving', 'Long-Term Investing', 10]
  ],
  '80-20': [
    ['Living & Spending', 'Spending', 80],
    ['Savings & Investments', 'Long-Term Investing', 20]
  ],
  'pay-yourself-first': [
    ['Savings & Investments', 'Long-Term Investing', 25],
    ['Fixed Essentials', 'Spending', 45],
    ['Flexible Spending', 'Spending', 30]
  ]
};

let data = loadData();
let currentView = 'dashboard';
let pendingGoal = null;
let toastTimer = null;
let redoStack = [];
let viewHistory = [];
let lastProjectionSeries = [];
const osMedia = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

function selectedMonth() {
  return validMonth(data.selectedMonth) ? data.selectedMonth : monthNow();
}

function money(n) {
  return data.currency + Number(n || 0).toLocaleString('en-PH', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

function escapeHTML(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function fmtDate(d) {
  return d ? new Date(d + 'T12:00:00').toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' }) : '—';
}

function persist() {
  try {
    saveData(data);
    updateDataStatus();
  } catch (e) {
    showToast('Could not save. Browser storage may be full.');
  }
}

function recordHistory(label) {
  const now = Date.now();
  const last = data.history?.[data.history.length - 1];
  if (last && last.label === label && now - Date.parse(last.at) < 1200) return;
  redoStack = [];
  const entry = {
    id: id(),
    label: safeText(label, 80),
    at: new Date(now).toISOString(),
    before: sanitizeSnapshot(data)
  };
  data.history = (data.history || []).concat(entry).slice(-20);
  while (data.history.length > 1 && JSON.stringify(data.history).length > 450000) {
    data.history.shift();
  }
}

function restoreHistory(entryId, pushRedo = false) {
  const idx = (data.history || []).findIndex(h => h.id === entryId);
  if (idx < 0) return;
  const entry = data.history[idx];
  const remaining = data.history.filter(h => h.id !== entryId);
  if (pushRedo) redoStack.push({ label: entry.label, snapshot: sanitizeSnapshot(data) });
  const restored = sanitizeData(entry.before);
  restored.history = remaining;
  restored.lastExported = data.lastExported;
  data = restored;
  persist();
  render();
  renderRecovery();
  showToast('Undone: ' + entry.label + '.');
}

function undoLatest() {
  const latest = data.history?.[data.history.length - 1];
  if (!latest) {
    showToast('Nothing to undo.');
    return;
  }
  restoreHistory(latest.id, true);
}

function redoLatest() {
  const item = redoStack.pop();
  if (!item) {
    showToast('Nothing to redo.');
    return;
  }
  const history = (data.history || []).concat([{
    id: id(),
    label: 'Redo: ' + item.label,
    at: new Date().toISOString(),
    before: sanitizeSnapshot(data)
  }]).slice(-20);
  const restored = sanitizeData(item.snapshot);
  restored.history = history;
  restored.lastExported = data.lastExported;
  data = restored;
  persist();
  render();
  renderRecovery();
  showToast('Redone: ' + item.label + '.');
}

function showToast(msg, undo = false) {
  const el = document.getElementById('toast');
  el.innerHTML = escapeHTML(msg) + (undo ? ' <button class="btn small" style="margin-left:10px;padding:4px 8px;background:transparent;border-color:#ffffff66;color:inherit" data-action="undo">Undo</button>' : '');
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 4500);
}

function openModal(mid) {
  document.getElementById(mid).classList.add('open');
}

function closeModal(mid) {
  document.getElementById(mid).classList.remove('open');
}

function applyTheme() {
  const effective = data.theme === 'auto' ? (osMedia?.matches ? 'dark' : 'light') : data.theme;
  document.documentElement.dataset.theme = effective;
  document.documentElement.style.colorScheme = effective;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = effective === 'dark' ? '#151a1d' : (data.mode === 'projected' ? '#f3f5f9' : '#f6f7f5');
  document.querySelectorAll('[data-theme-choice]').forEach(b => b.classList.toggle('active', b.dataset.themeChoice === data.theme));
  const slider = document.getElementById('themeSlider');
  if (slider) slider.value = data.theme === 'light' ? 0 : (data.theme === 'dark' ? 2 : 1);
  const txt = document.getElementById('themeCurrentText');
  if (txt) txt.textContent = data.theme === 'light' ? 'Light' : (data.theme === 'dark' ? 'Dark' : 'Auto (device)');
  if (data.mode === 'projected') requestAnimationFrame(drawProjectionFromState);
}

function setTheme(theme) {
  if (!['light', 'dark', 'auto'].includes(theme)) return;
  data.theme = theme;
  persist();
  applyTheme();
  showToast('Theme: ' + theme.charAt(0).toUpperCase() + theme.slice(1) + '.');
}

function allocationModeLabel(mode) {
  return ({
    blank: 'Blank / None',
    '50-30-20': '50 / 30 / 20',
    '60-40': '60 / 40',
    '70-20-10': '70 / 20 / 10',
    '80-20': '80 / 20',
    'pay-yourself-first': 'Pay Yourself First',
    custom: 'Custom'
  })[mode] || 'Blank / None';
}

function syncAllocationModeSelectors() {
  ['onboardingAllocationMode', 'bucketAllocationMode', 'settingsAllocationMode'].forEach(k => {
    const el = document.getElementById(k);
    if (el) el.value = data.allocationMode || 'blank';
  });
  const onboarding = document.getElementById('allocationOnboarding');
  if (onboarding) onboarding.style.display = data.allocationMode === 'blank' ? 'block' : 'none';
}

function setAllocationMode(mode) {
  const valid = ['blank', '50-30-20', '60-40', '70-20-10', '80-20', 'pay-yourself-first', 'custom'];
  if (!valid.includes(mode)) return;
  if (mode === data.allocationMode) {
    syncAllocationModeSelectors();
    return;
  }
  if (mode === 'custom') {
    recordHistory('Switched to Custom allocation mode');
    data.allocationMode = 'custom';
    persist();
    render();
    showToast(data.buckets.length ? 'Custom mode enabled. Your buckets were kept.' : 'Custom mode enabled. Add your first category.', true);
    return;
  }
  if (mode === 'blank') {
    if (data.buckets.length || data.transactions.length) {
      recordHistory('Returned to Blank allocation mode');
      data.buckets = [];
      data.transactions = [];
      data.baseIncome = 0;
      data.sideIncome = 0;
      data.bonus = 0;
    }
    data.allocationMode = 'blank';
    persist();
    render();
    showToast('Blank mode enabled. Undo is available.', true);
    return;
  }
  const preset = ALLOCATION_PRESETS[mode];
  if (!preset) return;
  recordHistory('Applied ' + allocationModeLabel(mode) + ' preset');
  data.allocationMode = mode;
  data.buckets = preset.map(([name, type, percent]) => ({
    id: id(), name, type, percent, target: 0, targetDate: '', opening: 0, completed: false, archived: false
  }));
  data.transactions = [];
  persist();
  render();
  showToast(allocationModeLabel(mode) + ' buckets created with zero balances.', true);
}

function updateDataStatus() {
  const el = document.getElementById('dataStatus');
  if (!el) return;
  const fmt = v => v ? new Date(v).toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short' }) : '—';
  el.textContent = `Last saved: ${fmt(data.lastSaved)} · Last exported: ${fmt(data.lastExported)}`;
}

function renderRecovery() {
  const el = document.getElementById('recoveryList');
  if (!el) return;
  const items = (data.history || []).slice().reverse();
  el.innerHTML = items.length
    ? items.map(h => `<div class="row" style="justify-content:space-between;gap:8px;padding:7px 0;border-bottom:1px solid var(--line)"><span>${escapeHTML(h.label)} <small>· ${new Date(h.at).toLocaleString('en-PH', { dateStyle: 'short', timeStyle: 'short' })}</small></span><button class="btn small" data-restore-id="${h.id}">Restore</button></div>`).join('')
    : 'No recoverable changes yet.';
}

function renderPulse() {
  const m = selectedMonth();
  const inc = monthlyIncome(data, m);
  const spent = allocationUsed(data, m);
  const cash = availableCash(data, m);
  const dObj = new Date(m + '-01T12:00:00');
  document.getElementById('pulseMonthTag').textContent = dObj.toLocaleDateString('en-PH', { month: 'long', year: 'numeric' });

  let savingsText = '—';
  let savingsNote = 'Add income to calculate';
  if (inc > 0) {
    const sr = Math.round(((inc - spent) / inc) * 100);
    savingsText = sr + '%';
    savingsNote = sr >= 20 ? 'Strong cushion this month' : sr >= 0 ? 'Positive cash flow' : 'Spending exceeds income';
  }
  document.getElementById('pulseSavingsRate').textContent = savingsText;
  document.getElementById('pulseSavingsNote').textContent = savingsNote;

  let runwayText = '—';
  let runwayNote = 'Log expenses to estimate';
  if (spent > 0) {
    const mo = Math.max(0, cash / spent);
    runwayText = mo.toFixed(1) + ' mos';
    runwayNote = cash <= 0 ? 'No cash buffer yet' : "Available cash ÷ this month's spend";
  } else if (cash > 0) {
    runwayText = 'Open';
    runwayNote = 'No expenses logged this month';
  }
  document.getElementById('pulseRunway').textContent = runwayText;
  document.getElementById('pulseRunwayNote').textContent = runwayNote;

  const now = new Date();
  const daysInMonth = new Date(dObj.getFullYear(), dObj.getMonth() + 1, 0).getDate();
  const dayNum = m === monthNow() ? now.getDate() : daysInMonth;
  const elapsedPct = Math.round((dayNum / daysInMonth) * 100);
  const totalTarget = data.buckets.filter(b => !b.archived && b.type === 'Spending').reduce((s, b) => s + spendingAvailable(data, b, m), 0);
  let pacingText = '—';
  if (totalTarget > 0 && spent > 0) pacingText = Math.round((spent / totalTarget) * 100) + '% used';
  else if (inc > 0 && spent > 0) pacingText = Math.round((spent / inc) * 100) + '% of inc.';
  document.getElementById('pulsePacing').textContent = pacingText;
  document.getElementById('pulsePacingNote').textContent = `${elapsedPct}% of month elapsed`;

  const statusEl = document.getElementById('pulseStatus');
  const insightEl = document.getElementById('pulseInsightText');
  if (inc === 0 && spent === 0 && cash === 0) {
    statusEl.textContent = 'Ready';
    statusEl.className = 'pill spending';
    insightEl.textContent = 'Add your monthly income or log your first entry to see personalized pacing, savings rate, and cash runway.';
  } else if (inc > 0 && spent > inc) {
    statusEl.textContent = 'Over pace';
    statusEl.className = 'pill expense';
    insightEl.textContent = "Expenses are currently above this month's income. Consider pausing non-essential spending or reviewing your bucket splits.";
  } else if (inc > 0 && ((inc - spent) / inc) >= 0.2) {
    statusEl.textContent = 'On track';
    statusEl.className = 'pill spending';
    insightEl.textContent = `You are keeping ${Math.round(((inc - spent) / inc) * 100)}% of this month's income so far.`;
  } else {
    statusEl.textContent = 'Steady';
    statusEl.className = 'pill investing';
    insightEl.textContent = 'Your cash flow is positive. Check your Sinking Funds or Investments to put surplus cash to work.';
  }
}

function renderAllocation() {
  const active = data.buckets.filter(b => !b.archived);
  document.getElementById('allocationBar').innerHTML = active.map(b => `<div class="segment" style="width:${b.percent}%;background:${colors[b.type].main}"></div>`).join('');
  document.getElementById('allocationLegend').innerHTML = TYPES.map(type => {
    const pct = active.filter(b => b.type === type).reduce((s, b) => s + b.percent, 0);
    return `<span class="legend-item"><i class="dot" style="background:${colors[type].main}"></i>${type} ${pct.toFixed(1)}%</span>`;
  }).join('');
}

function renderProgress() {
  const m = selectedMonth();
  const el = document.getElementById('bucketProgress');
  const active = data.buckets.filter(b => !b.archived);
  if (!active.length) {
    el.innerHTML = '<div class="empty">Your buckets will appear here once you choose an allocation rule.</div>';
    return;
  }
  el.innerHTML = active.map(b => {
    const c = colors[b.type];
    const bal = bucketBalanceAt(data, b, m);
    const out = monthOut(data, b, m);
    const avail = b.type === 'Spending' ? spendingAvailable(data, b, m) : bal + out;
    const pct = b.type === 'Spending' ? (avail > 0 ? out / avail * 100 : 0) : (b.target > 0 ? bal / b.target * 100 : 0);
    const desc = b.type === 'Spending' ? `${money(out)} used this month` : b.target ? `${money(bal)} / ${money(b.target)}` : `${money(bal)} current balance`;
    return `<div class="bucket-row"><div class="bucket-main"><div class="bucket-icon" style="background:${c.bg};color:${c.main}">${c.icon}</div><div style="min-width:0"><div class="bucket-name">${escapeHTML(b.name)}</div><div class="bucket-type">${escapeHTML(b.type)} · ${b.percent.toFixed(1)}%</div></div></div><div class="bucket-numbers">${money(bal)}</div><div class="bucket-meta"><span>${desc}</span><span>${b.type === 'Spending' ? money(Math.max(0, avail - out)) + ' left' : b.target ? Math.min(100, Math.max(0, pct)).toFixed(0) + '% complete' : 'Monthly target ' + money(targetAmount(data, b, m))}</span></div><div class="progress" style="grid-column:1/-1"><div style="width:${Math.min(100, Math.max(0, pct))}%;background:${c.main}"></div></div></div>`;
  }).join('');
}

function renderGoals() {
  const m = selectedMonth();
  const goals = data.buckets.filter(b => !b.archived && b.type === 'Sinking Fund');
  document.getElementById('goalsList').innerHTML = goals.length
    ? goals.map(b => {
      const bal = bucketBalanceAt(data, b, m);
      const pct = b.target ? bal / b.target * 100 : 0;
      return `<div class="goal-item"><div class="goal-top"><span class="goal-title">${escapeHTML(b.name)}</span><span class="goal-percent">${Math.min(100, Math.max(0, pct)).toFixed(0)}%</span></div><div class="goal-track"><div style="width:${Math.min(100, Math.max(0, pct))}%"></div></div><div class="goal-foot"><span>${money(bal)} saved</span><span>${b.target ? money(b.target) : 'No target'}</span></div>${b.targetDate ? `<div class="sub">Target · ${fmtDate(b.targetDate)}</div>` : ''}</div>`;
    }).join('')
    : '<div class="empty">No savings goals yet.</div>';
}

function renderTransactions() {
  const m = selectedMonth();
  const list = monthTransactions(data, m).sort((a, b) => b.date.localeCompare(a.date));
  document.getElementById('transactionRows').innerHTML = list.length
    ? list.map(t => {
      const b = data.buckets.find(x => x.id === t.bucket);
      const to = data.buckets.find(x => x.id === t.to);
      const sign = t.type === 'Expense' ? '−' : t.type === 'Income' ? '+' : '↔';
      return `<tr><td><b>${escapeHTML(t.note || t.type)}</b></td><td>${fmtDate(t.date)}</td><td><span class="pill ${t.type.toLowerCase()}">${t.type}</span></td><td>${escapeHTML(b?.name || (t.type === 'Income' ? 'Unrouted income' : '—'))}${to ? ' → ' + escapeHTML(to.name) : ''}</td><td class="amount ${t.type === 'Income' ? 'positive' : t.type === 'Expense' ? 'negative' : ''}">${sign}${money(t.amount)}</td><td><button class="btn small danger" data-delete-tx="${t.id}">×</button></td></tr>`;
    }).join('')
    : '<tr><td colspan="6" class="empty">No entries for this month yet.</td></tr>';
}

function renderEditor() {
  const sum = totalPercent(data);
  const active = data.buckets.filter(b => !b.archived);
  document.getElementById('allocationTotal').textContent = sum.toFixed(1) + '%';
  document.getElementById('editorBar').innerHTML = active.map(b => `<div class="segment" style="width:${b.percent}%;background:${colors[b.type].main}"></div>`).join('');
  const status = document.getElementById('balanceStatus');
  status.className = 'balance-status' + (sum > 100 ? ' warn' : '');
  status.textContent = data.allocationMode === 'blank'
    ? 'Choose an allocation mode above to create your first buckets.'
    : Math.abs(sum - 100) < 0.001
      ? '✓ Perfectly balanced. All of your income has a destination.'
      : sum < 100
        ? `${(100 - sum).toFixed(1)}% remains unallocated (${money(monthlyIncome(data, selectedMonth()) * (100 - sum) / 100)}).`
        : `You're ${(sum - 100).toFixed(1)}% over your available income.`;
  document.getElementById('bucketEditor').innerHTML = data.buckets.length
    ? data.buckets.map(b => `<div class="editor-row" style="${b.archived ? 'opacity:.55' : ''}"><div><b style="font-size:12px">${escapeHTML(b.name)}</b><div class="bucket-type">${escapeHTML(b.type)}${b.archived ? ' · Archived' : ''}</div></div><input type="range" min="0" max="100" step=".1" value="${b.percent}" ${b.archived ? 'disabled' : ''} data-percent-id="${b.id}"><input type="number" min="0" max="100" step=".1" value="${b.percent}" data-percent-id="${b.id}"><button class="btn small edit-btn" data-edit-bucket="${b.id}">✎</button></div>`).join('')
    : '<div class="empty">No categories yet.</div>';
}

function updateProjection() {
  const rate = clamp(document.getElementById('growthRate').value, 0, 20);
  const years = clamp(document.getElementById('years').value, 1, 40);
  const salary = clamp(document.getElementById('salaryGrowth').value, 0, 20);
  data.growth[data.scenario] = rate;
  data.projectionYears = years;
  data.projectionSalaryGrowth = salary;
  data.projectionScope = document.getElementById('projectionScope').value;

  document.getElementById('rateValue').textContent = rate.toFixed(1) + '%';
  document.getElementById('yearValue').textContent = years + ' years';
  document.getElementById('salaryValue').textContent = salary.toFixed(1) + '%';
  document.querySelectorAll('.scenario').forEach(el => el.classList.toggle('active', el.dataset.scenario === data.scenario));
  document.getElementById('conRate').textContent = data.growth.conservative.toFixed(1) + '%';
  document.getElementById('modRate').textContent = data.growth.moderate.toFixed(1) + '%';
  document.getElementById('optRate').textContent = data.growth.optimistic.toFixed(1) + '%';

  const proj = computeProjection(data, selectedMonth());
  lastProjectionSeries = proj.series;
  document.getElementById('projectionStart').textContent = money(proj.start);
  document.getElementById('projectionEnd').textContent = money(proj.final);
  document.getElementById('projectionContributions').textContent = money(proj.contributions);
  document.getElementById('projectionGrowth').textContent = money(proj.growth);
  document.getElementById('projectionPeriod').textContent = 'Over ' + years + ' years';
  persist();
  drawProjectionChart(document.getElementById('projectionChart'), lastProjectionSeries, money);
}

function drawProjectionFromState() {
  if (currentView !== 'dashboard' || data.mode !== 'projected') return;
  drawProjectionChart(document.getElementById('projectionChart'), lastProjectionSeries, money);
}

function render() {
  applyTheme();
  const m = selectedMonth();
  const inc = monthlyIncome(data, m);
  const used = allocationUsed(data, m);
  const sum = totalPercent(data);

  document.getElementById('today').textContent = new Date().toLocaleDateString('en-PH', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  document.getElementById('headerLabel').textContent = 'Your money, your direction.';
  document.getElementById('avatar').textContent = data.profile.initials || 'F';
  document.getElementById('profileName').value = data.profile.name || '';
  document.getElementById('profileInitials').value = data.profile.initials;
  if (currentView === 'dashboard') {
    document.getElementById('pageTitle').textContent = data.profile.name ? 'Hi, ' + data.profile.name : 'Financial overview';
  }
  renderPulse();
  document.getElementById('currencySelect').value = data.currency;
  document.getElementById('rolloverSetting').checked = data.rollover;
  updateDataStatus();
  renderRecovery();
  syncAllocationModeSelectors();
  document.getElementById('actualBtn').classList.toggle('active', data.mode === 'actual');
  document.getElementById('projectedBtn').classList.toggle('active', data.mode === 'projected');
  if (currentView === 'dashboard') {
    document.getElementById('actualView').classList.toggle('active', data.mode === 'actual');
    document.getElementById('projectedView').classList.toggle('active', data.mode === 'projected');
  }
  document.getElementById('monthSelect').value = m;
  document.getElementById('incomeStat').textContent = money(inc);
  document.getElementById('targetStat').textContent = money(data.buckets.filter(b => !b.archived).reduce((s, b) => s + targetAmount(data, b, m), 0));
  document.getElementById('actualStat').textContent = money(used);
  document.getElementById('unallocatedStat').textContent = money(inc * (100 - sum) / 100);
  document.getElementById('allocationFoot').textContent = sum === 100 ? 'Your income is fully allocated' : sum > 100 ? 'Your allocation exceeds income' : 'Available to allocate';
  document.getElementById('cashStat').textContent = money(availableCash(data, m));
  document.getElementById('baseIncome').textContent = money(data.baseIncome);
  document.getElementById('extraIncome').textContent = money(data.sideIncome + data.bonus + loggedIncome(data, m));
  document.getElementById('activityCaption').textContent = 'Transactions in ' + new Date(m + '-01T12:00:00').toLocaleDateString('en-PH', { month: 'long', year: 'numeric' });
  renderAllocation();
  renderProgress();
  renderGoals();
  renderTransactions();
  renderEditor();
  updateProjection();
}

function navigate(view, track = true) {
  if (!['dashboard', 'buckets', 'settings'].includes(view)) return;
  const changed = view !== currentView;
  if (track && changed) viewHistory.push(currentView);
  currentView = view;
  ['actualView', 'projectedView', 'bucketsView', 'settingsView'].forEach(id => document.getElementById(id).classList.remove('active'));
  if (view === 'dashboard') document.getElementById(data.mode === 'actual' ? 'actualView' : 'projectedView').classList.add('active');
  else document.getElementById(view + 'View').classList.add('active');
  document.getElementById('pageTitle').textContent = ({ dashboard: 'Financial overview', buckets: 'Your buckets', settings: 'Settings' })[view];
  document.getElementById('dashboardActions').style.display = view === 'dashboard' ? 'flex' : 'none';
  document.querySelectorAll('.mobile-nav button').forEach(b => b.classList.toggle('active', b.dataset.view === view));
  const back = document.getElementById('backButton');
  if (back) back.style.display = viewHistory.length ? 'inline-flex' : 'none';
  if (track && changed) {
    try { history.pushState({ formaView: view }, '', '#' + view); } catch (e) {}
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
  if (view === 'dashboard' && data.mode === 'projected') requestAnimationFrame(drawProjectionFromState);
}

function goBack() {
  const previous = viewHistory.pop() || 'dashboard';
  navigate(previous, false);
  const back = document.getElementById('backButton');
  if (back) back.style.display = viewHistory.length ? 'inline-flex' : 'none';
  try { history.replaceState({ formaView: previous }, '', '#' + previous); } catch (e) {}
}

function openBucket(bid) {
  const b = data.buckets.find(x => x.id === bid);
  document.getElementById('bucketForm').reset();
  document.getElementById('bucketId').value = b?.id || '';
  document.getElementById('bucketModalTitle').textContent = b ? 'Edit bucket' : 'Create bucket';
  document.getElementById('bucketName').value = b?.name || '';
  document.getElementById('bucketType').value = b?.type || 'Spending';
  document.getElementById('bucketPercent').value = b?.percent ?? 10;
  document.getElementById('bucketTarget').value = b?.target || '';
  document.getElementById('bucketDate').value = b?.targetDate || '';
  document.getElementById('bucketOpening').value = b?.opening || 0;
  document.getElementById('archiveRow').style.display = b ? 'flex' : 'none';
  document.getElementById('bucketHistoryActions').style.display = b ? 'block' : 'none';
  document.getElementById('bucketArchived').checked = !!b?.archived;
  document.getElementById('deleteHistory').checked = false;
  openModal('bucketModal');
}

function openReallocate(sourceId) {
  const b = data.buckets.find(x => x.id === sourceId);
  if (!b) return;
  const options = data.buckets.filter(x => x.id !== sourceId && !x.archived);
  if (!options.length) {
    showToast('Create another active bucket first.');
    return;
  }
  document.getElementById('reallocateDescription').textContent = `Move ${b.percent.toFixed(1)}% from ${b.name} to another bucket.`;
  document.getElementById('reallocateTarget').innerHTML = options.map(x => `<option value="${x.id}">${escapeHTML(x.name)}</option>`).join('');
  document.getElementById('reallocateModal').dataset.source = sourceId;
  openModal('reallocateModal');
}

function checkGoals() {
  const done = findCompletedGoal(data, selectedMonth());
  if (!done) return;
  done.completed = true;
  pendingGoal = done.id;
  persist();
  document.getElementById('celebrateTitle').textContent = done.name + ' complete!';
  document.getElementById('celebrateText').textContent = `You've reached ${money(done.target)}. What would you like to do with its ${done.percent.toFixed(1)}% allocation?`;
  document.getElementById('celebration').classList.add('open');
}

function closeCelebration() {
  document.getElementById('celebration').classList.remove('open');
  pendingGoal = null;
}

function bindEvents() {
  document.getElementById('backButton').addEventListener('click', goBack);
  document.querySelector('[data-nav="buckets"]').addEventListener('click', () => navigate('buckets'));
  document.querySelector('[data-nav="settings"]').addEventListener('click', () => navigate('settings'));
  document.getElementById('avatar').addEventListener('click', () => navigate('settings'));
  document.getElementById('actualBtn').addEventListener('click', () => { data.mode = 'actual'; persist(); render(); });
  document.getElementById('projectedBtn').addEventListener('click', () => { data.mode = 'projected'; persist(); render(); });
  document.getElementById('openTxBtn').addEventListener('click', () => {
    document.getElementById('transactionForm').reset();
    document.getElementById('txDate').value = today();
    const active = data.buckets.filter(b => !b.archived);
    const options = active.map(b => `<option value="${b.id}">${escapeHTML(b.name)}</option>`).join('');
    document.getElementById('txBucket').innerHTML = '<option value="">Select bucket</option>' + options;
    document.getElementById('txTo').innerHTML = '<option value="">Select destination</option>' + options;
    openModal('transactionModal');
  });
  document.getElementById('onboardingAllocationMode').addEventListener('change', e => setAllocationMode(e.target.value));
  document.getElementById('bucketAllocationMode').addEventListener('change', e => setAllocationMode(e.target.value));
  document.getElementById('settingsAllocationMode').addEventListener('change', e => setAllocationMode(e.target.value));
  document.getElementById('monthSelect').addEventListener('change', e => { if (validMonth(e.target.value)) { data.selectedMonth = e.target.value; persist(); render(); } });
  document.getElementById('themeSlider').addEventListener('input', e => setTheme(['light', 'auto', 'dark'][Number(e.target.value)] || 'auto'));
  document.querySelectorAll('[data-theme-choice]').forEach(el => el.addEventListener('click', () => setTheme(el.dataset.themeChoice)));
  document.getElementById('saveProfileBtn').addEventListener('click', () => {
    recordHistory('Profile updated');
    const nm = safeText(document.getElementById('profileName').value.trim(), 40);
    data.profile.name = nm;
    data.profile.label = 'Your money, your direction.';
    const rawInit = document.getElementById('profileInitials').value.trim();
    data.profile.initials = safeText(rawInit || (nm ? nm[0] : 'F'), 3).toUpperCase();
    persist();
    render();
    showToast('Profile updated.');
  });
  document.getElementById('currencySelect').addEventListener('change', e => {
    if (!CURRENCY.includes(e.target.value)) return;
    data.currency = e.target.value;
    persist();
    render();
    showToast('Currency display updated.');
  });
  document.getElementById('rolloverSetting').addEventListener('change', e => {
    data.rollover = !!e.target.checked;
    persist();
    render();
  });
  document.getElementById('exportBtn').addEventListener('click', () => {
    data.lastExported = new Date().toISOString();
    data.schemaVersion = SCHEMA_VERSION;
    persist();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `forma-backup-${today()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Backup exported.');
  });
  document.getElementById('importBtn').addEventListener('click', () => document.getElementById('importFile').click());
  document.getElementById('importFile').addEventListener('change', e => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        const next = sanitizeData(parsed);
        next.history = data.history || [];
        data = next;
        persist();
        render();
        navigate('dashboard', false);
        showToast('Backup imported.');
      } catch (err) {
        showToast('Import failed: invalid backup.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  });
  document.getElementById('sampleBtn').addEventListener('click', () => {
    recordHistory('Loaded sample data');
    const keep = data.history || [];
    data = sanitizeData(createDemoState());
    data.history = keep;
    persist();
    render();
    navigate('dashboard');
    showToast('Sample data loaded.', true);
  });
  document.getElementById('resetBtn').addEventListener('click', () => {
    recordHistory('Data reset');
    const keep = data.history || [];
    const prefs = { currency: data.currency, theme: data.theme, profile: { ...data.profile } };
    data = createEmptyState();
    data.currency = prefs.currency;
    data.theme = prefs.theme;
    data.profile = prefs.profile;
    data.history = keep;
    persist();
    render();
    navigate('dashboard');
    showToast('All data cleared.', true);
  });
  document.getElementById('refreshRecoveryBtn').addEventListener('click', renderRecovery);
  document.getElementById('transactionForm').addEventListener('submit', e => {
    e.preventDefault();
    const type = document.getElementById('txType').value;
    const amount = clamp(document.getElementById('txAmount').value, 0.01, 1e12);
    const bucket = document.getElementById('txBucket').value;
    const to = document.getElementById('txTo').value;
    const date = document.getElementById('txDate').value;
    if (!amount || !date) return;
    if (type === 'Expense' && !bucket) return;
    if (type === 'Transfer' && (!bucket || !to || bucket === to)) return;
    recordHistory('Transaction added');
    data.transactions.push({ id: id(), date, type, bucket, to: type === 'Transfer' ? to : '', note: document.getElementById('txNote').value.trim(), amount });
    data.selectedMonth = date.slice(0, 7);
    persist();
    closeModal('transactionModal');
    render();
    checkGoals();
  });
  document.getElementById('bucketForm').addEventListener('submit', e => {
    e.preventDefault();
    const bid = document.getElementById('bucketId').value;
    const b = data.buckets.find(x => x.id === bid);
    const vals = {
      name: document.getElementById('bucketName').value.trim(),
      type: document.getElementById('bucketType').value,
      percent: clamp(document.getElementById('bucketPercent').value, 0, 100),
      target: clamp(document.getElementById('bucketTarget').value, 0, 1e12),
      targetDate: document.getElementById('bucketDate').value,
      opening: clamp(document.getElementById('bucketOpening').value, 0, 1e12),
      archived: document.getElementById('bucketArchived').checked
    };
    if (!vals.name) return;
    recordHistory(b ? 'Bucket edited' : 'Bucket created');
    if (b) Object.assign(b, vals);
    else data.buckets.push({ id: id(), ...vals, completed: false });
    persist();
    closeModal('bucketModal');
    render();
    checkGoals();
  });
  document.getElementById('incomeForm').addEventListener('submit', e => {
    e.preventDefault();
    recordHistory('Income settings changed');
    data.baseIncome = clamp(document.getElementById('incomeBase').value, 0, 1e12);
    data.sideIncome = clamp(document.getElementById('incomeSide').value, 0, 1e12);
    data.bonus = clamp(document.getElementById('incomeBonus').value, 0, 1e12);
    persist();
    closeModal('incomeModal');
    render();
  });
  document.getElementById('editIncomeBtn').addEventListener('click', () => {
    document.getElementById('incomeBase').value = data.baseIncome;
    document.getElementById('incomeSide').value = data.sideIncome;
    document.getElementById('incomeBonus').value = data.bonus;
    openModal('incomeModal');
  });
  document.getElementById('growthRate').addEventListener('input', updateProjection);
  document.getElementById('years').addEventListener('input', updateProjection);
  document.getElementById('salaryGrowth').addEventListener('input', updateProjection);
  document.getElementById('projectionScope').addEventListener('change', updateProjection);
  document.querySelectorAll('.scenario').forEach(el => el.addEventListener('click', () => {
    data.scenario = el.dataset.scenario;
    document.getElementById('growthRate').value = data.growth[data.scenario];
    updateProjection();
  }));
  document.querySelectorAll('.mobile-nav button[data-view]').forEach(btn => btn.addEventListener('click', () => navigate(btn.dataset.view)));
  document.querySelector('.mobile-nav button[data-action="add"]').addEventListener('click', () => document.getElementById('openTxBtn').click());
  document.addEventListener('click', e => {
    const t = e.target;
    if (t.dataset.action === 'undo') undoLatest();
    if (t.dataset.restoreId) restoreHistory(t.dataset.restoreId);
    if (t.dataset.deleteTx) {
      recordHistory('Transaction deleted');
      data.transactions = data.transactions.filter(x => x.id !== t.dataset.deleteTx);
      persist();
      render();
    }
    if (t.dataset.editBucket) openBucket(t.dataset.editBucket);
    if (t.classList.contains('modal-backdrop')) t.classList.remove('open');
  });
  document.addEventListener('input', e => {
    const bid = e.target.dataset?.percentId;
    if (!bid) return;
    const b = data.buckets.find(x => x.id === bid);
    if (!b) return;
    recordHistory('Allocation changed');
    b.percent = clamp(e.target.value, 0, 100);
    persist();
    render();
  });
  document.addEventListener('keydown', e => {
    const tag = (e.target?.tagName || '').toLowerCase();
    const typing = e.target?.isContentEditable || ['input', 'textarea', 'select'].includes(tag);
    if (e.key === 'Escape') {
      closeCelebration();
      document.querySelectorAll('.modal-backdrop.open').forEach(x => x.classList.remove('open'));
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !typing) {
      e.preventDefault();
      if (e.shiftKey) redoLatest();
      else undoLatest();
    }
  });
  window.addEventListener('resize', () => { if (data.mode === 'projected') requestAnimationFrame(drawProjectionFromState); });
  if (osMedia) osMedia.addEventListener('change', () => { if (data.theme === 'auto') applyTheme(); });
}

document.getElementById('years').value = data.projectionYears;
document.getElementById('salaryGrowth').value = data.projectionSalaryGrowth;
document.getElementById('projectionScope').value = data.projectionScope;
document.getElementById('growthRate').value = data.growth[data.scenario];
bindEvents();
render();
navigate('dashboard', false);
