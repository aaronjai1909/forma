import test from 'node:test';
import assert from 'node:assert/strict';
import { createEmptyState } from '../src/state.js';
import { bucketBalanceAt, rolloverCarry, findCompletedGoal } from '../src/finance.js';

test('bucketBalanceAt handles opening balance, income, expense, and transfers', () => {
  const state = createEmptyState();
  state.buckets = [
    { id: 'b1', name: 'Spending', type: 'Spending', percent: 50, target: 0, targetDate: '', opening: 1000, completed: false, archived: false },
    { id: 'b2', name: 'Savings', type: 'Sinking Fund', percent: 50, target: 5000, targetDate: '', opening: 2000, completed: false, archived: false }
  ];
  state.transactions = [
    { id: 't1', date: '2026-12-01', type: 'Income', bucket: 'b1', to: '', note: 'Freelance', amount: 500 },
    { id: 't2', date: '2026-12-02', type: 'Expense', bucket: 'b1', to: '', note: 'Lunch', amount: 200 },
    { id: 't3', date: '2026-12-03', type: 'Transfer', bucket: 'b1', to: 'b2', note: 'Save', amount: 300 }
  ];

  assert.equal(bucketBalanceAt(state, state.buckets[0], '2026-12'), 1000);
  assert.equal(bucketBalanceAt(state, state.buckets[1], '2026-12'), 2300);
});

test('rolloverCarry carries unspent Spending allocation into the next month', () => {
  const state = createEmptyState();
  state.baseIncome = 10000;
  state.rollover = true;
  state.buckets = [
    { id: 'b1', name: 'Daily', type: 'Spending', percent: 50, target: 0, targetDate: '', opening: 1000, completed: false, archived: false }
  ];
  state.transactions = [
    { id: 't1', date: '2026-11-10', type: 'Expense', bucket: 'b1', to: '', note: 'Bills', amount: 2000 }
  ];

  assert.equal(rolloverCarry(state, state.buckets[0], '2026-12'), 4000);
});

test('findCompletedGoal triggers only when goal > 0 and balance equals goal', () => {
  const state = createEmptyState();
  state.buckets = [
    { id: 'g1', name: 'No Goal', type: 'Sinking Fund', percent: 10, target: 0, targetDate: '', opening: 0, completed: false, archived: false },
    { id: 'g2', name: 'Exact Goal', type: 'Sinking Fund', percent: 10, target: 5000, targetDate: '', opening: 5000, completed: false, archived: false },
    { id: 'g3', name: 'Over Goal', type: 'Sinking Fund', percent: 10, target: 5000, targetDate: '', opening: 6000, completed: false, archived: false }
  ];

  const found = findCompletedGoal(state, '2026-12');
  assert.ok(found);
  assert.equal(found.id, 'g2');
});
