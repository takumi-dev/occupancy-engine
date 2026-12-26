import test from 'node:test';
import assert from 'node:assert/strict';
import { createOccupancy as build } from '../dist/index.js';
const a = { type: 'in', id: 'a', person: 'a', at: 1 },
  b = { ...a, type: 'out', id: 'b', at: 9 },
  c = { type: 'delta', delta: 2, id: 'c', at: 5 };
const make = () => build({ capacity: 2, staleAfterMs: 5 });
test('late entry repairs exit', () => {
  const f = make();
  f.add(b);
  assert.ok(f.snapshot().uncertain);
  f.add(a);
  assert.equal(f.snapshot().averageStayMs, 8);
  assert.equal(f.snapshot().uncertain, false);
});
test('historical query does not change now', () => {
  const f = make();
  [a, c, b].forEach(f.add);
  assert.equal(f.snapshot('main', 6).level, 'over');
  assert.equal(f.snapshot().level, 'full');
  assert.equal(f.snapshot().overflows, 1);
  assert.equal(f.snapshot().peak, 3);
});
test('stale record flagged', () => {
  const f = make();
  f.add(a);
  assert.equal(f.snapshot('main', 6).unresolvedVisits, 0);
  assert.equal(f.snapshot('main', 7).unresolvedVisits, 1);
});
test('late arrivals correct the peak and count while an open visit stays stale', () => {
  const minute = 60_000;
  const counter = build({ capacity: 75, staleAfterMs: 60 * minute });
  counter.add({ type: 'in', id: 'badge-entry', person: 'guest-1', at: 0 });
  counter.add({ type: 'delta', id: 'bus-exit', delta: -10, at: 30 * minute });

  const before = counter.snapshot('main', 61 * minute);
  assert.equal(before.recordedOccupancy, 1);
  assert.equal(before.peak, 1);
  assert.equal(before.anomalies, 1);
  assert.equal(before.unresolvedVisits, 1);

  counter.add({ type: 'delta', id: 'bus-arrival', delta: 62, at: 10 * minute });
  const corrected = counter.snapshot('main', 61 * minute);
  assert.equal(corrected.recordedOccupancy, 53);
  assert.equal(corrected.peak, 63);
  assert.equal(corrected.peakAt, 10 * minute);
  assert.equal(corrected.anomalies, 0);
  assert.equal(corrected.unresolvedVisits, 1);
  assert.equal(corrected.uncertain, true);
});
test('duplicates and conflicts', () => {
  const f = make();
  f.add(a);
  assert.equal(f.add(a), false);
  assert.throws(() => f.add({ ...a, at: 3 }));
});
test('repeated person counted once', () => {
  const f = make();
  f.add(a);
  f.add({ ...a, id: '2' });
  assert.equal(f.snapshot().recordedOccupancy, 1);
  assert.ok(f.snapshot().uncertain);
});
test('negative delta cannot remove known people', () => {
  const f = make();
  f.add(a);
  f.add({ ...c, delta: -2 });
  assert.equal(f.snapshot().recordedOccupancy, 1);
  assert.equal(f.snapshot().anomalies, 1);
});
test('per-area config', () => {
  const f = build({ capacity: 4, areas: { west: { capacity: 1 } } });
  f.add({ ...a, area: 'west' });
  assert.equal(f.all()[0].level, 'full');
  assert.equal(f.snapshot().recordedOccupancy, 0);
});
test('empty peak time', () => assert.equal(make().snapshot().peakAt, null));
test('invalid threshold', () =>
  assert.throws(() => build({ capacity: 1, crowdedAt: 2 })));
