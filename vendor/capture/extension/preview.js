(async () => {
  const $ = id => document.getElementById(id);
  window.addEventListener("hashchange", () => location.reload());
  const id = location.hash.slice(1);
  let draft = id && await ViviaDB.get(id);
  if (draft?.kind === "kindle") return location.replace("kindle.html#" + id);
  if (!draft?.ready) {
    $("empty").hidden = false;
    await ViviaDB.expire();
    const drafts = (await ViviaDB.list()).filter(d => d.ready).sort((a,b) => b.createdAt - a.createdAt);
    for (const d of drafts) {
      const item = document.createElement("li"), link = document.createElement("a");
      link.href = (d.kind === "kindle" ? "kindle.html#" : "preview.html#") + d.id;
      link.textContent = d.title || d.data.title;
      item.append(link, "　" + new Date(d.createdAt).toLocaleString("ja-JP") + (d.savedUrl ? "（保存済み）" : ""));
      $("draft-list").append(item);
    }
    $("recent").hidden = !drafts.length;
    return;
  }
  $("workspace").hidden = false;
  const title = $("title"), source = $("source"), save = $("save"), status = $("status");
  const showStatus = (message, error=false) => {
    status.textContent = message;
    status.classList.toggle("error", error);
  };
  const editors = [];   // one textarea per paragraph and per figure caption
  const figures = [];   // one entry per figure: its element, draft position and delete/restore button
  const isRemoved = fig => fig.classList.contains("removed");
  let count = 0;
  function refreshSummary() {
    const removed = figures.filter(({fig}) => isRemoved(fig)).length;
    $("summary").textContent = "回答 " + draft.data.messages.length + " 件　／　図 " + count + " 点" +
      (removed ? "（うち " + removed + " 点は削除）" : "");
  }
  const editNote = $("edit-note"), editStatus = $("edit-status");
  const revert = $("revert");
  // The captured text of each field; drafts from before 1.0.15 have none to go back to.
  const originalValue = area => draft.original?.[area.dataset.message]?.blocks[area.dataset.block]?.[area.dataset.field] || "";
  function refreshRevert() {
    revert.disabled = !draft.original || Boolean(draft.startedWrite || draft.savedUrl) ||
      !(editors.some(area => area.value !== originalValue(area)) || figures.some(({fig}) => isRemoved(fig)));
  }
  function lockEditors() {
    for (const area of editors) area.readOnly = true;
    for (const {button} of figures) button.disabled = true;
    revert.disabled = true;
    editNote.textContent = "本文の送信を開始したため、本文と図はこれ以上編集できません。";
  }
  function finished(url) {
    save.hidden = true;
    title.disabled = source.disabled = true;
    lockEditors();
    const link = $("result");
    link.href = url;
    link.hidden = false;
    showStatus("保存後のページと転記データの全行が一致しました。");
  }
  title.value = draft.title || draft.data.title.slice(0,180);
  source.checked = draft.includeSource ?? true;
  if (draft.startedWrite) title.disabled = source.disabled = true;
  if (draft.savedUrl) finished(draft.savedUrl);

  const coverage = draft.data.coverage;
  if (coverage) {
    const partial = coverage.status === "PARTIAL";
    $("coverage").hidden = false;
    $("coverage").textContent = partial
      ? "一部未取得のため保存できません。警告を確認して会話を再取得してください。"
      : "取得した回答 " + coverage.answers + " 件。全件数は確認できないため、元の会話と照合してください。";
    if (partial) save.disabled = true;
  }
  const metrics = draft.data.diagnostics;
  if (metrics) {
    $("diagnostics").hidden = false;
    $("metrics").textContent = JSON.stringify(metrics, null, 2);
    $("coverage").textContent += ` 走査 ${metrics.steps} 回、図の再利用 ${metrics.reused} 点。`;
    if (coverage?.status === "PARTIAL") {
      $("coverage").textContent += coverage.missing?.length
        ? " 未取得の往復番号 " + coverage.missing.join("、") : " 未取得位置は特定できません。";
    }
  }
  const warnings = $("warnings");
  for (const warning of draft.data.warnings || []) {
    const row = document.createElement("li");
    row.textContent = warning;
    warnings.append(row);
  }
  warnings.hidden = !warnings.childElementCount;
  // Edits go back into the draft, so the saved page and the manual copy both carry them.
  const fit = area => { area.style.height = "auto"; area.style.height = area.scrollHeight + 2 + "px"; };
  let commitTimer = 0, commits = Promise.resolve();
  function commit() {
    clearTimeout(commitTimer);
    commitTimer = 0;
    commits = commits.then(async () => {
      const latest = await ViviaDB.get(id);
      if (!latest?.ready) throw new Error("下書きが見つかりません。");
      if (latest.startedWrite || latest.savedUrl) { lockEditors(); return; }
      let changed = false;
      for (const area of editors) {
        const block = latest.data.messages[area.dataset.message]?.blocks[area.dataset.block];
        if (!block) continue;
        if (area.dataset.field === "caption") {
          const caption = area.value.replace(/\r\n?/g, "\n").trim();
          if ((block.caption || "") === caption) continue;
          if (caption) block.caption = caption; else delete block.caption;
        } else {
          const text = area.value.replace(/\r\n?/g, "\n");
          if (block.text === text) continue;
          block.text = text;
        }
        changed = true;
      }
      // A deleted figure stays in the draft, flagged, so its position and image are kept for restoring.
      for (const {fig, message, block: blockIndex} of figures) {
        const block = latest.data.messages[message]?.blocks[blockIndex];
        if (!block || Boolean(block.removed) === isRemoved(fig)) continue;
        if (isRemoved(fig)) block.removed = true; else delete block.removed;
        changed = true;
      }
      if (!changed) return;
      await ViviaDB.put(latest);
      draft = latest;
      editStatus.classList.remove("error");
      editStatus.textContent = "編集を下書きに保存しました（" + new Date().toLocaleTimeString("ja-JP") + "）";
    }).catch(() => {
      editStatus.classList.add("error");
      editStatus.textContent = "編集を保存できませんでした。下書きが有効か確認してください。";
    });
    return commits;
  }
  function editor(className, value, messageIndex, blockIndex, field) {
    const area = document.createElement("textarea");
    area.className = className;
    area.rows = 1;
    area.textContent = value;   // the captured text stays as the default value
    area.readOnly = Boolean(draft.startedWrite || draft.savedUrl);
    area.setAttribute("aria-label", field === "caption" ? "図の説明" : "本文");
    if (field === "caption") area.placeholder = "図の説明（任意）";
    area.dataset.message = messageIndex;
    area.dataset.block = blockIndex;
    area.dataset.field = field;
    area.addEventListener("input", () => { fit(area); refreshRevert(); clearTimeout(commitTimer); commitTimer = setTimeout(commit, 500); });
    area.addEventListener("blur", () => { if (commitTimer) commit(); });
    editors.push(area);
    return area;
  }
  // Small drafts keep direct download links. Large ones fetch only visible
  // images and reserve their last measured height when they leave the viewport.
  const keys = new Set((await ViviaDB.imageKeys(id)).map(key=>key[1]));
  const lazy = keys.size > 5;
  const missingImage = () => {
    save.disabled = true;
    showStatus("図のデータが見つかりません。会話の画面で再度取得してください。",true);
  };
  const visible = new Set();
  const observer = new IntersectionObserver(entries => {
    for (const {target:img, isIntersecting} of entries) {
      if (isIntersecting) {
        visible.add(img);
        ViviaDB.image(id,img.dataset.key).then(data=>{
          if (!data) return missingImage();
          if (visible.has(img)) {
            img.src = data;
            img.style.height = "";
          }
        }).catch(missingImage);
      } else {
        visible.delete(img);
        if (!img.hasAttribute("src")) continue;
        img.style.height = (img.offsetHeight || 200) + "px";
        img.removeAttribute("src");
      }
    }
  }, {rootMargin:"400px"});
  for (const [messageIndex, msg] of draft.data.messages.entries()) {
    const article = document.createElement("article");
    article.className = "message";
    const label = document.createElement("h2");
    label.textContent = "回答";
    article.append(label);
    for (const [blockIndex, block] of msg.blocks.entries()) {
      if (block.type === "text") {
        article.append(editor("text", block.text, messageIndex, blockIndex, "text"));
        continue;
      }
      count++;
      const png = lazy ? null : await ViviaDB.image(id, block.id);
      if (!keys.has(block.id) || (!lazy && !png)) {
        missingImage();
        continue;
      }
      const fig = document.createElement("figure");
      const img = document.createElement("img");
      img.alt = block.caption || "図 " + count;
      img.loading = "lazy";
      img.decoding = "async";
      if (lazy) {
        img.dataset.key = block.id;
        img.style.height = "200px";
        observer.observe(img);
      } else img.src = png;
      const caption = editor("caption", block.caption || "", messageIndex, blockIndex, "caption");
      const tools = document.createElement("div");
      tools.className = "fig-tools";
      const note = document.createElement("p");
      note.className = "fig-note";
      const button = document.createElement("button");
      button.type = "button";
      button.className = "secondary vv-button";
      button.disabled = Boolean(draft.startedWrite || draft.savedUrl);
      const number = count;
      const setRemoved = removed => {
        fig.classList.toggle("removed", removed);
        img.hidden = caption.hidden = removed;
        note.textContent = removed ? "図 " + number + " を削除しました。この図は転記されません。" : "";
        button.textContent = removed ? "図 " + number + " を戻す" : "図 " + number + " を削除";
        if (!removed) fit(caption);
      };
      button.addEventListener("click", () => {
        setRemoved(!isRemoved(fig));
        refreshSummary();
        refreshRevert();
        commit();
      });
      tools.append(note, button);
      fig.append(img, caption, tools);
      figures.push({fig, message: messageIndex, block: blockIndex, button, setRemoved});
      setRemoved(Boolean(block.removed));
      article.append(fig);
      const format = png?.startsWith("data:image/gif") ? "gif" : "png";
      const download = document.createElement("a");
      download.textContent = "図 " + count + " の" + format.toUpperCase();
      download.download = "fig-" + String(count).padStart(3,"0") + "." + format;
      if (lazy) {
        download.textContent = "図 " + count + " をダウンロード";
        download.href = "#";
        download.addEventListener("click", async event => {
          event.preventDefault();
          const data = await ViviaDB.image(id, block.id).catch(()=>null);
          if (!data) return missingImage();
          const link = document.createElement("a");
          link.download = "fig-" + String(number).padStart(3,"0") + (data.startsWith("data:image/gif") ? ".gif" : ".png");
          link.href = data;
          link.click();
        });
      } else download.href = png;
      $("files").append(download);
    }
    $("conversation").append(article);
  }
  refreshSummary();
  for (const area of editors) fit(area);
  revert.hidden = !draft.original;
  refreshRevert();
  if (draft.startedWrite || draft.savedUrl) lockEditors();
  revert.addEventListener("click", async () => {
    if (!confirm("本文と図の説明をすべて取得時の原文に戻し、削除した図も戻します。この画面での編集は失われます。")) return;
    for (const {fig, setRemoved} of figures) if (isRemoved(fig)) setRemoved(false);
    refreshSummary();
    for (const area of editors) {
      if (area.value === originalValue(area)) continue;
      area.value = originalValue(area);
      fit(area);
    }
    await commit();
    refreshRevert();
    if (!editStatus.classList.contains("error")) editStatus.textContent = "取得時の原文に戻しました。";
  });
  $("copy").addEventListener("click", async () => {
    try {
      await commit();
      const latest = await ViviaDB.get(id);
      const lines = ViviaPublish.renderLines(latest,source.checked,true);
      await navigator.clipboard.writeText(lines.join("\n"));
      $("copy-status").textContent = "本文をコピーしました。";
    } catch {
      $("copy-status").textContent = "コピーできませんでした。下書きが有効か、ブラウザのクリップボード設定を確認してください。";
    }
  });
  let saving = false;
  $("settings").addEventListener("submit",async e => {
    e.preventDefault();
    if (saving) return;
    saving = true;
    save.disabled = title.disabled = source.disabled = true;
    for (const area of editors) area.readOnly = true;
    showStatus("転記先を開いています…");
    try {
      await commit();
      const url = await ViviaPublish.save(id,title.value,source.checked,showStatus);
      finished(url);
    } catch (e) {
      draft = await ViviaDB.get(id);
      title.disabled = source.disabled = Boolean(draft?.startedWrite);
      if (draft?.startedWrite) lockEditors(); else for (const area of editors) area.readOnly = false;
      save.disabled = false;
      showStatus(e.message,true);
      save.textContent = "もう一度保存";
    } finally { saving = false; }
  });
})();
