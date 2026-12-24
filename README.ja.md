# Occupancy Engine

遅延到着や退場漏れを考慮して現在・過去の在場人数を集計します。

[デモを試す](https://takumi-dev.github.io/occupancy-engine/) · [英語版とAPI](README.md) · [サンプル](example/) · [MIT](LICENSE)

## 使い方

時刻を60分より先に進めると、退場がない記録を要確認と表示します。時刻の古いデータが後から届いた場合は該当エリアだけを再計算します。

初期値での結果は「定員75人、記録上53人、最大63人」です。

`docs/index.html` はブラウザだけで試せます。アプリに組み込む場合はGitとNode.js 22以上を用意し、ESMのプロジェクトで次を実行してください。

```sh
npm install github:takumi-dev/occupancy-engine#v0.1.0
```

## 小部屋だけ混雑判定を早める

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

同じ来場者を個人別集計と匿名集計に二重計上しないでください。記録が欠けたときは現場確認が必要です。

リポジトリ直下で `npm ci`、`npm test`、`npm run example` の順に実行すると基本例と応用例を確認できます。
