# vivia. 表現と操作の見本帳

[見本帳を開く](https://yamaguchiyoshito.github.io/vivia-component-catalog/?path=/story/vivia--overview)　｜　[全作例の一覧](docs/inventory.md)　｜　[製品の更新手順](docs/products.md)　｜　[共通UIの新旧比較](https://yamaguchiyoshito.github.io/vivia-component-catalog/verification/)

**公開版で23件、[ローカル版](docs/products.md#local)で全25件を製品のUIで試せる。** 見本帳で製品を選ぶか、分類内で「雨景」「光」「抜粋」などを検索する。Storybook には7分類54作例と、見本帳・配布版の比較を合わせた56件がある。以前の8件の URL は引き続き有効。

| 分類 | 件数 | 例 |
|---|---:|---|
| 01 基礎 | 3 | [余白・形](https://yamaguchiyoshito.github.io/vivia-component-catalog/?path=/story/vivia--tokens)、文字、時間 |
| 02 操作部品 | 3 | [ボタンとアイコン](https://yamaguchiyoshito.github.io/vivia-component-catalog/?path=/story/vivia--controls)、入力、全画面 |
| 03 構成部品 | 7 | [雨景の焦点](https://yamaguchiyoshito.github.io/vivia-component-catalog/?path=/story/level-3--depth)、光の停止、図の除外 |
| 04 操作パターン | 4 | [必要なときに開く](https://yamaguchiyoshito.github.io/vivia-component-catalog/?path=/story/level-4--progress) などの対比 |
| 05 表現 | 7 | [光と雨](https://yamaguchiyoshito.github.io/vivia-component-catalog/?path=/story/level-5--weather)、霧と遠近、波紋と引き波 |
| 06 画面 | 25 | [LP 3場面](https://yamaguchiyoshito.github.io/vivia-component-catalog/?path=/story/screen-lp--cover)、[Reader 18体験](https://yamaguchiyoshito.github.io/vivia-component-catalog/?path=/story/screen-reader--rain)、[Capture 2画面](https://yamaguchiyoshito.github.io/vivia-component-catalog/?path=/story/screen-capture--capture-preview)、[App 2操作](docs/products.md#local) |
| 07 体験の流れ | 5 | [表紙から一節へ](https://yamaguchiyoshito.github.io/vivia-component-catalog/?path=/story/level-7--read)、保留と再開、転記前の確認 |

## 製品画面を試す

| 製品 | 公開版で開くもの | 試す操作 |
|---|---|---|
| LP | [公開中のLP](https://yamaguchiyoshito.github.io/vivia-lp/) を各節の位置で表示 | 表紙の光を止める。転記ツールの導入手順を開く |
| Reader | [公開中のReader](https://yamaguchiyoshito.github.io/vivia-reader/) を各体験の入口から表示 | 雨景で「前景」を選ぶ。発見で次の組に進む |
| Capture | 製品のプレビュー画面に架空の会話・図・読書ノートを渡す | 図を削除して戻す。引用を選び直して転記予定の本文を確かめる |
| App | ローカル版の起動手順を表示 | 手元で関心の手帖を開き、日付別の記録を比べる。候補を保留し、再開する |

「構成部品」は操作する場所を製品画面の中で確かめる。「操作パターン」「表現」は2画面を並べ、「体験の流れ」は各画面を順に開く。手順を切り替えたとき、入力内容や選択結果は次の画面に引き継がない。

- 「画面のみ」で見本帳の説明を隠して表示幅を確保する。LP と Reader は初めから公開先をフレーム内に読み込む。ブラウザのフォーカス制限や表示幅の影響を確認するときは「公開サイト」で直接開く。
- 「見本帳・昼」「見本帳・夜」は見本帳の配色を切り替える。製品画面の配色と動きには各製品の設定が適用される。
- Capture はデータベースと外部APIをテスト用に差し替える。拡張機能をインストールせずに試せる。操作中の変更はメモリ内だけで扱い、外部への保存・転記は行わない。
- App の実装と記録は公開物に含めない。実装を参照できるローカル版でのみ操作できる。

## 表示と操作の一致を検査する

製品を単独で開いた画面と、見本帳の中に表示した同じ画面を比較する。[製品画面の比較結果（JSON）](https://yamaguchiyoshito.github.io/vivia-component-catalog/product-parity.json) で、各画面の操作前後の差分画素数を確認できる。共通UIの新旧版比較は別に判定する。

| 対象 | 条件 | 比較数 |
|---|---|---:|
| 公開対象の製品画面 | 23件 × 2サイズ × 初期表示・操作後 | 92 |
| ローカル版の追加分 | App 2操作 × 2サイズ × 初期表示・操作後 | 8 |
| 共通UIの配布版 | 7条件 × 2サイズ × 昼夜 | 28 |

製品画面の検査では Playwright と Chromium を使い、390×844px と 1440×900px で同じ操作を行う。操作による状態変化と画像の画素差を調べる。動きを減らす設定を有効にし、Reader の時刻や乱数を揃える。通常速度のアニメーション全フレームや、他のブラウザ・実機はこの比較の対象外。

LP と Reader の検査には [products.lock.json](products.lock.json) に固定した製品ビルドを使う。公開サイトが先に更新されると、公開画面と検査時点の内容に差が生じることがある。[製品の更新手順](docs/products.md) に沿って検査対象を更新する。

## 共通UIの回帰検査

[vivia-ui](https://github.com/yamaguchiyoshito/vivia-ui) の配布物を使い、昼・夜と配布版を切り替えて比較する。以下の6作例を対象に旧版との差分を判定する。

| 作例 | 確認できること |
| --- | --- |
| 余白と形 | CSS 変数44件の実値、間隔、角丸、操作領域 |
| 文字と長文 | 読む・探す・観察するための文字設定、長い英数字と日本語の折り返し |
| ボタンとアイコン | 再生と停止、読み上げ名、無効化、フォーカス、7種類のアイコン |
| 入力と選択 | 見出しと表示先の変更、反映、リセット。入力内容は送信しない |
| 時計と動き | 再生、一時停止、リセット、動きの抑制時に時計だけを進める操作 |
| 全画面表示 | 全画面と代替ダイアログ、Esc による解除、フォーカスの復帰 |

## 配布と責務

初回は公開済みの v0.3.0 と v0.2.0 を比較する。UI 本体の実装は vivia-ui が管理する。共通UIの作例に使う文章、川辺の風景、フォームの値は検証用に作成した。製品と vivia-ui はカタログに依存しない。

- [ui.lock.json](ui.lock.json) で現行版と前版それぞれの版、コミット、配布ファイルの SHA-256 を固定する。
- [materialize](tools/materialize.mjs) が GitHub Releases から両版を取得する。固定コミットのマニフェスト、配布版、ファイル名、サイズ、SHA-256 を照合し、全件の検証後に CSS と JS だけを一括で配置する。
- 生成先の public/ui/ は Git 管理外。閲覧時は公開サイト内の検証済みファイルを読み込む。前版に存在しない操作部品は利用不可と表示する。
- [ワークフロー](.github/workflows/catalog.yml) が PR と main で確認し、main の成功時だけ GitHub Pages に公開する。手動実行も可能。

## 公開対象の3製品を手元で検査する

4製品をまとめて使う場合は [ローカル版の起動手順](docs/products.md#local) を使う。以下は公開版の保守用。Git、Node.js 22.12 以上の22系、npm、日本語フォントが必要。新規の作業コピーで見本帳のルートから実行する。

```sh
set -e
npm ci
npm test
npm run materialize
npm run products
mkdir -p .products .sites
for id in lp reader; do
  revision=$(node -p "require('./products.lock.json')['$id'].revision")
  git clone --no-checkout "https://github.com/yamaguchiyoshito/vivia-$id.git" ".products/$id"
  git -C ".products/$id" checkout --detach "$revision"
done
npm run sites
npx playwright install --with-deps --only-shell chromium
npm run build
npm run previews
npm run verify
```

`npm run sites` は LP と Reader の製品ビルドを `.sites/lp` と `.sites/reader` に用意する。`npm run build` で Storybook と Capture の画面を配布用にまとめ、`npm run previews` で公開対象23件の一覧用画像を生成する。作例の定義を変更したら `npm run stories` で登録と一覧を再生成する。

開発中は `npm run storybook` で見本帳を起動する。`npm run verify` で製品の表示・操作と共通UIの配布版を検査する。共通UIの比較結果は `evidence/index.html` で確認できる。

## 共通UIの更新と判定

1. UI の候補版を固定タグ（例 `v0.4.0-rc.1`）で配布する。カタログの更新 PR で従来の current を previous に移し、候補版の正確な版、コミット、全ファイルのハッシュを current に記入する。UI の仕様を変更する場合は対応する作例と試験も更新する。
2. Chromium で 390px・1440px × 昼・夜 × 7通りを撮影する。時計は 12.5 秒で固定。通常と動きの抑制の両方を含め、全画面の作例は展開後に撮影する。新旧の共通部分は RGBA の全画素を比較する。前版にない部品は新規と記録し、操作試験と目視確認を行う。
3. 未確認の差が1画素でもあれば公開を止める。Actions の visual-report（14日保存）を展開して index.html で新旧画像と差分を確認する。意図した差だけを [visual-approvals.json](visual-approvals.json) に記録する。キーは report.json の行の id、値は同じ行の previous と current の画像ハッシュを持つオブジェクト。画像の片方が変わると承認は失効する。PR で理由と対象をレビューする。
4. 確認後に vivia-ui 側で正式版を発行し、正式版でも同じ比較を通す。カタログは正式版の発行や製品の更新を自動実行しない。

## 切り戻し

作例だけを前版で確認するには版選択で「前版」を選ぶ。[時計の前版を直接開く](https://yamaguchiyoshito.github.io/vivia-component-catalog/iframe.html?viewMode=story&id=vivia--motion&edition=previous)。候補版の検証に失敗した場合、公開済みのサイトはそのまま残る。更新後に問題が判明した場合はカタログの更新コミットを `git revert <commit>` で戻し、直前の固定版・作例・承認記録をまとめて復元して再検証する。LP・Reader の公開サイト自体はカタログの差し戻しの影響を受けない。
