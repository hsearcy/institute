#!/usr/bin/env python3
"""Convert PNG-embedded Ink Studio GLB textures to EXT_texture_webp for web/public/assets/monsters/*.glb."""
import json
import os
import struct
import subprocess
import sys
import tempfile


def convert_png_to_webp(png_bytes: bytes, quality: int = 90) -> bytes:
    with tempfile.NamedTemporaryFile(suffix=".png", delete=False) as fin:
        fin.write(png_bytes)
        in_path = fin.name
    out_path = in_path + ".webp"
    try:
        subprocess.run(
            ["convert", in_path, "-quality", str(quality), out_path],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.PIPE,
        )
        with open(out_path, "rb") as fout:
            return fout.read()
    finally:
        for p in (in_path, out_path):
            if os.path.exists(p):
                os.unlink(p)


def pack_glb_webp(src_glb: str, dst_glb: str) -> None:
    data = open(src_glb, "rb").read()
    magic, version, total_len = struct.unpack("<4sII", data[:12])
    if magic != b"glTF" or version != 2:
        raise ValueError(f"Not a GLB v2 file: {src_glb}")

    pos = 12
    json_bytes = None
    bin_bytes = b""
    while pos < len(data):
        chunk_len, chunk_type = struct.unpack("<I4s", data[pos : pos + 8])
        chunk_data = data[pos + 8 : pos + 8 + chunk_len]
        if chunk_type == b"JSON":
            json_bytes = chunk_data
        elif chunk_type == b"BIN\x00":
            bin_bytes = chunk_data
        pos += 8 + chunk_len

    gltf = json.loads(json_bytes.decode("utf-8"))
    images = gltf.get("images", [])
    buffer_views = gltf.get("bufferViews", [])
    if not images:
        raise ValueError(f"No images in {src_glb}")

    image_bv_indices = {img["bufferView"] for img in images if "bufferView" in img}

    new_bin = bytearray()
    bv_map = {}

    for idx, bv in enumerate(buffer_views):
        if idx in image_bv_indices:
            continue
        start = bv.get("byteOffset", 0)
        length = bv["byteLength"]
        while len(new_bin) % 4 != 0:
            new_bin.append(0)
        new_offset = len(new_bin)
        new_bin.extend(bin_bytes[start : start + length])
        bv_map[idx] = (new_offset, length)

    for img in images:
        bv_idx = img.get("bufferView")
        if bv_idx is None:
            continue
        bv = buffer_views[bv_idx]
        start = bv.get("byteOffset", 0)
        length = bv["byteLength"]
        raw = bin_bytes[start : start + length]
        name = (img.get("name") or "").lower()
        quality = 94 if ("normal" in name or "roughness" in name) else 90
        if img.get("mimeType") == "image/png":
            webp = convert_png_to_webp(raw, quality=quality)
            img["mimeType"] = "image/webp"
        else:
            webp = raw
        while len(new_bin) % 4 != 0:
            new_bin.append(0)
        new_offset = len(new_bin)
        new_bin.extend(webp)
        bv_map[bv_idx] = (new_offset, len(webp))

    for idx, bv in enumerate(buffer_views):
        new_offset, new_len = bv_map[idx]
        bv["byteOffset"] = new_offset
        bv["byteLength"] = new_len

    while len(new_bin) % 4 != 0:
        new_bin.append(0)

    if gltf.get("buffers"):
        gltf["buffers"][0]["byteLength"] = len(new_bin)

    for tex in gltf.get("textures", []):
        if "source" in tex:
            src = tex.pop("source")
            tex.setdefault("extensions", {})["EXT_texture_webp"] = {"source": src}

    ext_used = gltf.setdefault("extensionsUsed", [])
    if "EXT_texture_webp" not in ext_used:
        ext_used.append("EXT_texture_webp")

    out_json = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    while len(out_json) % 4 != 0:
        out_json += b" "

    total = 12 + 8 + len(out_json) + 8 + len(new_bin)
    os.makedirs(os.path.dirname(dst_glb), exist_ok=True)
    with open(dst_glb, "wb") as f:
        f.write(struct.pack("<4sII", b"glTF", 2, total))
        f.write(struct.pack("<I4s", len(out_json), b"JSON"))
        f.write(out_json)
        f.write(struct.pack("<I4s", len(new_bin), b"BIN\x00"))
        f.write(new_bin)

    src_kb = os.path.getsize(src_glb) / 1024
    dst_kb = os.path.getsize(dst_glb) / 1024
    print(f"[pack-glb-webp] {os.path.basename(dst_glb)}: {src_kb:.1f} KB -> {dst_kb:.1f} KB ({len(images)} WebP maps)")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        print("Usage: pack-glb-webp.py <src.glb> <dst.glb>")
        sys.exit(1)
    pack_glb_webp(sys.argv[1], sys.argv[2])
