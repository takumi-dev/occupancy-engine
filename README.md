# Occupancy Engine

Track live and historical headcounts with late arrivals, anonymous counts and stale-visit warnings.

[Interactive demo](https://takumi-dev.github.io/occupancy-engine/) · [Examples](example/) · [API](src/index.ts) · [日本語](README.ja.md) · [MIT](LICENSE)

遅延到着や退場漏れを考慮して現在・過去の在場人数を集計します。

## How full was the hall at a particular minute?

Drag the clock past minute 60. A badge with no exit becomes stale and remains in the recorded count. A delayed arrival batch is replayed before the exit.

**Expected result** — 53 recorded people, 63 at peak and 75 places.

## Install

Use an ESM project with Git and Node.js 22+. The Git install runs the TypeScript build. There are no runtime dependencies.

```sh
npm install github:takumi-dev/occupancy-engine#v0.1.0
```

To try it without installing anything, open [docs/index.html](docs/index.html) locally in a browser.

## Quick start

```ts
import { createOccupancy } from 'occupancy-engine';

const arriving = 62;
const capacity = 75;
const minute = 45;
const counter = createOccupancy({ capacity: capacity, staleAfterMs: 3600000 });
counter.add({ id: 'a', at: 0, type: 'in', person: 'Mira' });
counter.add({ id: 'c', at: 1800000, type: 'delta', delta: -10 });
counter.add({ id: 'b', at: 600000, type: 'delta', delta: arriving });
const result = counter.snapshot('main', minute * 60000);
console.log(result);
```

## Give a small room an earlier warning

```ts
import { createOccupancy } from 'occupancy-engine';
const rooms = createOccupancy({
  capacity: 20,
  areas: { studio: { capacity: 5, crowdedAt: 0.6 } },
});
rooms.add({ id: 's1', area: 'studio', type: 'delta', delta: 3, at: 10 });
const reading = rooms.snapshot('studio', 10);
if (reading.level !== 'crowded') throw Error('Expected a studio warning');
```

## API and limits

`createOccupancy`

Use non-negative integer milliseconds for timestamps and durations. Use add with a unique id. Exact replays return false. snapshot(area, asOf) is inclusive and all returns per-area totals. Configure areas, crowdedAt and staleAfterMs. Count anonymous deltas separately from named guests to avoid double counting. Underflows clamp to zero and raise an anomaly. Retain one bounded session in memory and rotate at a verified empty baseline. Treat uncertainty as a prompt to check the real headcount.

| Setting | Behavior |
|---|---|
| `crowdedAt` | Fraction of capacity that starts a warning. Defaults to 0.85. |
| `staleAfterMs` | Flag older open visits without removing those people from the count. |
| `areas` | Each override supplies its own capacity and optional thresholds. |

## Development

Run the following from a clean checkout.

```sh
npm ci
npm test
npm run check:examples
npm run example
npm pack --dry-run
```

The [playground](docs/index.html) bundles the library and the [main example](example/main.ts). Run `npm run build` after edits. See [contributing](CONTRIBUTING.md) for test and privacy guidelines.

The generated TypeScript declarations include usage examples. CI type-checks the examples and executes both sample programs.
