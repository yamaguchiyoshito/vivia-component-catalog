(async () => {
  const $ = id => document.getElementById(id);
  const report = msg => $("status").textContent = msg;
  const batch = await ViviaDB.get(location.hash.slice(1));
  if (batch?.kind !== "kindle") return report("下書きがありません");
  const asins = batch.order.filter(a=>batch.books[a]);
  if (!asins.length) return report("まだ取得した本がありません。Kindle から再開してください");
  let current, shown, stopped, busy = false, dirty = false, timer;
  let writing = Promise.resolve();
  const main = document.querySelector("main");
  async function read(asin) {
    const edited = await ViviaDB.image(batch.id,"edit:"+asin);
    if (edited) return edited;
    const book = await ViviaDB.image(batch.id,asin);
    const history = await ViviaDB.image(2,asin);
    book.pageTitle = history?.title || KindleSync.safe(book.title);
    return book;
  }
  function flush() {
    clearTimeout(timer);
    if (dirty) {
      const book = current;
      dirty = false;
      writing = writing.catch(()=>{}).then(()=>ViviaDB.putImage(batch.id,"edit:"+book.asin,book));
    }
    return writing;
  }
  function preview() {
    if (!$("preview").open) return;
    try {
      $("text").textContent = [...KindleSync.header(current,current.withCover?"表紙":null),
        ...current.items.filter(i=>!i.excluded).flatMap(KindleSync.lines)].join("\n");
    } catch(e) { $("text").textContent = e.message; }
  }
  function edit() {
    dirty = true;
    current.done = false;
    clearTimeout(timer);
    timer = setTimeout(()=>{ preview(); flush().catch(e=>report(e.message)); },250);
  }
  function more() {
    for (const item of current.items.slice(shown,shown+50)) {
      const row = document.createElement("article");
      const label = document.createElement("label"), box = document.createElement("input");
      box.type = "checkbox";
      box.checked = !item.excluded;
      box.onchange = ()=>{ item.excluded = !box.checked; edit(); };
      label.append(box," #"+(++shown)+"　"+KindleSync.position(item));
      row.append(label);
      for (const [key,name] of [["quote","引用"],["memo","メモ"]]) {
        const area = document.createElement("textarea");
        area.value = item[key];
        area.placeholder = name;
        area.setAttribute("aria-label",name);
        area.rows = key === "quote" ? 3 : 2;
        area.oninput = ()=>{ item[key] = area.value; edit(); };
        row.append(area);
      }
      $("items").append(row);
    }
    $("more").hidden = shown >= current.items.length;
  }
  function redraw() {
    $("items").replaceChildren();
    shown = 0;
    more();
    preview();
  }
  function label(asin,extra="") {
    const info = batch.books[asin];
    return [info.status,extra,info.title].filter(Boolean).join(" · ");
  }
  async function display() {
    const asin = $("books").value;
    const book = await read(asin);
    if (asin !== $("books").value) return;
    current = book;
    main.hidden = false;
    $("title").value = book.pageTitle;
    $("cover").checked = !!book.withCover;
    $("cover").disabled = !book.cover;
    $("warning").hidden = book.status !== "UNVERIFIED";
    $("accept").checked = !!book.accepted;
    $("meta").textContent = [book.author,book.asin,book.date,book.status,book.error,
      "引用 / メモ　取得 "+(book.actual?.join(" / ") || "—")+"　表示総数 "+(book.expected?.join(" / ") || "不明")].filter(Boolean).join("　");
    $("link").hidden = !book.savedUrl;
    $("release").hidden = !book.pending;
    if (book.savedUrl) $("link").href = book.savedUrl;
    $("result").textContent = book.pending ? "保存中断。再試行時は前回の確定内容を使用します。" : book.result || "";
    $("save").disabled = !["UNVERIFIED","COMPLETE"].includes(book.status);
    $("books").selectedOptions[0].textContent = label(asin,book.failed?"保存失敗":book.done?"照合済":"");
    redraw();
    for (const el of main.querySelectorAll("section input, #items, #all, #none")) el.inert = !!book.pending;
  }
  function confirmChanges(title,changes) {
    const dialog = document.querySelector("dialog");
    $("heading").textContent = title+"　変更 "+changes.length+"件";
    $("changes").textContent = changes.map(c=>"保存済み\n"+c.before.join("\n")+"\n変更案\n"+c.body.join("\n")).join("\n\n");
    dialog.returnValue = "no";
    dialog.showModal();
    return new Promise(resolve=>dialog.onclose=()=>resolve(dialog.returnValue === "yes"));
  }
  async function perform(action) {
    if (busy) return;
    busy = true;
    stopped = false;
    main.inert = true;
    const controls = [...document.querySelectorAll("header button:not(#stop),select")];
    controls.forEach(el=>el.disabled=true);
    try {
      await flush();
      await action();
    } catch(e) { report(e.message); }
    finally {
      busy = false;
      main.inert = false;
      controls.forEach(el=>el.disabled=false);
      $("stop").hidden = true;
      await display();
    }
  }
  async function save(mode) {
    let count = 0, errors = 0, skipped = 0;
    const tasks = mode === "one" ? [current.asin] : asins;
    $("stop").hidden = tasks.length < 2;
    for (const asin of tasks) {
      if (stopped) break;
      const book = await read(asin);
      if ((mode === "retry" && !book.failed) || (mode === "batch" && book.done)) { skipped++; continue; }
      const progress = msg=>report((count+errors+skipped+1)+"/"+tasks.length+"冊　"+msg);
      try {
        const result = await KindleOutput.publish(batch,book,progress,confirmChanges,tasks.length>1);
        book.result = result.message;
        book.done = !result.deferred;
        book.failed = false;
        count++;
      } catch (e) {
        book.result = "保存失敗　"+e.message;
        book.failed = true;
        book.done = false;
        errors++;
      }
      await ViviaDB.putImage(batch.id,"edit:"+asin,book);
      $("books").options[asins.indexOf(asin)].textContent = label(asin,book.failed?"保存失敗":book.done?"照合済":"保留");
    }
    report((stopped?"停止　":"")+"照合済み "+count+"冊　失敗 "+errors+"冊　スキップ "+skipped+"冊");
  }
  for (const asin of asins) $("books").add(new Option(label(asin),asin));
  $("books").onchange = ()=>perform(async()=>{ report(""); });
  $("title").oninput = ()=>{ current.pageTitle = $("title").value; edit(); };
  $("accept").onchange = ()=>{ current.accepted = $("accept").checked; edit(); };
  $("cover").onchange = ()=>{ current.withCover = $("cover").checked; edit(); };
  $("preview").ontoggle = preview;
  $("more").onclick = more;
  for (const key of ["all","none"]) $(key).onclick = ()=>{
    current.items.forEach(i=>i.excluded=key==="none");
    edit();
    redraw();
  };
  $("release").onclick = ()=>perform(async()=>{
    if (!confirm("中断した保存の再開情報を破棄しますか？ 転記先に残った行は削除されません。")) return;
    delete current.pending;
    current.result = "";
    current.failed = false;
    edit();
    await flush();
  });
  $("save").onclick = ()=>perform(()=>save("one"));
  $("batch").onclick = ()=>perform(()=>save("batch"));
  $("retry").onclick = ()=>perform(()=>save("retry"));
  $("stop").onclick = ()=>{ stopped = true; };
  $("zip").onclick = ()=>perform(async()=>{
    await KindleOutput.archive(batch,asins,read,report);
    report("ZIP を作成しました。source.json は選択した注釈の編集前の内容です");
  });
  window.addEventListener("pagehide",()=>flush());
  await navigator.locks.request("kindle:"+batch.id,{ifAvailable:true},async lock=>{
    if (!lock) {
      document.querySelector("header").inert = true;
      return report("別のタブで開いています。閉じて再読み込みしてください");
    }
    await display();
    await new Promise(resolve=>window.addEventListener("pagehide",resolve,{once:true}));
  });
})().catch(e=>document.getElementById("status").textContent=e.message);
