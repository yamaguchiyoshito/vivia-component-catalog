// The Storybook mock loader in 10.2.8 emits an origin-rooted script even with Vite base './'.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
for (const name of ['index','iframe']) {
  const path = 'storybook-static/' + name + '.html'
  const html = readFileSync(path,'utf8')
    .replace('src="/vite-inject-mocker-entry.js"','src="./vite-inject-mocker-entry.js"')
    .replace(/<html lang="en"/,'<html lang="ja"')
  assert.doesNotMatch(html, /(?:src|href)="\/(?!\/)/, 'Root URL in '+path)
  writeFileSync(path,html)
}
