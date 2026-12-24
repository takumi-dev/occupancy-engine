function integer(
  n: number,
  name: string,
  min = 0,
  max = Number.MAX_SAFE_INTEGER,
) {
  if (!Number.isSafeInteger(n) || n < min || n > max)
    throw new RangeError(name);
  return n;
}
/** An individual reading. Use Unix milliseconds for at and stable opaque identifiers. */
export interface GateEvent {
  id: string;
  person: string;
  at: number;
  type: 'in' | 'out';
  area?: string;
}
function check(e: GateEvent) {
  for (const v of [e.id, e.person, e.area === undefined ? 'main' : e.area])
    if (typeof v !== 'string' || !v.trim())
      throw new TypeError('Missing identifier');
  if (e.type !== 'in' && e.type !== 'out')
    throw new TypeError('Unknown direction');
  integer(e.at, 'at');
}
function lane(e: GateEvent) {
  return JSON.stringify([e.person, e.area ?? 'main']);
}
function same(a: GateEvent, b: GateEvent) {
  return a.type === b.type && a.at === b.at && lane(a) === lane(b);
}

/** Combine badge scans with independent anonymous deltas. Never count the same group through both routes. */
export type CountEvent =
  | GateEvent
  | { id: string; area?: string; at: number; type: 'delta'; delta: number };
/** Counting rules for one area. */
export interface AreaOptions {
  capacity: number;
  /** Fraction of capacity that starts a warning. Defaults to 0.85. */
  crowdedAt?: number;
  /** Flag older open visits without removing those people from the count. */
  staleAfterMs?: number;
}
/** Default room settings and optional independent per-area overrides. */
export interface OccupancyOptions extends AreaOptions {
  /** Each override supplies its own capacity and optional thresholds. */
  areas?: Readonly<Record<string, AreaOptions>>;
}
function settings(p: AreaOptions) {
  integer(p.capacity, 'capacity', 1);
  const crowdedAt = p.crowdedAt ?? 0.85;
  if (!Number.isFinite(crowdedAt) || crowdedAt < 0 || crowdedAt > 1)
    throw new RangeError('crowdedAt');
  if (p.staleAfterMs !== undefined) integer(p.staleAfterMs, 'staleAfterMs', 1);
  return { ...p, crowdedAt };
}
/**
 * Track event-time occupancy in memory. Late arrivals invalidate a single area.
 * @returns A counter with add, snapshot and all. Start a fresh instance at a known empty boundary.
 *
 * @example
 * const counter = createOccupancy({capacity:30})
 * counter.add({id:'batch-1',type:'delta',at:10,delta:5})
 * counter.snapshot('main',10)
 */
export function createOccupancy(options: OccupancyOptions) {
  const base = settings(options);
  const config = new Map(
    Object.entries(options.areas ?? {}).map(([k, v]) => [k, settings(v)]),
  );
  const seen = new Map<string, CountEvent>();
  function blank() {
    return {
      active: new Map<string, number>(),
      anonymous: 0,
      peak: 0,
      errors: 0,
      elapsed: 0,
      completed: 0,
      at: -1,
      peakTime: -1,
      overflows: 0,
    };
  }
  function count(s: ReturnType<typeof blank>) {
    return integer(s.active.size + s.anonymous, 'occupancy');
  }
  function step(s: ReturnType<typeof blank>, e: CountEvent, capacity: number) {
    const before = count(s);
    if (e.type === 'delta') {
      const n = integer(
        s.anonymous + e.delta,
        'anonymous',
        -Number.MAX_SAFE_INTEGER,
      );
      if (n < 0) s.errors++;
      s.anonymous = Math.max(0, n);
    } else if (e.type === 'in') {
      if (s.active.has(e.person)) s.errors++;
      else s.active.set(e.person, e.at);
    } else {
      const t = s.active.get(e.person);
      if (t === undefined) s.errors++;
      else {
        s.elapsed += e.at - t;
        s.completed++;
        s.active.delete(e.person);
      }
    }
    const current = count(s);
    if (current > s.peak) {
      s.peak = current;
      s.peakTime = e.at;
    }
    if (before <= capacity && current > capacity) s.overflows++;
    s.at = e.at;
  }
  function stream() {
    return { events: [] as CountEvent[], state: blank(), dirty: false };
  }
  const streams = new Map<string, ReturnType<typeof stream>>();
  /** Returns false for a replay. A conflicting ID throws before updating a count. */
  function add(e: CountEvent) {
    if (e.type === 'delta') {
      check({
        id: e.id,
        person: 'anonymous',
        at: e.at,
        type: 'in',
        area: e.area ?? 'main',
      });
      integer(e.delta, 'delta', -1e9, 1e9);
    } else check(e);
    const area = e.area ?? 'main',
      prev = seen.get(e.id);
    if (prev) {
      if (
        e.type === 'delta' && prev.type === 'delta'
          ? prev.at === e.at &&
            prev.delta === e.delta &&
            (prev.area ?? 'main') === area
          : e.type !== 'delta' && prev.type !== 'delta' && same(e, prev)
      )
        return false;
      throw new Error('Conflicting event ID');
    }
    const track = streams.get(area) ?? stream();
    const copy = { ...e };
    seen.set(e.id, copy);
    track.events.push(copy);
    streams.set(area, track);
    if (track.state.at > e.at) track.dirty = true;
    if (!track.dirty)
      step(track.state, copy, (config.get(area) ?? base).capacity);
    return true;
  }
  /** Read the last state at or before asOf. Historical queries leave the live state intact. */
  function snapshot(area = 'main', asOf = Date.now()) {
    integer(asOf, 'asOf');
    const track = streams.get(area) ?? stream(),
      p = config.get(area) ?? base;
    // Most scans arrive in order. Pay the sort cost once per burst of late arrivals.
    if (track.dirty) {
      track.events.sort((a, b) => a.at - b.at);
      track.state = blank();
      for (const e of track.events) step(track.state, e, p.capacity);
      track.dirty = false;
    }
    let s = track.state;
    if (asOf < s.at) {
      s = blank();
      for (const e of track.events) {
        if (e.at > asOf) break;
        step(s, e, p.capacity);
      }
    }
    const current = count(s),
      ratio = current / p.capacity;
    let stale = 0;
    if (p.staleAfterMs !== undefined)
      for (const start of s.active.values())
        if (asOf - start > p.staleAfterMs) stale++;
    const level =
      current > p.capacity
        ? 'over'
        : current === p.capacity
          ? 'full'
          : ratio >= p.crowdedAt
            ? 'crowded'
            : 'available';
    return {
      area,
      asOf,
      recordedOccupancy: current,
      capacity: p.capacity,
      ratio,
      level,
      peak: s.peak,
      peakAt: s.peakTime < 0 ? null : s.peakTime,
      overflows: s.overflows,
      averageStayMs: s.completed ? s.elapsed / s.completed : null,
      anomalies: s.errors,
      unresolvedVisits: stale,
      uncertain: !!(stale || s.errors),
    };
  }
  return {
    add,
    snapshot,
    all: (at = Date.now()) =>
      [...new Set([...config.keys(), ...streams.keys()])].map((a) =>
        snapshot(a, at),
      ),
  };
}
export type OccupancySnapshot = ReturnType<
  ReturnType<typeof createOccupancy>['snapshot']
>;
