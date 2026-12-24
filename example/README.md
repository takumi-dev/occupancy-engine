# Occupancy Engine example

Run `npm ci && npm run example` from the repository root with Node 22+.
For a separate ESM app, copy main.ts into your app and install this library from the Git tag in the main README. Type-check with TypeScript in NodeNext mode. The playground runs the same calculation.

Drag the clock past minute 60. A badge with no exit becomes stale and remains in the recorded count. A delayed arrival batch is replayed before the exit.

時刻を60分より先に進めると、退場がない記録を要確認と表示します。時刻の古いデータが後から届いた場合は該当エリアだけを再計算します。

## Give a small room an earlier warning

See [custom.ts](custom.ts) for the integration check. 小部屋だけ混雑判定を早める例です。
