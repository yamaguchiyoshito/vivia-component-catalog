globalThis.KindleSync = (() => {
  const safe = s => String(s || "").replaceAll("[","［").replaceAll("]","］").replace(/\s+/g," ").trim();
  const hash = async value => {
    const bytes = await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify(value)));
    return [...new Uint8Array(bytes)].map(b=>b.toString(16).padStart(2,"0")).join("");
  };
  function position(item, legacy = false) {
    return [item.page && item.page+"ページ",item.start && "位置 "+item.start+(item.end?"–"+item.end:""),
      legacy && item.color,item.date].filter(Boolean).map(safe).join(" · ") || (legacy && safe(item.header)) || "読書メモ";
  }
  function lines(item) {
    const body = ["[* "+position(item)+"]"];
    for (const [prefix,value] of [["> ",item.quote],[" メモ　",item.memo]]) {
      if (!value?.trim()) continue;
      for (const line of value.split(/\r\n?|\n/)) {
        const chunks = line.replaceAll("[","［").replaceAll("]","］").match(/.{1,9000}/gu) || [""];
        for (const chunk of chunks) body.push((prefix+chunk).trimEnd());
      }
    }
    if (body.length === 1) throw Error("空の注釈は除外してください");
    return body;
  }
  function header(book,cover) {
    const result = ["#読書ノート"];
    if (book.author) result.push("著者 ["+safe(book.author)+"]");
    if (cover) result.push("["+cover+"]");
    return result;
  }
  const marker = /^K1 ([a-f0-9]{64}) (\d+) ([a-f0-9]{64})$/;
  async function parseLegacy(book,base) {
    const known = new Map();
    if (!base.length) return known;
    const invalid = Error("管理行の欠落または手編集を検出しました。転記先を確認してください");
    if (base[0] !== "Kindle ASIN "+book.asin || base[1] !== "#Kindle #読書ノート") throw invalid;
    const jobs = [];
    let total = 0, verified = 0;
    for (let i=2; i<base.length; i++) {
      if (base[i].startsWith("K1-end ")) {
        if (base[i] !== "K1-end "+total) throw invalid;
        verified = total;
        continue;
      }
      if (!base[i].startsWith("K1 ")) continue;
      const match = marker.exec(base[i]);
      if (!match) throw invalid;
      const [,id,n,digest] = match, count = Number(n);
      if (!count || i+count >= base.length) throw invalid;
      const body = base.slice(i+1,i+1+count);
      jobs.push(hash([id,body]).then(actual=>{ if (actual !== digest) throw invalid; }));
      known.set(id,{digest,body,legacy:true});
      total++;
      i += count;
    }
    if (!total || total !== verified) throw invalid;
    await Promise.all(jobs);
    known.total = total;
    return known;
  }
  // Keep the ordered block signatures in the extension. Free text between blocks
  // can move their positions, but a changed or missing quotation must stop sync.
  async function parse(book,base,history) {
    if (!base.length) return new Map();
    const legacy = base[0] === "Kindle ASIN "+book.asin;
    const known = legacy ? await parseLegacy(book,base) : new Map();
    const conflict = Error("同期履歴がないか、手編集を検出しました。転記先とページ名を確認してください");
    if (!legacy && (!["#読書ノート","#Kindle #読書ノート"].includes(base[0]) || !history?.blocks?.length)) throw conflict;
    if (history && (history.asin !== book.asin || history.legacy !== legacy)) throw conflict;
    const blocks = history?.blocks || [];
    const jobs = [];
    let next = 0;
    for (let i=1; i<base.length; i++) {
      if (!base[i].startsWith("[* ") || !/^(> | メモ)/.test(base[i+1] || "")) continue;
      if (legacy && marker.test(base[i-1])) continue;
      const block = blocks[next++];
      if (!block) throw conflict;
      const {id,count,digest} = block;
      const body = base.slice(i,i+count);
      jobs.push(hash([id,body]).then(actual=>{ if (actual !== digest) throw conflict; }));
      known.set(id,{digest,body});
      i += count-1;
    }
    if (next !== blocks.length) throw conflict;
    await Promise.all(jobs);
    return known;
  }
  function resume(base,pending) {
    if (base.length < pending.from || base.length > pending.lines.length ||
        !base.every((line,i)=>line===pending.lines[i])) throw Error("中断後に転記先が変更されました");
    return pending.lines;
  }
  async function plan(book,base,cover,history) {
    const known = await parse(book,base,history);
    const items = book.items.filter(item=>!item.excluded);
    if (!items.length) throw Error("転記する引用またはメモを選んでください");
    const blocks = await Promise.all(items.map(async item=>{
      const body = lines(item);
      const digest = await hash([item.id,body]);
      const old = known.get(item.id);
      if (old?.legacy && old.body[0] === "[* "+position(item,true)+"]" &&
          old.body.length === body.length && body.slice(1).every((line,i)=>line===old.body[i+1])) {
        return {id:item.id,body,digest:old.digest};
      }
      return {id:item.id,body,digest};
    }));
    const additions = [], changes = [], ids = new Set();
    for (const block of blocks) {
      if (!/^[a-f0-9]{64}$/.test(block.id) || ids.has(block.id)) throw Error("識別子が重複しています");
      ids.add(block.id);
      const old = known.get(block.id);
      if (!old) additions.push(block);
      else if (old.digest !== block.digest) changes.push({...block,before:old.body});
    }
    const selected = includeChanges=>includeChanges ? additions.concat(changes) : additions;
    function signatures(includeChanges) {
      const prior = base.length ? history?.blocks || [] : [];
      return {asin:book.asin,legacy:base[0] === "Kindle ASIN "+book.asin,
        blocks:prior.concat(selected(includeChanges).map(({id,body,digest})=>({id,count:body.length,digest})))};
    }
    function render(includeChanges) {
      const result = base.length ? [...base] : header(book,cover);
      const count = additions.length+(includeChanges?changes.length:0);
      if (!count) return result;
      if (base.length && additions.length) result.push("[** 追加の引用・メモ]");
      for (const {body,before} of selected(includeChanges)) {
        if (before) result.push("[** 変更履歴]");
        result.push(...body);
      }
      return result;
    }
    return {additions,changes,render,signatures};
  }
  return {plan,parse,position,lines,header,resume,safe};
})();
