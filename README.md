# vivia. 表現と操作の見本帳

[見本帳を開く](https://yamaguchiyoshito.github.io/vivia-component-catalog/?path=/story/vivia--overview)　｜　[全作例の一覧](docs/inventory.md)　｜　[製品の更新手順](docs/products.md)　｜　[共通UIの新旧比較](https://yamaguchiyoshito.github.io/vivia-component-catalog/verification/)

**「画面」から、使われている部品と表現をたどる。** 見本帳で製品を選ぶか、分類内で「雨景」「光」「抜粋」などを検索する。Storybook には7分類54作例と、見本帳・配布版の比較を合わせた56件がある。以前の8件の URL は引き続き有効。

| 分類 | 件数 | 例 |
|---|---:|---|
| 01 基礎 | 3 | [余白・形](https://yamaguchiyoshito.github.io/vivia-component-catalog/?path=/story/vivia--tokens)、文字、時間 |
| 02 操作部品 | 3 | [ボタンとアイコン](https://yamaguchiyoshito.github.io/vivia-component-catalog/?path=/story/vivia--controls)、入力、全画面 |
| 03 構成部品 | 7 | [雨景の焦点](https://yamaguchiyoshito.github.io/vivia-component-catalog/?path=/story/level-3--depth)、光の停止、図の除外 |
| 04 操作パターン | 4 | [必要なときに開く](https://yamaguchiyoshito.github.io/vivia-component-catalog/?path=/story/level-4--progress) などの対比 |
| 05 表現 | 7 | [光と雨](https://yamaguchiyoshito.github.io/vivia-component-catalog/?path=/story/level-5--weather)、霧と遠近、波紋と引き波 |
| 06 画面 | 25 | [LP 3場面](https://yamaguchiyoshito.github.io/vivia-component-catalog/?path=/story/screen-lp--cover)、[Reader 18体験](https://yamaguchiyoshito.github.io/vivia-component-catalog/?path=/story/screen-reader--rain)、[App](https://yamaguchiyoshito.github.io/vivia-component-catalog/?path=/story/screen-app--app-review) と [Capture](https://yamaguchiyoshito.github.io/vivia-component-catalog/?path=/story/screen-capture--capture-preview) の合成例各2件 |
| 07 体験の流れ | 5 | [表紙から一節へ](https://yamaguchiyoshito.github.io/vivia-component-catalog/?path=/story/level-7--read)、保留と再開、転記前の確認 |

## 見本と公開画面の使い分け

- 各製品が `catalog/stories` ブランチで作例の名前、構成部品、表現、操作の説明を管理する。実装本体と製品データは各製品に残す。Catalog は複数の製品を比較できるように操作例を実装する。掲載自体は部品を共通化する判断を伴わない。
- 画面の初期表示は手元で動く見本。LP は固定コミットの写真・シンボル・ライセンスを使用する。Reader は合成した短文や件数を使う。体験の流れは作例を順番に切り替え、入力・選択・記事を次の作例に引き渡さない。
- LP・Reader の「公開画面を見る」でのみ、公開サイトを sandbox 付きのフレームに読み込む。公開中の版は見本の参照版と異なる場合がある。外部画像やフォーカスなど、埋め込みで制約がある機能は「別タブで開く」で確認する。公開先の内容は Catalog の配布物や検証画像には保存しない。
- App と Capture は架空の操作例のみ。アカウント、記録、実装、認証情報は読み込まない。アプリへの保存・転記・インストールは行わない。
- 製品の更新は[照合とレビュー](docs/products.md)を経て反映する。公開2製品の対象ファイルを毎日照合する。非公開製品の確認は製品担当のローカルで実施し、公開 CI からは接続しない。

## 共通UIの回帰検査

[vivia-ui](https://github.com/yamaguchiyoshito/vivia-ui) の配布物を使い、昼・夜と配布版を切り替えて比較する。以下の6作例を対象に旧版との差分を判定する。製品の操作例は個別の振る舞いとリンク、表示幅、通信の有無を別に検査する。

| 作例 | 確認できること |
| --- | --- |
| 余白と形 | CSS 変数44件の実値、間隔、角丸、操作領域 |
| 文字と長文 | 読む・探す・観察するための文字設定、長い英数字と日本語の折り返し |
| ボタンとアイコン | 再生と停止、読み上げ名、無効化、フォーカス、7種類のアイコン |
| 入力と選択 | 見出しと表示先の変更、反映、リセット。入力内容は送信しない |
| 時計と動き | 再生、一時停止、リセット、動きの抑制時に時計だけを進める操作 |
| 全画面表示 | 全画面と代替ダイアログ、Esc による解除、フォーカスの復帰 |

## 配布と責務

初回は公開済みの v0.3.0 と v0.2.0 を比較する。UI 本体の実装は vivia-ui が管理する。カタログ内の文章、川辺の風景、フォームの値は検証用に作成した。Reader の記事、Capture の保存内容、認証情報は使わない。製品と vivia-ui はカタログに依存しない。

- [ui.lock.json](ui.lock.json) で現行版と前版それぞれの版、コミット、配布ファイルの SHA-256 を固定する。
- [materialize](tools/materialize.mjs) が GitHub Releases から両版を取得する。固定コミットのマニフェスト、配布版、ファイル名、サイズ、SHA-256 を照合し、全件の検証後に CSS と JS だけを一括で配置する。
- 生成先の public/ui/ は Git 管理外。閲覧時は公開サイト内の検証済みファイルを読み込む。前版に存在しない操作部品は利用不可と表示する。
- [ワークフロー](.github/workflows/catalog.yml) が PR と main で確認し、main の成功時だけ GitHub Pages に公開する。手動実行も可能。

## ローカル再現

Node.js 22.12 以上、npm、日本語フォントが必要。

```sh
npm ci
npm run materialize
npm run products
npx playwright install --with-deps --only-shell chromium
npm test
npm run build
npm run previews
npm run verify
```

作例の定義を変更したら `npm run stories` で Storybook の登録と一覧を再生成する。`npm run previews` は合成例だけを Chromium で撮影し、一覧用の画像を作る。開発サーバーの一覧では代わりに文字を表示する。

開発中は取得後に `npm run storybook` で起動する。開発画面の比較リンクは公開中の結果を指す。手元の結果は検証後に `evidence/index.html` で確認できる。公開版全体の確認には `python3 -m http.server 6007 -d storybook-static` を使う。

## 更新と判定

1. UI の候補版を固定タグ（例 `v0.4.0-rc.1`）で配布する。カタログの更新 PR で従来の current を previous に移し、候補版の正確な版、コミット、全ファイルのハッシュを current に記入する。UI の仕様を変更する場合は対応する作例と試験も更新する。
2. Chromium で 390px・1440px × 昼・夜 × 7通りを撮影する。時計は 12.5 秒で固定。通常と動きの抑制の両方を含め、全画面の作例は展開後に撮影する。新旧の共通部分は RGBA の全画素を比較する。前版にない部品は新規と記録し、操作試験と目視確認を行う。
3. 未確認の差が1画素でもあれば公開を止める。Actions の visual-report（14日保存）を展開して index.html で新旧画像と差分を確認する。意図した差だけを [visual-approvals.json](visual-approvals.json) に記録する。キーは report.json の行の id、値は同じ行の previous と current の画像ハッシュを持つオブジェクト。画像の片方が変わると承認は失効する。PR で理由と対象をレビューする。
4. 確認後に vivia-ui 側で正式版を発行し、正式版でも同じ比較を通す。カタログは正式版の発行や製品の更新を自動実行しない。

## 切り戻し

作例だけを前版で確認するには版選択で「前版」を選ぶ。[時計の前版を直接開く](https://yamaguchiyoshito.github.io/vivia-component-catalog/iframe.html?viewMode=story&id=vivia--motion&edition=previous)。候補版の検証に失敗した場合、公開済みのサイトはそのまま残る。更新後に問題が判明した場合はカタログの更新コミットを `git revert <commit>` で戻し、直前の固定版・作例・承認記録をまとめて復元して再検証する。Reader、Capture、vivia-ui の変更は不要。
