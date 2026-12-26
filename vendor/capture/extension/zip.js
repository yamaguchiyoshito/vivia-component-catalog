/* ZIP32 store and optional raw DEFLATE. */
(() => {
  "use strict";
  const VERSION = "store";
  const LIMIT = 0xFFFFFFFF;

  const CRC_TABLE = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
    CRC_TABLE[n] = c >>> 0;
  }

  function crc32(bytes) {
    let crc = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) crc = CRC_TABLE[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }

  function toBytes(data) {
    if (data == null) return new Uint8Array(0);
    if (typeof data === "string") return new TextEncoder().encode(data);
    if (data instanceof Uint8Array) return data;
    if (data instanceof ArrayBuffer) return new Uint8Array(data);
    if (ArrayBuffer.isView(data)) return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
    throw new Error("ZIP に入れられない内容です（文字列かバイト列を渡してください）。");
  }

  // MS-DOS date and time fields; the format has no time zone, so the local time is written.
  function dosDateTime(date) {
    const year = Math.min(2107, Math.max(1980, date.getFullYear()));
    const time = (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1);
    const day = ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
    return {time, date: day};
  }

  function checkName(name, seen) {
    if (typeof name !== "string" || !name || name.endsWith("/")) throw new Error("ZIP 内のファイル名が空です。");
    if (/[\x00-\x1f:]/.test(name) || name.startsWith("/") || name.includes("\\") || name.split("/").some(part => part === "" || part === "." || part === "..")) {
      throw new Error("ZIP 内のファイル名に使えない経路があります（" + name + "）。");
    }
    if (seen.has(name)) throw new Error("ZIP 内のファイル名が重複しています（" + name + "）。");
    seen.add(name);
  }

  class Writer {
    constructor(size) { this.view = new DataView(new ArrayBuffer(size)); this.bytes = new Uint8Array(this.view.buffer); this.offset = 0; }
    u16(value) { this.view.setUint16(this.offset, value, true); this.offset += 2; }
    u32(value) { this.view.setUint32(this.offset, value >>> 0, true); this.offset += 4; }
    put(bytes) { this.bytes.set(bytes, this.offset); this.offset += bytes.length; }
  }

function header(e, central) {
    const out = new Writer((central ? 46 : 30) + e.name.length);
    out.u32(central ? 0x02014B50 : 0x04034B50);
    if (central) out.u16(20);
    out.u16(20); out.u16(0x0800); out.u16(e.method);
    out.u16(e.time); out.u16(e.date); out.u32(e.crc);
    out.u32(e.packed); out.u32(e.size); out.u16(e.name.length); out.u16(0);
    if (central) {
      out.u16(0); out.u16(0); out.u16(0); out.u32(0); out.u32(e.offset);
    }
    out.put(e.name);
    return out.bytes;
  }

  function archive(date) {
    const parts = [], directory = [], seen = new Set();
    const encoder = new TextEncoder();
    let offset = 0, length = 0;
    return {
      add(file, raw, packed = raw, asBlob = false) {
        checkName(file.name, seen);
        const name = encoder.encode(file.name);
        if (name.length > 65535 || seen.size > 65535 || raw.length > LIMIT) throw Error("ZIP32 の上限を超えました。");
        const entry = {name, offset, size:raw.length, packed:packed.length, method:packed===raw ? 0 : 8,
          crc:crc32(raw), ...dosDateTime(file.date || date || new Date())};
        const local = header(entry, false), central = header(entry, true);
        const payload = !asBlob ? packed : packed===raw && file.data instanceof Blob ?
          file.data : new Blob([packed]);
        parts.push(local, payload);
        directory.push(central);
        offset += local.length + packed.length;
        length += central.length;
        if (offset + length + 22 > LIMIT) throw Error("ZIP が大きすぎます。");
        return entry.crc;
      },
      finish() {
        const end = new Writer(22);
        end.u32(0x06054B50); end.u16(0); end.u16(0);
        end.u16(seen.size); end.u16(seen.size); end.u32(length); end.u32(offset); end.u16(0);
        return parts.concat(directory, end.bytes);
      }
    };
  }
  function build(files, options = {}) {
    if (!Array.isArray(files) || !files.length) throw Error("ZIP に入れるファイルがありません。");
    const zip = archive(options.date);
    for (const file of files) zip.add(file,toBytes(file.data));
    const parts = zip.finish();
    const writer = new Writer(parts.reduce((n,p)=>n+p.length,0));
    for (const part of parts) writer.put(part);
    return writer.bytes;
  }
  async function compress(bytes) {
    if (bytes.length < 4096 || !globalThis.CompressionStream) return bytes;
    let stream;
    try { stream = new CompressionStream("deflate-raw"); } catch { return bytes; }
    const compressed = await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer();
    return compressed.byteLength < bytes.length ? new Uint8Array(compressed) : bytes;
  }
  async function pack(files, {validation={}, unsupported={}, check=()=>{}, progress=()=>{}} = {}) {
    if (!files.length) throw Error("ZIP に入れるファイルがありません。");
    const zip = archive(), entries = [];
    const names = new Set(files.map(f=>f.name));
    const references = [...(files.find(f=>f.name==="document.md")?.data || "").matchAll(/\]\(((?:r\d+\/)?(?:figures|data)\/[^)]+)\)/g)];
    if (references.some(m=>!names.has(m[1]))) throw Error("ZIP 内の参照先がありません。");
    const json = (name,value)=>({name,data:JSON.stringify(value,null,2)+"\n"});
    let last = performance.now();
    for (const file of [...files,json("validation.json",{...validation,references:references.length}),
        json("diagnostics/unsupported.json",unsupported)]) {
      check();
      const bytes = file.data instanceof Blob ? new Uint8Array(await file.data.arrayBuffer()) : toBytes(file.data);
      const [digest,packed] = await Promise.all([
        crypto.subtle.digest("SHA-256",bytes),
        /\.(png|gif|jpg|webp)$/i.test(file.name) ? bytes : compress(bytes)
      ]);
      const crc = zip.add(file,bytes,packed,true);
      entries.push({name:file.name,size:bytes.length,crc32:crc.toString(16).padStart(8,"0"),
        sha256:Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("")});
      if (performance.now()-last > 32) {
        progress(entries.length,files.length+2);
        await new Promise(resolve=>setTimeout(resolve,0));
        last = performance.now();
      }
    }
    check();
    const manifest = json("manifest.json",{version:1,entries});
    zip.add(manifest,toBytes(manifest.data));
    return new Blob(zip.finish(),{type:"application/zip"});
  }
  globalThis.ViviaZip = {build, pack, crc32, VERSION};
})();
