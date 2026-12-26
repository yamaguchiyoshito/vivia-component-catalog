// Called from the preview page after a click. Drafts and PNGs stay local until then.
globalThis.ViviaPublish = (() => {
  const origins = new Set(["https://scrapbox.io", "https://cosen.se"]);
  // A heading is set off from the paragraph or figure before it by a blank line, as on the
  // answer's own page. The first line and a run of headings stay together.
  const isHeading = line => /^\[\*{1,3} .*\]$/.test(line);
  function renderLines(draft, includeSource, manual = false) {
    const lines = [];
    let n = 0;
    const several = draft.data.messages.length > 1;
    const addText = line => {
      if (isHeading(line) && lines.length && lines.at(-1) !== "" && !isHeading(lines.at(-1))) lines.push("");
      lines.push(line);
    };
    for (const message of draft.data.messages) {
      if (lines.length) lines.push("");
      // A single answer is the page itself; several answers are told apart by a heading.
      if (several) lines.push("[*** 回答]");
      for (const block of message.blocks) {
        // A paragraph emptied in the preview leaves no line.
        if (block.type === "text") { if (block.text) block.text.split("\n").forEach(addText); continue; }
        n++;
        // A figure deleted in the preview leaves no line; the numbering of the others stays.
        if (block.removed) continue;
        const url = draft.uploads[block.id];
        if (!manual && !url) throw new Error("図 " + n + " の保存先を確認できません。");
        lines.push(url ? "[" + url + "]" : "《図 " + n + " の画像をここに挿入》");
        if (block.caption) lines.push(...block.caption.split(/\r?\n/));
      }
    }
    if (includeSource) lines.push("", "[" + draft.data.sourceUrl + " 元のChatGPT会話]");
    return lines;
  }

  // BEGIN vivia-core/title (managed by tools/title.mjs)
  const titleTools = (() => {
    // Comparison only. Preserve case, spacing, Unicode composition and percent escapes.
    function canonicalTitle(title) {
      return title.replaceAll('_', ' ')
    }

    // Pass the original title, never the comparison key. The caller authorizes the destination.
    function pagePath(project, title) {
      if (typeof project !== 'string' || !/^[a-zA-Z0-9_-]+$/.test(project)) throw Error('Invalid project')
      return '/' + project + '/' + encodeURIComponent(title)
    }
    return {canonicalTitle, pagePath};
  })();
  // END vivia-core/title
  const canonical = titleTools.canonicalTitle;
  function isDestination(rawUrl, title) {
    if (!rawUrl) return false;
    try {
      const u = new URL(rawUrl);
      return origins.has(u.origin) && u.pathname.startsWith("/vivia/") &&
        canonical(decodeURIComponent(u.pathname.slice(7))) === canonical(title);
    } catch { return false; }
  }
  async function getDestination(draft, title, report, persist = () => ViviaDB.put(draft)) {
    const url = "https://scrapbox.io" + titleTools.pagePath("vivia", title);
    let tab;
    if (Number.isInteger(draft.targetTab)) {
      tab = await chrome.tabs.get(draft.targetTab).catch(() => null);
      if (!isDestination(tab?.url, title)) tab = null;
    }
    if (!tab) {
      tab = await chrome.tabs.create({url,active:false});
      draft.targetTab = tab.id;
      await persist();
    }
    const end = Date.now() + 30000;
    for (;;) {
      tab = await chrome.tabs.get(tab.id);
      if (tab.status === "complete" && isDestination(tab.url, title)) break;
      if (tab.status === "complete" && tab.url && tab.url !== "about:blank") {
        throw new Error("転記先タブが別のページに移動しました。Cosenseで vivia にログインしてから、もう一度保存してください。");
      }
      if (Date.now() > end) throw new Error("転記先の読み込みが完了しませんでした。Cosenseのタブと接続を確認してください。");
      await new Promise(resolve => setTimeout(resolve,250));
    }
    report("vivia の編集権限と同名ページを確認しています…");
    const [injection] = await chrome.scripting.executeScript({
      target: {tabId:tab.id}, world:"MAIN", files:["destination.js"]
    });
    if (!injection?.documentId) throw new Error("Cosenseのタブを確認できませんでした。");
    const target = {tabId:tab.id, documentIds:[injection.documentId]};
    return async request => {
      const [response] = await chrome.scripting.executeScript({target,world:"MAIN",
        func: request => globalThis.ViviaDestination.run(request), args:[{title,...request}]});
      if (!response?.result?.ok) throw new Error(response?.result?.error || "転記先のタブが閉じたか、再読み込みされました。");
      return response.result;
    };
  }

  async function save(id, input, includeSource, report) {
    const title = input.trim();
    if (!title || title === "." || title === ".." || /[\r\n\u0000-\u001F]/u.test(title)) throw new Error("転記先のページタイトルを入力してください。");
    return navigator.locks.request("publish:" + id, {ifAvailable:true}, async lock => {
      if (!lock) throw new Error("別のプレビューで保存中です。");
      const draft = await ViviaDB.get(id);
      if (!draft?.ready) throw new Error("下書きが見つかりません。会話を再取得してください。");
      if (draft.savedUrl) return draft.savedUrl;
      if (draft.data.coverage?.status === "PARTIAL") throw new Error("一部未取得です。会話を再取得してください。");
      if (draft.startedWrite && (draft.title !== title || draft.includeSource !== includeSource)) {
        throw new Error("保存結果の照合には前回と同じタイトル・出典設定を使用してください。");
      }
      const previewLines = renderLines(draft, includeSource, true);
      if (previewLines.some(line => line.length > 10000)) throw new Error("10,000文字を超える行があります。手動転記で該当行を分割してください。");
      draft.title = title;
      draft.includeSource = includeSource;
      await ViviaDB.put(draft);
      return navigator.locks.request("cosense:vivia:" + canonical(title).toLowerCase(), async () => {
        const call = await getDestination(draft, title, report);
        const figures = draft.data.messages.flatMap(m => m.blocks.filter(b => b.type === "figure" && !b.removed));
        await call({op:"prepare",withImages:figures.length > 0,
          expectedLines:draft.startedWrite ? renderLines(draft,includeSource) : null});
        for (const [index,figure] of figures.entries()) {
          if (draft.uploads[figure.id]) continue;
          report(`図 ${index+1} / ${figures.length} を vivia にアップロードしています…`);
          const dataUrl = await ViviaDB.image(id, figure.id);
          const result = await call({op:"upload",dataUrl});
          draft.uploads[figure.id] = result.url;
          await ViviaDB.put(draft);
        }
        const lines = renderLines(draft,includeSource);
        draft.startedWrite = true;
        await ViviaDB.put(draft);
        report("Cosenseに本文を保存し、保存後の全行を照合しています…");
        const result = await call({op:"write",lines});
        if (!isDestination(result.url,title)) throw new Error("保存結果のURLが指定したページと一致しません。");
        draft.savedUrl = result.url;
        await ViviaDB.put(draft);
        return result.url;
      });
    });
  }
  return {save,renderLines,getDestination};
})();
