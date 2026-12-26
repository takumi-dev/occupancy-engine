# Occupancy Engine

Occupancy Engine answers two questions from entry and exit logs. How many people were inside at a given time, and when was it busiest? Combine individual badge scans and anonymous group counts by area in TypeScript.

[Interactive demo](https://takumi-dev.github.io/occupancy-engine/) · [Use cases](#who-can-use-it) · [Quick start](#quick-start) · [Examples](example/) · [API](src/index.ts) · [日本語](README.ja.md) · [MIT](LICENSE)

![Interactive demo with sample data](docs/demo.png)

## Example · How much room is left after a tour bus arrives?

Mira enters a 75-person hall at 09:00. A group of 62 arrives at 09:10 and ten people from the group leave at 09:30.

![The hall peaks at 63 at 09:10. Both later counts are 53, with one visit flagged at 10:05.](docs/headcount.png)

At 09:45 the log shows **53 inside and 22 places free**. By 10:05 Mira has been inside for 65 minutes, past the 60-minute review threshold. With no recorded exit, the count stays at 53 and `unresolvedVisits` rises to one.

In the [demo](https://takumi-dev.github.io/occupancy-engine/), select **Compare minutes 45 and 65**. Watch the review count change while the headcount stays the same.

Save [docs/index.html](docs/index.html) to try it offline. Select **Copy code** to get the TypeScript example with your settings.

## Who can use it?

| Who | Use case |
|---|---|
| Municipal facilities | Find peak times and headcounts for each community center room. |
| Event organizers | Combine group arrivals and individual scans to estimate hall capacity left. |
| Amusement parks | Use different crowding thresholds for each zone on a visitor display. |
| Retail teams | Use anonymous door counts to identify busy trading hours. |
| Coworking spaces | Flag unusually long visits for the front desk to check. |

## Install

Use an ESM project with Git and Node.js 22+. The Git install runs the TypeScript build. There are no runtime dependencies.

```sh
npm install github:takumi-dev/occupancy-engine#v0.1.0
```

To try it without installing anything, open [docs/index.html](docs/index.html) locally in a browser.

To install from a checkout, run `npm ci` and `npm pack` in the repository. In your app, run `npm install /path/to/occupancy-engine-0.1.0.tgz`.

## Quick start

**Record changes with `add` → choose a time with `snapshot` → show headcount, free places and crowd level**

Combine a badge scan with anonymous group counts. Show current occupancy, remaining places and crowd level.

Save the code as `example.mts` in your app and run `node example.mts` with Node.js 22.18 or later. The final `// =>` shows the expected output.

```ts
import { createOccupancy } from 'occupancy-engine';

// 1. Set the group size, capacity and minutes since opening.
const arriving = 62;
const capacity = 75;
const minute = 45;

// 2. Start at 09:00. Each minute is 60,000 ms. Flag visits longer than an hour.
const opens = Date.parse('2027-04-05T09:00:00+09:00');
const counter = createOccupancy({ capacity, staleAfterMs: 60 * 60000 });

// 3. One badge enters at 09:00. id identifies the event and person identifies the visitor.
counter.add({ id: 'scan-21', at: opens, type: 'in', person: 'Mira' });

// Record anonymous group changes. Add 62 at 09:10 and subtract 10 at 09:30.
counter.add({ id: 'bus-1', at: opens + 10 * 60000, type: 'delta', delta: arriving });
counter.add({ id: 'exit-1', at: opens + 30 * 60000, type: 'delta', delta: -10 });

// 4. Events without an area belong to main. Count events through the requested time.
const result = counter.snapshot('main', opens + minute * 60000);

// Clamp free places at zero. The level still reports an overflow.
const available = Math.max(0, capacity - result.recordedOccupancy);
console.log(result.recordedOccupancy, available, result.level); // => 53 22 available
```

| Setting or value | How to read the result |
|---|---|
| `minute = 5` | Only Mira has entered by 09:05. The output is `1 74 available`. |
| `minute = 10` | The 09:10 arrival counts immediately. The output is `63 12 available`. |
| `minute = 45` | 63 − 10 leaves 53 people and 22 free places. About 71% is below the 85% crowding threshold. |
| `minute = 65` | The output stays `53 22 available`, but `result.unresolvedVisits` is 1 and `result.uncertain` is `true`. |

Check `result.uncertain` to display a review notice beside the count. When Mira leaves, record `type: 'out'` with a new `id` and the same `person`. An anonymous decrement would leave her visit open.

## Give a small room an earlier warning

```ts
import { createOccupancy } from 'occupancy-engine';
const rooms = createOccupancy({
  capacity: 20,
  // Override only the studio. Three of five places trigger the warning.
  areas: { studio: { capacity: 5, crowdedAt: 0.6 } },
});
rooms.add({ id: 's1', area: 'studio', type: 'delta', delta: 3, at: 10 });
const reading = rooms.snapshot('studio', 10);
if (reading.level !== 'crowded') throw Error('Expected a studio warning');
```

## Check stale visits

Crossing `staleAfterMs` leaves the guest in the count and flags one visit in `unresolvedVisits`. Inconsistent records (`anomalies`) also set `uncertain`.

Use `snapshot(area, time)` for one area or `all(time)` for all areas. `level` is `available`, `crowded`, `full` or `over`. `averageStayMs` covers completed visits and is null until one completes.

`ratio` is occupancy divided by capacity. `peak` is the highest count and `peakAt` its first occurrence. `overflows` counts crossings from at or below capacity to above it. Record an exit with a new event ID and `type: 'out'`. For anonymous changes use a signed count, e.g. `{ id: 'count-1', type: 'delta', delta: 3, at: 0, area: 'hall' }`.

Save the following block as `example.mts` in your app and run `node example.mts` with Node.js 22.18 or later. The last comment shows the expected output.

```ts
import { createOccupancy } from 'occupancy-engine';

const counter = createOccupancy({ capacity: 2, staleAfterMs: 10 });
counter.add({ id: '1', person: 'A', type: 'in', at: 0, area: 'hall' });

// At 11 ms the visit is past the 10 ms threshold and still counted.
const view = counter.snapshot('hall', 11);
console.log(view.recordedOccupancy, view.unresolvedVisits, view.uncertain); // => 1 1 true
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
