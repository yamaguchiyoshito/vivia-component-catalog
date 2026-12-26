# 製品の変更を見本帳に反映する

製品担当は画面の掲載定義、Catalog 担当は見本の実装と検証を保守する。製品の新しい版が出ても見本帳の固定版は自動で切り替わらない。製品のソースを実行したり、利用者のデータを取り込んだりする工程はない。

| 製品 | 掲載定義 | 変更を調べる範囲 |
|---|---|---|
| Reader | [catalog/stories](https://github.com/yamaguchiyoshito/vivia-reader/blob/catalog/stories/catalog/stories.json) | main の体験一覧、各体験の index.js、掲載定義。初版は18体験 |
| LP | [catalog/stories](https://github.com/yamaguchiyoshito/vivia-lp/blob/catalog/stories/catalog/stories.json) | main の HTML、CSS、光の制御、写真2件、シンボル、ライセンス、掲載定義 |
| App・Capture | 公開用に承認済みの架空例だけを手動で取り込む | ローカルの文面と書式。CI から製品へ接続しない |

公開2製品の `main` のコミットを `revision`、`catalog/stories` ブランチのコミットを `stories` として [products.lock.json](../products.lock.json) に記録する。各掲載定義は製品側の `catalog/stories.json` と [data](../src/atlas/data) の該当 JSON がバイト単位で一致する。公開画面へのリンク先は随時変わる。見本は判定時の契約を確認できるよう独立して作成している。

## 変更の検出

[Product story audit](../.github/workflows/products.yml) は毎日 07:21 日本時間に実行予定。Actions から手動実行もできる。読み取り権限で両ブランチの先端と関連ファイルを照合し、変更があればジョブを失敗にする。手元で再現するには Node.js 22 で次を実行する。

```sh
node tools/products.mjs check
node tools/products.mjs audit
```

- `check` はネット接続を使わず、4製品の定義、ID、順序、フィールド、固定値と公開定義の SHA-256 を検査する。
- `audit` は先端のコミットと変更のあったパスを表示する。対象ファイルの内容が同じなら、別の変更で先端が進んでも合格。標準出力の `changes` が空の場合だけ差分なし。通信エラー、改名、画面追加、定義不正などで検査が完了しないときも更新を止める。
- 製品の実装を変えた担当者は必要に応じて自製品の `catalog/stories` ブランチで文面を更新する。検査対象外のファイルや画面の意味の変化は、製品の変更レビューでも確認する。

## 公開版を採用する

1. 変更差分と実画面を確認する。採用する製品の実装と定義について、それぞれ確認済みの40桁のコミット SHA を決める。
2. 例では Reader を更新する。LP の場合は `reader` を `lp` に置き換える。変数は各自が確認済みの値を使用する。

```sh
node tools/products.mjs update reader "$MAIN_SHA" "$STORIES_SHA"
npm run stories
npm test
```

3. 更新対象は固定情報と該当製品の掲載定義。差分に応じて作例の見た目と操作を変更し、関連する試験を追加する。画面 ID、件数、アンカー、実装パス、ブランド原本の変更は自動で受け入れない。判定規則と作例を一緒にレビューする。
4. [Catalog の検証手順](../.github/workflows/catalog.yml) を通し、PR で作例を確認する。正式版の配布と各製品の固定版更新は各製品の管理下にある。

## 公開用に承認済みの架空例

App・Capture は公開可能な説明文のみ取り込む。実データ、利用者を識別できる内容、内部の名前、リポジトリ情報、URL、履歴、元ファイルは含めない。製品担当が内容を目視確認し、承認時のファイルの SHA-256 を別途控える。受け取ったファイルの値をそのまま承認値にしない。

```sh
node tools/products.mjs import app "$APP_FILE" "$APP_APPROVED_SHA256"
node tools/products.mjs import capture "$CAPTURE_FILE" "$CAPTURE_APPROVED_SHA256"
npm run stories
npm test
```

パスと承認値の記録は不要。入力は既存の定義に合わせた UTF-8 の JSON で、2空白インデント、末尾 LF、64 KiB 以下。説明欄は日本語と許可された句読点のみ。自由なキー、タグ、リンク、識別子の埋め込み、未承認のファイルを拒否する。書式検査では日本語の固有名詞や文章の公開可否までは判定できないので、目視確認が必要。

## ビルドと復旧

```sh
node tools/products.mjs materialize
```

固定コミットの内容を取得し、定義と実装の SHA-256、Reader の ID・名称・実装先、LP の画像とライセンスを確認する。取得元が一時的に利用できないときは同じコミットの GitHub Contents API も使い、最大4回まで試みる。確認後に LP の画像3件と NOTICE.txt のみを `public/lp/` にまとめて配置する。製品のコードや記事は配置しない。

保管済みの固定版があれば `node tools/products.mjs materialize --from "$MIRROR"` で同じ照合をオフライン実行できる。ファイルは `$MIRROR/<reader または lp>/<revision>/<sha256 のキー>`、掲載定義は `$MIRROR/<reader または lp>/<stories>/catalog/stories.json` に置く。

照合に失敗した場合は既存の画像と公開版を保つ。既に採用した変更を戻す場合は Catalog 側の更新コミットを差し戻し、固定情報・定義・作例を一緒に復元して再検証する。各製品の公開版やデータを巻き戻す操作は不要。
