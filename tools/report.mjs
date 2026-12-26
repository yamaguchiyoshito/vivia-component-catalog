import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export function publishReport(evidenceDir, destinationDir) {
  const path = join(evidenceDir, 'report.json');
  const report = JSON.parse(readFileSync(path));
  mkdirSync(destinationDir, {recursive: true});
  copyFileSync(path, join(destinationDir, 'report.json'));
  for (const {id,previous,pixels} of report.rows) {
    assert.match(id, /^[a-z0-9-]+$/);
    const views = ['current'];
    if (previous) views.push('previous');
    if (pixels > 0) views.push('diff');
    for (const view of views) {
      const file = id + '-' + view + '.png';
      copyFileSync(join(evidenceDir,file), join(destinationDir,file));
    }
  }
  const data = JSON.stringify(report).replaceAll('<', '\\u003c');
  writeFileSync(join(destinationDir, 'index.html'), template + '<script>(' + mount + ')(' + data + ')</script>');
}

// Embed the report so the inspector also works from an unpacked CI artifact.
function mount(report) {
  const $ = id => document.getElementById(id);
  const rows = report.rows;
  const names = {tokens:'デザイン変数', reading:'長文', motion:'時計と描画', fullscreen:'全画面', controls:'操作ボタン', forms:'フォーム'};
  const status = {identical:'一致', approved:'承認済み', changed:'未確認', new:'新規'};
  const labels = {day:'昼', night:'夜', previous:'前版', current:'現行版', diff:'差分'};
  const start = rows.find(r => r.id === 'motion-1440-day') || rows[0];
  let row, view;
  $('summary').textContent = rows.length + ' 条件　' + Object.keys(status)
    .map(key => status[key] + ' ' + rows.filter(r => r.status === key).length).join('　');
  $('versions').textContent = 'v' + report.previous + ' → v' + report.current;
  function choices(id, options, select) {
    for (const [value, label] of Object.entries(options)) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.value = value;
      button.onclick = () => select(value);
      $(id).append(button);
    }
  }
  function choose(key, value) {
    const next = {...row, [key]:value};
    const match = r => r.kind === next.kind && r.width === next.width && r.tone === next.tone;
    const result = rows.find(r => match(r) && r.reduced === next.reduced) || rows.find(match);
    if (result) location.hash = result.id;
  }
  choices('kind', names, v => choose('kind', v));
  choices('width', {390:'390 px',1440:'1440 px'}, v => choose('width', Number(v)));
  choices('tone', {day:'昼',night:'夜'}, v => choose('tone', v));
  choices('reduced', {false:'通常',true:'動きを抑制'}, v => choose('reduced', v === 'true'));
  choices('view', {
    previous:'前版 v' + report.previous, current:'現行 v' + report.current, diff:'差分画像'
  }, v => {view = v; render()});
  function render() {
    for (const key of ['kind','width','tone','reduced','view']) {
      for (const button of $(key).children) {
        button.setAttribute('aria-pressed', String(button.value === String(key === 'view' ? view : row[key])));
        if (key === 'view') button.hidden = button.value === 'previous' ? !row.previous :
          button.value === 'diff' && !(row.pixels > 0);
      }
    }
    $('reduced').hidden = row.kind !== 'motion';
    $('result').dataset.status = row.status;
    $('result').textContent = status[row.status] + '　' + (row.previous
      ? row.pixels.toLocaleString('ja-JP') + ' 画素の差'
      : '前版にないため比較対象外');
    const file = row.id + '-' + view + '.png';
    $('source').href = file;
    $('shot').alt = [names[row.kind], row.width + 'px', labels[row.tone],
      row.reduced ? '動きを抑制' : '', labels[view]].filter(Boolean).join('・');
    $('shot').src = file;
  }
  function navigate() {
    row = rows.find(r => r.id === location.hash.slice(1)) || start;
    view = 'current';
    render();
  }
  window.addEventListener('hashchange', navigate);
  navigate();
}

const template = `<!doctype html>
<html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>表示の比較 · vivia.</title>
<style>
*{box-sizing:border-box}
body{margin:auto;padding:0 clamp(16px,4vw,60px) 48px;max-width:1480px;background:#f6f6ee;color:#243c30;font:14px/1.65 system-ui,sans-serif}
header,.line,#filters,nav,[role=group]{display:flex;align-items:center;flex-wrap:wrap;gap:8px}
header,.line{justify-content:space-between}
header{padding:18px 0;border-bottom:1px solid #cdd6c9}
a{color:#35664d;text-underline-offset:.25em}
header a:first-child,#source{text-decoration:none}
strong,h1{font-family:Georgia,"Yu Mincho","Noto Serif CJK JP",serif}
strong{font-size:24px;font-weight:500;margin-right:14px}
h1{margin:0;font-weight:500;font-size:clamp(26px,4vw,38px);letter-spacing:.05em}
.intro{margin:24px 0 20px}
#versions{color:#486353;font:14px ui-monospace,monospace}
#summary{font-variant-numeric:tabular-nums;margin:4px 0;color:#496051}
nav{border-bottom:1px solid #cdd6c9;gap:4px 12px}
button{font:inherit;cursor:pointer;color:inherit;background:none;border:none;padding:6px 13px;min-height:42px}
nav button{padding:9px 4px;border-bottom:3px solid transparent}
nav button[aria-pressed=true]{border-color:#35664d;font-weight:650}
button:hover{background:#e0e8da}
:focus-visible{outline:3px solid #946422;outline-offset:3px}
#filters{gap:12px 20px;margin:20px 0}
[role=group]{background:#e5ebdf;border-radius:10px;gap:0;padding:3px}
[role=group] button{border-radius:8px}
[role=group] button[aria-pressed=true]{color:white;background:#35664d}
#result{font-weight:600;color:#35664d;margin-left:auto}
#result[data-status=new]{color:#78521c}
#result[data-status=changed]{color:#97351d}
article{border:1px solid #ccd5ca;border-radius:16px;background:#fffef8;overflow:hidden}
article .line{padding:12px 16px;border-bottom:1px solid #dbe0d5}
#view{background:none;padding:0;font-size:13px}
img{display:block;max-width:100%;height:auto;margin:auto}
[hidden]{display:none!important}
@media(max-width:660px){
  body{font-size:13px}
  #filters{gap:8px}
  button{padding-inline:10px}
  nav{display:grid;grid-template-columns:repeat(3,1fr);gap:0}
  #result{margin:4px 0 0;width:100%}
  .intro{margin:16px 0 12px}
  article .line{padding:8px}
  #source{margin-left:auto;padding:5px}
}
</style>
<header><a href="../?path=/story/vivia--changes"><strong>vivia.</strong>← カタログへ</a><a href="report.json">検証結果 JSON</a></header>
<main>
<div class="line intro"><div><h1>表示の比較</h1><span id="versions"></span></div><p id="summary"></p></div>
<nav id="kind" aria-label="部品"></nav>
<div id="filters">
<div role="group" aria-label="画面幅" id="width"></div>
<div role="group" aria-label="配色" id="tone"></div>
<div role="group" aria-label="動き" id="reduced"></div>
<output id="result" aria-live="polite"></output>
</div>
<article aria-label="画面の記録">
<div class="line"><div role="group" aria-label="比較する版" id="view"></div>
<a id="source" target="_blank" rel="noopener">原寸で開く ↗</a></div>
<img id="shot" alt="">
</article>
</main>`;
