// Only extension documents and the service worker open this database.
globalThis.ViviaDB = (() => {
  let connection;
  function open() {
    if (!connection) {
      connection = new Promise((resolve, reject) => {
        const req = indexedDB.open("vivia-captures", 1);
        req.onupgradeneeded = () => {
          req.result.createObjectStore("drafts", {keyPath: "id"});
          req.result.createObjectStore("images");
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => { connection = undefined; reject(req.error); };
      });
    }
    return connection;
  }
  async function use(names, mode, action) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(names, mode);
      let request;
      tx.oncomplete = () => resolve(request?.result);
      tx.onabort = () => reject(tx.error || new Error("下書きの保存が中断されました。"));
      request = action(tx);
    });
  }
  const get = id => use("drafts", "readonly", tx => tx.objectStore("drafts").get(id));
  const put = draft => use("drafts", "readwrite", tx => tx.objectStore("drafts").put(draft));
  const image = (id, fig) => use("images", "readonly", tx => tx.objectStore("images").get([id, fig]));
  const imageKeys = id => use("images", "readonly", tx =>
    tx.objectStore("images").getAllKeys(IDBKeyRange.bound([id], [id, []])));
  const putImage = (id, fig, png) => use("images", "readwrite", tx => tx.objectStore("images").put(png, [id, fig]));
  const remove = id => use(["drafts","images"], "readwrite", tx => {
    tx.objectStore("drafts").delete(id);
    return tx.objectStore("images").delete(IDBKeyRange.bound([id], [id, []]));
  });
  const list = () => use("drafts", "readonly", tx => tx.objectStore("drafts").getAll());
  // UUID draft keys are strings. Numeric prefixes reserve separate key ranges
  // without a version upgrade (older previews can still open v1).
  const ttl = 3600000;
  const assets = (key, from = 0) => IDBKeyRange.bound([1, ...key, from], [1, ...key, []]);
  async function checkpoint(key, action, token, index, digest, png) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction("images", "readwrite");
      const store = tx.objectStore("images");
      const header = [0, ...key];
      let result, failure;
      tx.oncomplete = () => resolve(result);
      tx.onabort = () => reject(failure || tx.error || new Error("一時保存が中断されました。"));
      const get = store.get(header);
      get.onsuccess = () => {
        const meta = get.result;
        const valid = meta && Date.now() - meta.updated < ttl;
        if (action === "open") {
          if (!valid) store.delete(assets(key));
          result = {token: crypto.randomUUID(), hashes: valid ? meta.hashes : []};
          store.put({...result, updated: Date.now()}, header);
        } else if (!valid || token !== meta.token) {
          failure = new Error("再開期限が切れたか、別の取得が開始されました。");
          tx.abort();
        } else if (action === "clear") {
          store.delete(header);
          store.delete(assets(key));
        } else if (action === "save" && index <= meta.hashes.length) {
          store.delete(assets(key, index));
          store.put(png, [1, ...key, index]);
          meta.hashes.length = index;
          meta.hashes.push(digest);
          meta.updated = Date.now();
          store.put(meta, header);
        } else if (action === "read" && index < meta.hashes.length) {
          const read = store.get([1, ...key, index]);
          read.onsuccess = () => { result = read.result; };
        } else tx.abort();
      };
    });
  }
  async function expire() {
    await use("images", "readwrite", tx => {
      const store = tx.objectStore("images");
      const headers = store.openCursor(IDBKeyRange.bound([0], [0, []]));
      headers.onsuccess = () => {
        const cursor = headers.result;
        if (!cursor) return;
        if (Date.now() - cursor.value.updated >= ttl) {
          store.delete(assets(cursor.key.slice(1)));
          cursor.delete();
        }
        cursor.continue();
      };
    });
    const records = await list();
    for (const draft of records) {
      const maxAge = (draft.ready ? 7 * 24 : 1) * 3600 * 1000;
      if (Date.now() - draft.createdAt > maxAge) await remove(draft.id);
    }
  }
  return {get, put, image, imageKeys, putImage, remove, expire, list, checkpoint};
})();
