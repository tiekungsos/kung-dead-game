"""Smaller textures for phones: python -I tools/lite.py <in dir> <out dir> <colour size> <other size> [fold]
fold: the light mode never draws the finest zombie mesh, so point it at the middle one."""
import glob, io, json, os, struct, sys
from PIL import Image

src, out, base_px, rest_px = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]); fold = "fold" in sys.argv[5:]
os.makedirs(out, exist_ok=True)
for f in sorted(glob.glob(os.path.join(src, "*.glb"))):
    d = open(f, "rb").read(); n = struct.unpack("<I", d[12:16])[0]; j = json.loads(d[20:20 + n]); b = bytearray(d[28 + n:]); use = {}
    def mark(ref, px):
        if ref:
            t = j["textures"][ref["index"]]; i = t.get("source", t.get("extensions", {}).get("EXT_texture_webp", {}).get("source")); use[i] = max(use.get(i, 0), px)
    for m in j.get("materials", []):
        p = m.get("pbrMetallicRoughness", {}); mark(p.get("baseColorTexture"), base_px); mark(p.get("metallicRoughnessTexture"), rest_px); mark(m.get("normalTexture"), rest_px); mark(m.get("occlusionTexture"), rest_px); mark(m.get("emissiveTexture"), 256)
    for i, im in enumerate(j.get("images", [])):
        v = j["bufferViews"][im["bufferView"]]; o = v.get("byteOffset", 0); pic = Image.open(io.BytesIO(bytes(b[o:o + v["byteLength"]]))); px = use.get(i, rest_px)
        if max(pic.size) > px: pic = pic.resize((px, px), Image.LANCZOS)
        w = io.BytesIO(); pic.save(w, "WEBP", quality=80, method=6, exact=False); w = w.getvalue(); b += b"\0" * (-len(b) % 4); im["bufferView"] = len(j["bufferViews"]); im["mimeType"] = "image/webp"; j["bufferViews"].append({"buffer": 0, "byteOffset": len(b), "byteLength": len(w)}); b += w
    skinned = sorted((x for x in j.get("nodes", []) if "mesh" in x and "skin" in x), key=lambda x: x["name"])
    if fold and len(skinned) == 3:
        a, c = (j["meshes"][x["mesh"]]["primitives"] for x in skinned[:2]); assert len(a) == len(c) == 1
        if set(a[0]["attributes"]) == set(c[0]["attributes"]): a[0].update(attributes=c[0]["attributes"], indices=c[0]["indices"])
        else: print("not folded", f)
    b += b"\0" * (-len(b) % 4); j["buffers"][0]["byteLength"] = len(b); s = json.dumps(j).encode(); s += b" " * (-len(s) % 4)
    open(os.path.join(out, os.path.basename(f)), "wb").write(struct.pack("<III", 0x46546C67, 2, 28 + len(s) + len(b)) + struct.pack("<II", len(s), 0x4E4F534A) + s + struct.pack("<II", len(b), 0x004E4942) + bytes(b))
