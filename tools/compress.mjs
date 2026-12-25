// Shrink every GLB: node tools/compress.mjs <in dir> <out dir>
// Meshopt streams with float positions kept as floats (rounded by an exponent filter), so the game can
// go on reading raw geometry and sharing one skeleton. Textures are passed through.
import { MeshoptEncoder as E } from 'meshoptimizer/encoder';
import fs from 'node:fs';
import path from 'node:path';

await E.ready;
const [src, out] = process.argv.slice(2), SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }, TYPE = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const pad = (n, k = 4) => (k - (n % k)) % k;
let before = 0, after = 0;
for (const f of fs.readdirSync(src).filter((x) => x.endsWith('.glb'))) {
  const d = fs.readFileSync(path.join(src, f)), jl = d.readUInt32LE(12), j = JSON.parse(d.subarray(20, 20 + jl)), bin = d.subarray(28 + jl), A = j.accessors ?? [], chunks = [], views = [], first = A.length; let off = 0;
  const read = (a) => { const v = j.bufferViews[a.bufferView], T = TYPE[a.componentType], n = SIZE[a.type], s = (v.byteOffset ?? 0) + (a.byteOffset ?? 0), st = v.byteStride ?? T.BYTES_PER_ELEMENT * n, o = new T(a.count * n); for (let i = 0; i < a.count; i++) o.set(new T(bin.buffer.slice(bin.byteOffset + s + i * st, bin.byteOffset + s + i * st + T.BYTES_PER_ELEMENT * n)), i * n); return o; };
  const push = (buf, extra = {}) => { const b = Buffer.from(buf.buffer, buf.byteOffset, buf.byteLength); chunks.push(b, Buffer.alloc(pad(b.length))); views.push({ buffer: 0, byteOffset: off, byteLength: b.length, ...extra }); off += b.length + pad(b.length); return views.length - 1; };
  let fall = 0; const pack = (raw, count, stride, mode, filter, target) => { const u8 = new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength), enc = E.encodeGltfBuffer(u8, count, stride, mode), v = push(enc); const ext = { buffer: 0, byteOffset: views[v].byteOffset, byteLength: enc.length, byteStride: stride, count, mode }; if (filter) ext.filter = filter; views[v] = { buffer: 1, byteOffset: fall, byteLength: count * stride, ...(target === 34962 ? { byteStride: stride } : {}), target, extensions: { EXT_meshopt_compression: ext } }; fall += count * stride + pad(count * stride); return v; };
  const done = new Map(), use = new Set();
  for (const m of j.meshes ?? []) for (const p of m.primitives) {
    const keys = Object.keys(p.attributes), id = keys.map((k) => p.attributes[k]).join(); use.add(p.indices); let remap = done.get(id); const n = A[p.attributes.POSITION].count, idx = Uint32Array.from(p.indices === undefined ? Array.from({ length: n }, (_, i) => i) : read(A[p.indices]));
    if (!remap) { const [r, unique] = E.reorderMesh(idx, true, true); remap = { r, unique, acc: {} }; done.set(id, remap);
      for (const k of keys) { const a = A[p.attributes[k]], c = SIZE[a.type], s = read(a), t = new Float32Array(unique * c), norm = a.normalized ? { 5121: 255, 5123: 65535 }[a.componentType] : 1; for (let i = 0; i < n; i++) if (r[i] !== 0xffffffff) for (let q = 0; q < c; q++) t[r[i] * c + q] = s[i * c + q] / norm;
        let acc; const base = { count: unique, type: a.type };
        if (k === 'POSITION' || k.startsWith('TEXCOORD') || k === '_ZONE' || k === '_GLOW' || k === '_CORE' || k === '_WIND') { const e = E.encodeFilterExp(t, unique, c * 4, k === 'POSITION' ? 14 : 13, 'SharedComponent'); acc = { ...base, componentType: 5126, bufferView: pack(e, unique, c * 4, 'ATTRIBUTES', 'EXPONENTIAL', 34962) }; if (k === 'POSITION') { acc.min = a.min; acc.max = a.max; } }
        else if (k === 'NORMAL') { const v4 = new Float32Array(unique * 4); for (let i = 0; i < unique; i++) { const l = Math.hypot(t[i * 3], t[i * 3 + 1], t[i * 3 + 2]) || 1; for (let q = 0; q < 3; q++) v4[i * 4 + q] = t[i * 3 + q] / l; } acc = { ...base, componentType: 5120, normalized: true, bufferView: pack(E.encodeFilterOct(v4, unique, 4, 8), unique, 4, 'ATTRIBUTES', 'OCTAHEDRAL', 34962) }; }
        else if (k.startsWith('COLOR')) { const q = new Uint16Array(unique * 4).fill(65535); for (let i = 0; i < unique; i++) for (let e = 0; e < c; e++) q[i * 4 + e] = Math.round(Math.min(1, t[i * c + e]) * 65535); acc = { ...base, type: 'VEC4', componentType: 5123, normalized: true, bufferView: pack(q, unique, 8, 'ATTRIBUTES', undefined, 34962) }; }
        else { const w = k.startsWith('WEIGHTS'), four = new Uint8Array(unique * 4); for (let i = 0; i < unique; i++) { if (w) { let sum = 0, big = 0; const q8 = [0, 1, 2, 3].map((q) => Math.round(t[i * 4 + q] * 255)); q8.forEach((v, q) => { sum += v; if (v > q8[big]) big = q; }); q8[big] += 255 - sum; four.set(q8, i * 4); } else for (let q = 0; q < c; q++) four[i * 4 + q] = Math.max(0, Math.min(255, Math.round(t[i * c + q]))); } acc = { ...base, componentType: 5121, ...(w ? { normalized: true } : {}), bufferView: pack(four, unique, 4, 'ATTRIBUTES', undefined, 34962) }; }
        A.push(acc); remap.acc[k] = A.length - 1; }
    } else for (let i = 0; i < idx.length; i++) idx[i] = remap.r[idx[i]];
    const wide = remap.unique > 65535, ix = wide ? idx : Uint16Array.from(idx); A.push({ count: idx.length, type: 'SCALAR', componentType: wide ? 5125 : 5123, bufferView: pack(ix, idx.length, wide ? 4 : 2, 'TRIANGLES', undefined, 34963) }); p.indices = A.length - 1; p.attributes = { ...remap.acc };
  }
  // drop accessors nobody reads any more, keep animation and skin data as it was
  const live = new Set(); for (const m of j.meshes ?? []) for (const p of m.primitives) { live.add(p.indices); Object.values(p.attributes).forEach((v) => live.add(v)); } for (const s of j.skins ?? []) if (s.inverseBindMatrices !== undefined) live.add(s.inverseBindMatrices); for (const a of j.animations ?? []) for (const s of a.samplers) { live.add(s.input); live.add(s.output); }
  const map = new Map(), next = []; A.forEach((a, i) => { if (!live.has(i)) return; if (i < first) { const v = push(read(a)); a = { ...a, bufferView: v }; delete a.byteOffset; } map.set(i, next.length); next.push(a); });
  for (const m of j.meshes ?? []) for (const p of m.primitives) { p.indices = map.get(p.indices); for (const k in p.attributes) p.attributes[k] = map.get(p.attributes[k]); } for (const s of j.skins ?? []) if (s.inverseBindMatrices !== undefined) s.inverseBindMatrices = map.get(s.inverseBindMatrices); for (const a of j.animations ?? []) for (const s of a.samplers) { s.input = map.get(s.input); s.output = map.get(s.output); }
  for (const im of j.images ?? []) { const v = j.bufferViews[im.bufferView]; im.bufferView = push(new Uint8Array(bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength))); }
  j.accessors = next; j.bufferViews = views; j.buffers = [{ byteLength: off }, ...(fall ? [{ byteLength: fall, extensions: { EXT_meshopt_compression: { fallback: true } } }] : [])]; if (fall) for (const k of ['extensionsUsed', 'extensionsRequired']) j[k] = [...new Set([...(j[k] ?? []), 'EXT_meshopt_compression'])]; j.extensionsUsed = [...new Set([...(j.extensionsUsed ?? []), 'KHR_mesh_quantization'])]; j.extensionsRequired = [...new Set([...(j.extensionsRequired ?? []), 'KHR_mesh_quantization'])];
  let js = Buffer.from(JSON.stringify(j)); js = Buffer.concat([js, Buffer.alloc(pad(js.length), 32)]); const body = Buffer.concat(chunks), h = Buffer.alloc(20); h.writeUInt32LE(0x46546c67, 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + js.length + body.length, 8); h.writeUInt32LE(js.length, 12); h.writeUInt32LE(0x4e4f534a, 16); const h2 = Buffer.alloc(8); h2.writeUInt32LE(body.length, 0); h2.writeUInt32LE(0x004e4942, 4); fs.mkdirSync(out, { recursive: true }); const res = Buffer.concat([h, js, h2, body]); fs.writeFileSync(path.join(out, f), res); before += d.length; after += res.length;
}
console.log(src, (before / 1e6).toFixed(1), '->', (after / 1e6).toFixed(1), 'MB');
