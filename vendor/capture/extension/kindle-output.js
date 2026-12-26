globalThis.KindleOutput = (() => {
  const sync = KindleSync;
  async function coverPNG(book) {
    const url = new URL(book.cover);
    if (url.origin !== "https://m.media-amazon.com" || !url.pathname.startsWith("/images/") ||
        url.username || url.password) throw Error("表紙の取得先を確認できません");
    const response = await fetch(url,{credentials:"omit",redirect:"error",referrerPolicy:"no-referrer",
      signal:AbortSignal.timeout(12000)});
    const blob = await response.blob();
    if (!response.ok || blob.size > 5*1024*1024 || !/^image\/(png|jpeg|webp)$/.test(blob.type)) {
      throw Error("表紙を取得できません。表紙の選択を解除して再試行してください");
    }
    const image = await createImageBitmap(blob);
    try {
      const canvas = document.createElement("canvas");
      const scale = Math.min(1,800/Math.max(image.width,image.height));
      canvas.width = Math.max(1,Math.round(image.width*scale));
      canvas.height = Math.max(1,Math.round(image.height*scale));
      canvas.getContext("2d").drawImage(image,0,0,canvas.width,canvas.height);
      return canvas.toDataURL();
    } finally { image.close(); }
  }
  // Close only background tabs created for this batch that the user never selected.
  async function publish(batch,book,report,confirmChanges,bulk=false) {
    const originalTab = book.targetTab;
    const touched = new Set();
    const activated = info=>touched.add(info.tabId);
    if (bulk) chrome.tabs.onActivated.addListener(activated);
    try {
      const key = "kindle-page:"+book.pageTitle.trim().replaceAll("_"," ");
      const result = await navigator.locks.request(key,()=>publishOne(batch,book,report,confirmChanges));
      if (bulk && originalTab !== book.targetTab) {
        const tab = await chrome.tabs.get(book.targetTab).catch(()=>null);
        if (tab && !tab.active && !tab.pinned && !touched.has(tab.id) && tab.url === book.savedUrl) {
          await chrome.tabs.remove(tab.id).catch(()=>{});
          delete book.targetTab;
        }
      }
      return result;
    } finally {
      if (bulk) chrome.tabs.onActivated.removeListener(activated);
    }
  }
  async function publishOne(batch,book,report,confirmChanges) {
    const title = book.pageTitle.trim();
    if (!title || /^\.{1,2}$/.test(title) || /[\x00-\x1f]/.test(title)) throw Error("転記先の名前を確認してください");
    if (!["COMPLETE","UNVERIFIED"].includes(book.status) ||
        (book.status === "UNVERIFIED" && !book.accepted)) throw Error("取得状態を確認してください");
    if (!book.items.some(item=>!item.excluded)) throw Error("転記対象がありません");
    for (const item of book.items) if (!item.excluded) sync.lines(item);
    const store = ()=>ViviaDB.putImage(batch.id,"edit:"+book.asin,book);
    const call = await ViviaPublish.getDestination(book,title,report,store);
    const historyKey = [book.asin,title.replaceAll("_"," ")];
    const history = await ViviaDB.image(2,historyKey);
    const {body} = await call({op:"kindlePrepare",asin:book.asin,withImages:false,
      tracked:Boolean(history || book.pending?.signatures)});
    let signatures;
    let wanted, message, deferred = false;
    if (book.pending) {
      if (book.pending.title !== title) throw Error("中断した転記先と一致しません");
      signatures = book.pending.signatures;
      if (!signatures) throw Error("旧形式の再開情報を破棄し、転記先を確認してください");
      wanted = sync.resume(body,book.pending);
      message = "中断分を照合";
      deferred = !!book.pending.deferred;
    } else {
      let cover;
      if (book.withCover && !body.length) {
        if (!book.upload) {
          const fresh = await call({op:"kindlePrepare",asin:book.asin,withImages:true});
          if (fresh.body.length) throw Error("転記先が変更されました");
          book.upload = (await call({op:"upload",dataUrl:await coverPNG(book)})).url;
          await store();
        }
        cover = book.upload;
      }
      const diff = await sync.plan(book,body,cover,history);
      const agreed = diff.changes.length ? await confirmChanges(title,diff.changes) : false;
      wanted = diff.render(agreed);
      signatures = diff.signatures(agreed);
      deferred = !agreed && diff.changes.length > 0;
      message = "新規 "+diff.additions.length+"件・変更"+(agreed?"追記 ":"保留 ")+diff.changes.length+"件";
      if (wanted.length > body.length) {
        book.pending = {title,lines:wanted,from:body.length,deferred,signatures};
        await store();
      }
    }
    report("保存内容を全行照合しています");
    const result = await call({op:"write",lines:wanted});
    await ViviaDB.putImage(2,historyKey,signatures);
    await ViviaDB.putImage(2,book.asin,{title,updated:Date.now()});
    book.savedUrl = result.url;
    delete book.pending;
    await store();
    return {message,deferred};
  }
  async function archive(batch,asins,read,report) {
    const files = [], index = ["# Kindle 読書ノート",""], validation = [];
    for (const asin of asins) {
      const book = await read(asin);
      const items = book.items.filter(item=>!item.excluded);
      const dir = asin+"/";
      const title = sync.safe(book.title);
      const md = ["# "+title,"",sync.safe(book.author),"",book.url || "","",book.status,""];
      if (book.withCover) {
        const png = await coverPNG(book);
        files.push({name:dir+"cover.png",data:Uint8Array.from(atob(png.split(",")[1]),c=>c.charCodeAt(0))});
        md.push("![表紙](cover.png)","");
      }
      for (const item of items) {
        md.push("## "+sync.position(item),"");
        for (const [s,prefix] of [[item.quote,"> "],[item.memo,"メモ　"]]) {
          if (s) md.push(...s.split(/\r\n?|\n/).map(line=>prefix+line),"");
        }
      }
      const {author,date,url,expected,actual,status} = book;
      const source = await ViviaDB.image(batch.id,asin);
      const selected = new Set(items.map(i=>i.id));
      files.push({name:dir+"notes.md",data:md.join("\n")},
        {name:dir+"source.json",data:JSON.stringify({asin,title,author,date,url,expected,actual,status,
          items:source.items.filter(i=>selected.has(i.id))},null,2)});
      validation.push({status,expected,actual,selected:items.length});
      index.push("- ["+title+"]("+dir+"notes.md) "+status);
      report(validation.length+"/"+asins.length+"冊");
    }
    files.push({name:"index.md",data:index.join("\n")});
    const blob = await ViviaZip.pack(files,{validation:{books:validation}});
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "kindle-notes.zip";
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  }
  return {publish,archive};
})();
