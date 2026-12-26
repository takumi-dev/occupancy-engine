# Occupancy Engine

「今、何人いる？」「一番混んだのは何時？」を入退場記録から調べるTypeScriptライブラリです。個人の入館証と、団体の人数だけを記録したデータを組み合わせて、エリアごとに集計できます。

[デモを試す](https://takumi-dev.github.io/occupancy-engine/?lang=ja) · [利用者と活用例](#利用者と活用例) · [使い方](#基本の使い方) · [English](README.md) · [API](src/index.ts) · [サンプル](example/) · [MIT](LICENSE)

![サンプルデータによる操作デモ](docs/demo-ja.png)

## 使用例　バスで団体が到着したホールに、あと何人入れる？

定員75人のホールに、9時にMiraさんが入場。9時10分に団体62人が加わり、9時30分に団体のうち10人が退場しました。

![9時10分に最多の63人。9時45分と10時05分はどちらも53人で、10時05分には1人が要確認。](docs/headcount.ja.png)

9時45分の記録では **53人が在場、空きは22人分** です。10時05分にはMiraさんの入場から65分が経ち、確認の目安にした60分を超えます。退場記録がないため人数は53人のまま、`unresolvedVisits` が1になります。

[デモ](https://takumi-dev.github.io/occupancy-engine/?lang=ja)で「45分後と65分後を比較」を押してください。人数が変わらなくても、退場漏れを確認する必要があることが分かります。

[docs/index.html](docs/index.html) を保存するとオフラインでも試せます。設定に合わせて変わるサンプルは「コードをコピー」で取得できます。

## 利用者と活用例

| 利用者 | 活用例 |
|---|---|
| 自治体の施設管理者 | 公民館の部屋ごとに、利用が集中した時刻と最多人数を調べる。 |
| イベント会社 | 団体受付の人数と個別の入場記録から展示ホールの空きを見積もる。 |
| アミューズメント施設 | エリアごとに定員と混雑の目安を設定し、案内表示を切り替える。 |
| 小売店 | 出入口の人数カウンターから、売り場が混み合う時間帯を調べる。 |
| シェアオフィス運営者 | 長時間退室記録がない利用者を抽出し、受付で確認する。 |

## 導入

Gitからの導入時にTypeScriptをビルドします。実行時の外部依存はありません。アプリに組み込む場合はGitとNode.js 22以上を用意し、ESMのプロジェクトで次を実行してください。

```sh
npm install github:takumi-dev/occupancy-engine#v0.1.0
```

手元のソースから使う場合は、リポジトリ直下で `npm ci`、`npm pack` の順に実行します。アプリのフォルダで `npm install /path/to/occupancy-engine-0.1.0.tgz` を実行してください。

## 基本の使い方

**入退場を `add` で記録 → `snapshot` で時刻を指定 → 在場人数・空き・混雑状況を表示**

受付で入館証を使った1人と、人数だけを数えた団体を合算します。表示するのは在場人数、残りの定員、混雑状況です。

導入先のアプリで、次のコードを `example.mts` に保存し、Node.js 22.18以降で `node example.mts` を実行してください。末尾の `// =>` が期待する出力です。

```ts
import { createOccupancy } from 'occupancy-engine';

// 1. 団体の人数、定員、開館から何分後を調べるかを決める。
const arriving = 62;
const capacity = 75;
const minute = 45;

// 2. 9時を基準にする。1分は60,000ミリ秒。60分を超えた滞在を要確認にする。
const opens = Date.parse('2027-04-05T09:00:00+09:00');
const counter = createOccupancy({ capacity, staleAfterMs: 60 * 60000 });

// 3. 9時に1人が入場。id は記録、person は入館証の持ち主を識別する。
counter.add({ id: 'scan-21', at: opens, type: 'in', person: 'Mira' });

// 団体は人数だけを記録する。9時10分に62人増え、9時30分に10人減る。
counter.add({ id: 'bus-1', at: opens + 10 * 60000, type: 'delta', delta: arriving });
counter.add({ id: 'exit-1', at: opens + 30 * 60000, type: 'delta', delta: -10 });

// 4. area を省略した記録は main に入る。指定時刻までの記録を集計する。
const result = counter.snapshot('main', opens + minute * 60000);

// 定員を超えた場合も表示上の空きは0人分まで。超過は level で分かる。
const available = Math.max(0, capacity - result.recordedOccupancy);
console.log(result.recordedOccupancy, available, result.level); // => 53 22 available
```

| 条件・確認箇所 | 結果の読み方 |
|---|---|
| `minute = 5` | 9時05分はMiraさんだけ。団体はまだ到着していないので `1 74 available`。 |
| `minute = 10` | 9時10分ちょうどの記録も含めて1＋62＝63人。`63 12 available`。 |
| `minute = 45` | `53 22 available` は、在場53人（63−10）、空き22人分（75−53）、混雑の目安85%未満という意味です。 |
| `minute = 65` | 出力は `53 22 available` のままですが、`result.unresolvedVisits` は1、`result.uncertain` は `true` です。 |

受付画面では `result.uncertain` も確認し、該当するときは人数の横に「要確認」と表示できます。Miraさんが帰ったら、新しい `id` と同じ `person` で `type: 'out'` を記録します。人数だけを1人減らすと、本人の滞在記録が閉じません。

## 小部屋だけ混雑判定を早める

```ts
import { createOccupancy } from 'occupancy-engine';
const rooms = createOccupancy({
  capacity: 20,
  // studio だけ定員5人、3人以上で混雑とする。
  areas: { studio: { capacity: 5, crowdedAt: 0.6 } },
});
rooms.add({ id: 's1', area: 'studio', type: 'delta', delta: 3, at: 10 });
const reading = rooms.snapshot('studio', 10);
if (reading.level !== 'crowded') throw Error('スタジオの混雑警告が出ていません');
```

## 退場記録がない人を確認する

`staleAfterMs` を過ぎても自動で退場扱いにはなりません。次の例では1人が在場したまま、確認が必要な人数 `unresolvedVisits` が1になります。記録に矛盾（`anomalies`）がある場合も `uncertain` は真になります。

`snapshot(場所, 時刻)` で1か所、`all(時刻)` で各エリアを確認します。`level` は空きあり（`available`）、混雑（`crowded`）、満員（`full`）、定員超過（`over`）のいずれかです。`averageStayMs` は退場済みの人の平均で、該当者がいないときは `null` です。

`ratio` は在場人数を定員で割った値です。`peak` は最多人数、`peakAt` はその人数に初めて達した時刻です。`overflows` は定員以下から超過に変わった回数です。同じ人の退場は別のIDで `type: 'out'` として記録します。人数だけが分かる場合は `{ id: 'count-1', type: 'delta', delta: 3, at: 0, area: 'hall' }` のように増減を渡します。

次の例をアプリのフォルダに `example.mts` として保存し、Node.js 22.18以降で `node example.mts` を実行すると、末尾のコメントと同じ結果になります。

```ts
import { createOccupancy } from 'occupancy-engine';

const counter = createOccupancy({ capacity: 2, staleAfterMs: 10 });
counter.add({ id: '1', person: 'A', type: 'in', at: 0, area: 'hall' });

// 入場から11ミリ秒。10ミリ秒の確認期限を過ぎても人数には残る。
const view = counter.snapshot('hall', 11);
console.log(view.recordedOccupancy, view.unresolvedVisits, view.uncertain); // => 1 1 true
```

## APIと制約

`createOccupancy`

時刻と所要時間は0以上の整数（ミリ秒）で指定します。一意な `id` を付けて `add` に渡します。同一記録の再送時はfalseを返します。`snapshot(area, asOf)` は指定時刻を含み、`all` はエリアごとの合計を返します。匿名の増減と個人別の記録を二重計上しないでください。人数が負になる場合は0に補正し、異常を記録します。

メモリには期間を区切って記録を保持し、無人を確認した時点で新しい集計に切り替えます。不確かな場合は現場で人数を確認してください。

| 設定 | 動作 |
|---|---|
| `crowdedAt` | 混雑の警告を始める定員比。既定は0.85。 |
| `staleAfterMs` | 長時間退場していない人を人数に残したまま要確認にします。 |
| `areas` | エリアごとに定員と任意のしきい値を指定。 |

## 開発と動作確認

リポジトリ直下で実行します。

```sh
npm ci
npm test
npm run check:examples
npm run example
npm pack --dry-run
```

[デモ](docs/index.html)にはライブラリと[基本例](example/main.ts)が含まれます。変更後は `npm run build` で再生成してください。生成されるTypeScriptの型宣言にも使用例が含まれます。CIで使用例の型検査と基本例・応用例の実行を行います。[開発ガイド](CONTRIBUTING.md)にテストと個人情報の取り扱いをまとめています。
