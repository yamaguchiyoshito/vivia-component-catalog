# 製品画面を見本帳で開く・更新する

[見本帳](https://yamaguchiyoshito.github.io/vivia-component-catalog/?path=/story/vivia--overview)　｜　[画面と部品の対応表](inventory.md)　｜　[4製品を手元で開く](#local)

各製品が画面の HTML・CSS・描画処理・操作を管理する。見本帳では [表示先の選択](../src/atlas/runtime.js)、説明、比較する画面の組み合わせ、操作手順を管理する。製品のボタンや描画を見本帳の中に作り直さない。

| 製品 | 公開版で表示するもの | 表示と操作を比較する基準 |
|---|---|---|
| LP 3件 | 公開サイトの表紙、読み方、転記の導入 | 固定版の製品ビルドを単独で開いた画面 |
| Reader 18件 | 公開サイトで各体験を開いた画面 | 固定版の製品ビルドで同じ体験を単独で開いた画面 |
| Capture 2件 | 製品の HTML・CSS・JS に架空の下書きとメモリ内の保存先を組み合わせた画面 | 製品のデータベース実装に同じ架空の下書きを用意したプレビュー画面 |
| App 2件 | 手元で開く手順 | ローカル版でのみ、製品サーバーで確認と閲覧許可を経て開いた手帖と比較 |

LP と Reader は公開先を初めからフレームに表示する。「公開サイト」で別タブからも開ける。公開先の更新はそのまま反映される。一覧の画像と検査結果は固定版の撮影時点のもので、公開中の版と異なる場合がある。

<a id="local"></a>

## 4製品を手元で開く

非公開の作業台帳を利用できる人向けの手順。Git、Node.js 22.12 以上の22系、npm、日本語フォント、Chromium の実行環境を用意する。Git から HTTPS で4製品と見本帳を読み取れることを確認する。初回はネット接続が必要。

**初回**は作業台帳のルートで、空の親ディレクトリを指定する。未作成のディレクトリも指定できる。

```sh
node tools/prepare-catalog.mjs ~/vivia-catalog-local
```

- 引数を省くと作業台帳の親ディレクトリを使う。不足している作業コピーだけを取得する。同名の作業コピーがある場合は固定版、変更、未追跡ファイル、Git の無視対象を照合する。不一致なら別の空の親ディレクトリでやり直す。
- 依存パッケージと公開資産を取得し、見本帳と製品の画面を準備する。端末に表示されたループバックの URL を同じ端末のブラウザで開く。終了は Ctrl+C。

**再起動**は作業台帳のルートから同じ親ディレクトリを指定する。

```sh
node tools/catalog.mjs serve ~/vivia-catalog-local
```

**全25件の比較**を実行する場合は次のコマンドを使う。

```sh
node tools/catalog.mjs verify ~/vivia-catalog-local
```

App の2件は同じ手帖を開き、操作を分けて試す。手元の見本帳は読み取りと閲覧許可の API にテスト用応答を返す。画面を描画する10ファイルは製品からそのまま読み込み、製品に付属する架空の記録だけを使う。

| 操作 | 確認すること |
|---|---|
| 時点比較 | 10日を選び、記録を開いてから20日に切り替える。候補が3件から4件へ増え、過去の画面では判断できないことを確認する |
| 保留と再開 | 最新の画面で候補を選び、保留・絞り込み・再開・承認・見直しを試す |

App のコード、記録、操作中の判断、検査画像を公開用の配布物に含めない。

## 画面と挙動の判定

[比較試験](../tests/parity.mjs) は単独表示と見本帳の「画面のみ」を同じ条件で開く。製品の操作後に状態を検査し、初期表示と操作後の画像をそれぞれ画素単位で比較する。例えば Reader の雨景では「前景」を選択し、Capture では図の除外や引用の選び直しを試す。

- 対象サイズは 390×844px と 1440×900px。公開対象23件では92比較、手元の4製品25件では100比較になる。
- Chromium の動きを減らす設定を使い、Reader の時刻・乱数と Capture の時刻を揃える。Reader の外部記事サムネイルへの通信は検査時に遮断する。
- 初期表示または操作後に画素差があれば不合格。操作しても画面が変わらない場合も検査が失敗する。公開対象の比較結果は `evidence/product-parity.json` に記録する。
- 通常の動きの速さ、他のブラウザ、拡張機能の権限や外部サービスへの転記完了までは判定しない。共通UIの新旧版を比べる28件は[別の検査](../README.md#共通uiの回帰検査)である。

## LP と Reader の更新

[固定情報](../products.lock.json) には製品の実装を `revision`、掲載定義を `stories` として記録する。各製品の `catalog/stories` ブランチにある `catalog/stories.json` と [見本帳側の定義](../src/atlas/data) をバイト単位で照合する。

| 掲載定義 | 日次検査の対象 |
|---|---|
| [Reader](https://github.com/yamaguchiyoshito/vivia-reader/blob/catalog/stories/catalog/stories.json) | 体験一覧、各体験の入口、掲載定義 |
| [LP](https://github.com/yamaguchiyoshito/vivia-lp/blob/catalog/stories/catalog/stories.json) | HTML、CSS、光の制御、写真2件、シンボル、ライセンス、掲載定義 |

[Product story audit](../.github/workflows/products.yml) は毎日 07:21 日本時間に実行予定。手動実行もできる。読み取り専用で差分を報告し、固定版の採用はレビューを経て行う。以下のコマンドは見本帳のルートから実行する。

```sh
node tools/products.mjs check
node tools/products.mjs audit
```

`check` は4製品の定義と固定情報をオフラインで検査する。`audit` は LP と Reader の対象ファイルを各ブランチの先端と照合する。`changes` が空でも、未登録の実装や画面の意味が変わっていないかは製品側の変更レビューで確認する。

1. 製品の変更点と実画面を確認する。必要に応じて製品側の掲載定義を更新する。
2. 確認した実装と定義の40桁のコミット SHA を使って固定版を更新する。下の例は Reader 用。LP の場合は `reader` を `lp` に置き換える。
3. 新しい固定版を取得し、[公開版の検証手順](../README.md#公開対象の3製品を手元で検査する)を実行する。製品の表示や操作が変わった場合は、説明と操作試験を製品に合わせて更新する。

```sh
node tools/products.mjs update reader "$MAIN_SHA" "$STORIES_SHA"
npm run stories
npm test
```

`npm run products` は固定版の定義・実装・画像などを照合し、LP の画像3件とライセンスを `public/lp/` に置く。保管した入力を使う場合は `node tools/products.mjs materialize --from "$MIRROR"` でこの照合だけをオフライン実行できる。配置先は `$MIRROR/<reader または lp>/<revision>/<sha256 のキー>` と `$MIRROR/<reader または lp>/<stories>/catalog/stories.json`。

`npm run sites` は [製品のビルド手順](../tools/sites.mjs) を使う。`.products/reader` と `.products/lp` の固定版から `.sites/reader` と `.sites/lp` を用意し、検査用に開く。LP と Reader のビルド全体を公開用の見本帳に複製する必要はない。

## Capture の更新

[製品から取り込む11ファイル](../vendor/capture/extension) を [検証済みの SHA-256](../tools/capture-runtime.mjs) と照合する。このうち HTML・CSS・JS の10ファイルを変更せずに配布する。残る `db.js` は比較用の原本。見本帳ではその読み込み位置にテスト用のデータと API を提供する。図の除外・復元、引用の選択、保存前の入力検査には製品側の処理が使われる。

更新するときは原本の差分、必要なファイルの増減、公開できる範囲を確認する。変更を承認したファイルとその固定値を一緒に更新し、製品と見本帳の比較を再実行する。実際の下書き、認証情報、外部サービスの接続先設定は取り込まない。

## App と Capture の説明文を更新する

公開可能と確認した掲載定義を取り込む。ファイルの SHA-256 は別途確認した値を使う。下記のコマンドは説明文を更新するもので、画面のコードを変更しない。

```sh
node tools/products.mjs import app "$APP_FILE" "$APP_APPROVED_SHA256"
node tools/products.mjs import capture "$CAPTURE_FILE" "$CAPTURE_APPROVED_SHA256"
npm run stories
npm test
```

定義は UTF-8 の JSON、2空白インデント、末尾 LF、64 KiB 以下。書式検査に加え、公開する説明に個人情報・非公開の URL・履歴などが含まれないことを目視で確認する。

## 復旧

問題のある見本帳の更新コミットを差し戻し、固定情報・掲載定義・取り込んだファイルと試験を一緒に復元する。検査とビルドをやり直す。LP と Reader の公開先の変更は製品側で管理するため、見本帳を差し戻しても公開先の表示は変わらない。
