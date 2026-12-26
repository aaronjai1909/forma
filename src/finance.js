export function totalPercent(state) {
  return state.buckets.filter(b => !b.archived).reduce((s, b) => s + b.percent, 0);
}

export function monthTransactions(state, month) {
  return state.transactions.filter(t => t.date.slice(0, 7) === month);
}

export function loggedIncome(state, month) {
  return monthTransactions(state, month)
    .filter(t => t.type === 'Income')
    .reduce((s, t) => s + t.amount, 0);
}

export function monthlyIncome(state, month) {
  return state.baseIncome + state.sideIncome + state.bonus + loggedIncome(state, month);
}

export function targetAmount(state, bucket, month) {
  return monthlyIncome(state, month) * bucket.percent / 100;
}

export function monthOut(state, bucket, month) {
  return monthTransactions(state, month)
    .filter(t => (t.type === 'Expense' || t.type === 'Transfer') && t.bucket === bucket.id)
    .reduce((s, t) => s + t.amount, 0);
}

export function bucketBalanceAt(state, bucket, month) {
  let bal = bucket.opening;
  state.transactions
    .filter(t => t.date.slice(0, 7) <= month)
    .sort((a, b) => a.date.localeCompare(b.date))
    .forEach(t => {
      if (t.bucket === bucket.id) {
        if (t.type === 'Income') bal += t.amount;
        else if (t.type === 'Expense' || t.type === 'Transfer') bal -= t.amount;
      }
      if (t.type === 'Transfer' && t.to === bucket.id) {
        bal += t.amount;
      }
    });
  return bal;
}

// Opening balances are treated as starting cash, not monthly income.
export function rolloverCarry(state, bucket, month) {
  if (!state.rollover || bucket.type !== 'Spending') return 0;

  const relevantMonths = state.transactions
    .filter(t => t.date.slice(0, 7) <= month)
    .map(t => t.date.slice(0, 7));

  const first = relevantMonths.length ? relevantMonths.sort()[0] : month;
  let carry = bucket.opening;

  const start = new Date(first + '-01T00:00:00');
  const end = new Date(month + '-01T00:00:00');
  const cursor = new Date(start.getFullYear(), start.getMonth(), 1);

  while (cursor < end) {
    const m = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}`;
    const available = monthlyIncome(state, m) * bucket.percent / 100 + carry;
    carry = Math.max(0, available - monthOut(state, bucket, m));
    cursor.setMonth(cursor.getMonth() + 1);
  }
  return carry;
}

export function spendingAvailable(state, bucket, month) {
  return targetAmount(state, bucket, month) + rolloverCarry(state, bucket, month);
}

export function allocationUsed(state, month) {
  return monthTransactions(state, month)
    .filter(t => t.type === 'Expense')
    .reduce((s, t) => s + t.amount, 0);
}

export function availableCash(state, month) {
  const opening = state.buckets.reduce((s, b) => s + b.opening, 0);
  const flows = state.transactions
    .filter(t => t.date.slice(0, 7) <= month)
    .reduce((s, t) => s + (t.type === 'Income' ? t.amount : t.type === 'Expense' ? -t.amount : 0), 0);
  return opening + flows;
}

// Require an explicit positive target and exact balance match so goals do not auto-complete prematurely.
export function findCompletedGoal(state, month) {
  return state.buckets.find(b => {
    if (b.archived || b.type !== 'Sinking Fund' || b.completed) return false;
    const goal = Number(b.target) || 0;
    const bal = bucketBalanceAt(state, b, month);
    return goal > 0 && bal === goal;
  }) || null;
}

export function computeProjection(state, month) {
  const rate = state.growth[state.scenario] ?? 0;
  const years = state.projectionYears ?? 10;
  const salary = state.projectionSalaryGrowth ?? 0;
  const scope = state.projectionScope ?? 'all';

  const included = state.buckets.filter(b => scope === 'all' || b.type !== 'Spending');
  const start = included.reduce((s, b) => s + Math.max(0, bucketBalanceAt(state, b, month)), 0);
  const investmentBuckets = included.filter(b => b.type === 'Long-Term Investing');
  const recurringIncome = state.baseIncome + state.sideIncome + state.bonus;
  const baseMonthlyContribution = investmentBuckets.reduce((s, b) => s + recurringIncome * b.percent / 100, 0);
  const initialInvested = investmentBuckets.reduce((s, b) => s + Math.max(0, bucketBalanceAt(state, b, month)), 0);
  const nonInvestingStart = start - initialInvested;

  const series = [{ year: 0, value: start, contributions: start }];
  let investedValue = initialInvested;
  let investmentContributions = 0;

  for (let y = 1; y <= years; y++) {
    const monthlyContribution = baseMonthlyContribution * Math.pow(1 + salary / 100, y - 1);
    for (let m = 0; m < 12; m++) {
      investedValue = investedValue * (1 + rate / 1200) + monthlyContribution;
      investmentContributions += monthlyContribution;
    }
    series.push({
      year: y,
      value: nonInvestingStart + investedValue,
      contributions: start + investmentContributions
    });
  }

  return {
    start,
    final: series[series.length - 1].value,
    contributions: series[series.length - 1].contributions - start,
    growth: series[series.length - 1].value - series[series.length - 1].contributions,
    series
  };
}
