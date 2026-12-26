# Occupancy Engine example

入退場の記録から、指定した時刻に各エリアにいた人数と定員に対する割合を計算します。退場漏れの可能性がある記録も確認できます。

イベント開始から45分後の在場人数は53人で、あと22人入れます。デモで集計時刻を60分より後にすると、退場記録がない人が確認の対象になります。記録上の人数には引き続き含まれます。

Node.js 22以上でリポジトリ直下から `npm ci && npm run example` を実行します。別のESMアプリでは[日本語ガイド](../README.ja.md)に従ってGitタグから導入し、[main.ts](main.ts)をコピーしてTypeScriptのNodeNextモードで型検査します。[デモ](../docs/index.html)でも同じ計算を試せます。

## English

Reconstruct headcounts and capacity use at a given time. Flag long visits that may have a missing exit.

At 45 minutes into the event, 53 people are inside and 22 places are free. In the demo, move the clock past minute 60. The first badge is flagged for review but stays in the recorded count.

Run `npm ci && npm run example` from the repository root with Node 22+.
For a separate ESM app, copy main.ts into your app and install this library from the Git tag in the main README. Type-check with TypeScript in NodeNext mode. The playground runs the same calculation.

## Give a small room an earlier warning

See [custom.ts](custom.ts) for the integration check. 小部屋だけ混雑判定を早める例です。
