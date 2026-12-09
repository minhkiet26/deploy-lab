"""Đọc nhiều câu trong MỘT lần gọi edge-tts rồi cắt ra từng file theo mốc câu (SentenceBoundary).

Giảm số lần gọi dịch vụ (bị giới hạn theo số lần gọi) khoảng 5 lần so với đọc từng câu.
Dùng: python tts_batch.py job.json
job.json: {"voice": "...", "rate": "+0%", "items": [{"text": "...", "out": "path.mp3"}, ...]}
In ra JSON: {"ok": true} hoặc {"ok": false, "error": "..."}.
"""
import asyncio, json, sys, unicodedata

import edge_tts

# Bảng bitrate (kbps) và tần số mẫu cho MPEG Layer III
BR = {1: [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320],
      2: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160]}
SR = {3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000]}


def frames(buf):
    """Trả về danh sách (vị trí byte, độ dài, thời lượng giây) của từng frame MP3."""
    out, i, n = [], 0, len(buf)
    while i + 4 <= n:
        if buf[i] != 0xFF or (buf[i + 1] & 0xE0) != 0xE0:
            i += 1
            continue
        ver = (buf[i + 1] >> 3) & 3          # 3 = MPEG1, 2 = MPEG2, 0 = MPEG2.5
        layer = (buf[i + 1] >> 1) & 3        # 1 = Layer III
        bri = buf[i + 2] >> 4
        sri = (buf[i + 2] >> 2) & 3
        pad = (buf[i + 2] >> 1) & 1
        if ver == 1 or layer != 1 or bri in (0, 15) or sri == 3:
            i += 1
            continue
        br = BR[1 if ver == 3 else 2][bri] * 1000
        sr = SR[ver][sri]
        spf = 1152 if ver == 3 else 576
        length = (144 if ver == 3 else 72) * br // sr + pad
        out.append((i, length, spf / sr))
        i += length
    return out


def norm(s):
    return "".join(ch for ch in unicodedata.normalize("NFC", s).lower() if ch.isalnum())


async def run(job):
    items = job["items"]
    text = " ".join(it["text"].strip() for it in items)
    # vị trí bắt đầu (theo chữ đã chuẩn hóa) của mỗi câu thoại trong chuỗi ghép
    starts, acc = [], 0
    for it in items:
        starts.append(acc)
        acc += len(norm(it["text"]))
    comm = edge_tts.Communicate(text, job["voice"], rate=job.get("rate", "+0%"), boundary="SentenceBoundary")
    audio, bounds = bytearray(), []
    async for ch in comm.stream():
        if ch["type"] == "audio":
            audio += ch["data"]
        elif ch["type"] == "SentenceBoundary":
            bounds.append((ch["offset"] / 1e7, (ch["offset"] + ch["duration"]) / 1e7, ch["text"]))
    if not audio or not bounds:
        raise RuntimeError("không nhận được âm thanh hoặc mốc câu")
    # gán từng mốc câu của dịch vụ vào câu thoại chứa nó (theo vị trí chữ)
    pos, item_of = 0, []
    for _, _, t in bounds:
        k = max(j for j, s in enumerate(starts) if s <= pos)
        item_of.append(k)
        pos += len(norm(t))
    if pos != acc:
        raise RuntimeError(f"lệch số chữ ({pos} != {acc})")
    if sorted(set(item_of)) != list(range(len(items))):
        raise RuntimeError("có câu thoại không nhận được mốc nào")
    # thời điểm cắt: giữa câu cuối của câu thoại trước và câu đầu của câu thoại sau
    cuts = [0.0]
    for k in range(1, len(items)):
        first = item_of.index(k)
        cuts.append((bounds[first - 1][1] + bounds[first][0]) / 2)
    fr = frames(bytes(audio))
    t, edges, ci = 0.0, [], 1
    for (p, ln, d) in fr:
        while ci < len(cuts) and t >= cuts[ci]:
            edges.append(p)
            ci += 1
        t += d
    while len(edges) < len(items) - 1:
        edges.append(len(audio))
    bounds_b = [0] + edges + [len(audio)]
    # kiểm tra: mỗi đoạn phải có độ dài hợp lý so với số chữ, không thì báo lỗi để đọc từng câu
    starts_t = [0.0]
    t = 0.0
    fi = 0
    for b in bounds_b[1:]:
        while fi < len(fr) and fr[fi][0] < b:
            t += fr[fi][2]
            fi += 1
        starts_t.append(t)
    for k, it in enumerate(items):
        dur = starts_t[k + 1] - starts_t[k]
        chars = max(1, len(norm(it["text"])))
        if dur < 0.4 or not (4 <= chars / dur <= 25):
            raise RuntimeError(f"đoạn {k} bất thường ({dur:.2f}s cho {chars} chữ)")
    for k, it in enumerate(items):
        with open(it["out"], "wb") as f:
            f.write(bytes(audio[bounds_b[k]:bounds_b[k + 1]]))


def main():
    job = json.load(open(sys.argv[1], encoding="utf-8"))
    try:
        asyncio.run(run(job))
        print(json.dumps({"ok": True}))
    except Exception as e:  # noqa: BLE001
        print(json.dumps({"ok": False, "error": f"{type(e).__name__}: {e}"}, ensure_ascii=False))


main()
