#!/usr/bin/env python3
"""居家肌力訓練資料庫：把人工整理的清單寫成網頁用的資料檔。

用法：python3 build.py        （需要 Pillow）

一、videos.json（影片）→ data.js
  id YouTube 影片 ID；short true＝短影音；lang zh/en/ja/ko…；seconds 片長；views／likes 整理當下的紀錄
  parts[] 肌群部位；pose 姿勢；level 難度；aud[] 對象；gear[] 器材；tags[] 標籤；note 一句話說明
  標題與頻道來自 YouTube oEmbed（快取在 raw/oembed.json）；抓不到的影片（下架／私人／不開放嵌入）自動略過。

二、moves.json（動作圖鑑）→ moves-data.js ＋ img/
  每個動作一張在 Gemini 網頁（Nano Banana 3）生成的兩格示意圖 raw/gen/strength_<id>.png（2496×1664，左＝起始、右＝終點，白底）：
    img/<id>-0.jpg 起始、-1.jpg 終點（各半張）、-2.jpg 整張（卡片縮圖）、<id>.gif 起始⇄終點的循環動圖
  pri[]／sec[] 是主要／輔助肌群的代號（見 MUSCLES），網頁用 body.js 的人體圖上色。
  who／left／right 是生圖提示詞，不輸出到網頁。
  還沒有示意圖的動作會略過並列出來。

三、img/part-<key>.jpg：首頁八張部位圖卡，用代表動作的終點圖疊上該部位的顏色。
"""
import json, os, subprocess, sys, time, urllib.parse

HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(HERE, "raw", "oembed.json")
PARTS = ["全身", "大腿", "臀部", "小腿腳踝", "核心", "背部", "胸肩", "手臂握力"]
POSES_V = {"坐椅子", "站姿", "地板", "綜合"}
POSES_M = {"坐椅子", "站姿", "地板"}
LEVELS = {"入門", "中等", "進階"}
AUDS = {"銀髮", "中高齡", "初學者", "衰弱或久坐", "團體帶領"}
GEARS_V = {"徒手", "椅子", "牆面", "彈力帶", "水瓶或啞鈴", "毛巾"}
GEARS_M = {"徒手", "椅子", "牆面", "彈力帶", "水瓶", "毛巾", "台階"}
MUSCLES = {"chest": "胸大肌", "abs": "腹直肌", "obliques": "腹斜肌", "biceps": "肱二頭肌", "triceps": "肱三頭肌",
           "forearm": "前臂肌群", "deltoids": "三角肌", "trapezius": "斜方肌", "upper-back": "上背肌群", "lower-back": "下背肌群",
           "gluteal": "臀肌", "quadriceps": "股四頭肌", "hamstring": "腿後肌", "adductors": "大腿內收肌", "calves": "小腿後側肌群", "tibialis": "脛前肌"}
# 部位圖卡：部位 → (檔名, 代表動作, 色塊顏色)
TILES = {"全身": ("whole", "squat_to_press", "#ffd84d"), "大腿": ("thigh", "chair_squat", "#8fd3ff"), "臀部": ("hip", "standing_hip_abduction", "#ffb3d1"),
         "小腿腳踝": ("calf", "heel_raise", "#b9ec6a"), "核心": ("core", "seated_lean_back", "#c9b3ff"), "背部": ("back", "band_pull_apart", "#7fe0c3"),
         "胸肩": ("chest", "wall_pushup", "#ffc078"), "手臂握力": ("arm", "bottle_curl", "#ff9d9d")}


def curl(*args):
    return subprocess.run(["curl", "-sL", "-m", "30", *args], capture_output=True, text=True)


def fetch(vid):
    q = urllib.parse.urlencode({"url": f"https://www.youtube.com/watch?v={vid}", "format": "json"})
    r = curl("-A", "strength-library-catalog", "https://www.youtube.com/oembed?" + q)
    try:
        d = json.loads(r.stdout)
        return {"title": d["title"], "channel": d["author_name"], "channelUrl": d["author_url"]}
    except Exception:  # Not Found = 已移除；Unauthorized = 不可嵌入或私人
        return {"error": (r.stdout or r.stderr or "no response").strip()[:80]}


def build_videos():
    path = os.path.join(HERE, "videos.json")
    if not os.path.exists(path):
        print("沒有 videos.json，略過影片")
        return
    vids = json.load(open(path, encoding="utf8"))
    ids = [v["id"] for v in vids]
    dup = {i for i in ids if ids.count(i) > 1}
    if dup:
        sys.exit(f"重複的影片 ID：{dup}")
    for v in vids:
        bad = (set(v["parts"]) - set(PARTS)) | ({v["pose"]} - POSES_V) | ({v["level"]} - LEVELS) | (set(v["aud"]) - AUDS) | (set(v["gear"]) - GEARS_V)
        if bad or not v["parts"] or not v["aud"] or not v["gear"] or not v.get("note"):
            sys.exit(f"{v['id']} 分類用了清單外的值或缺欄位：{bad}")
    cache = json.load(open(CACHE, encoding="utf8")) if os.path.exists(CACHE) else {}
    out, skipped = [], []
    for v in vids:
        vid = v["id"]
        if vid not in cache or "error" in cache[vid]:
            cache[vid] = fetch(vid)
            time.sleep(0.25)
        m = cache[vid]
        if "error" in m:
            skipped.append((vid, m["error"]))
            continue
        if v.get("short") and "vthumb" not in m:  # 少數短影音沒有直式縮圖（oar2）
            code = curl("-o", "/dev/null", "-w", "%{http_code}", "-I", f"https://i.ytimg.com/vi/{vid}/oar2.jpg").stdout.strip()
            if code in ("200", "404"):
                m["vthumb"] = code == "200"
        out.append({"id": vid, "vthumb": bool(m.get("vthumb")), "title": m["title"], "channel": m["channel"], "channelUrl": m["channelUrl"],
                    "short": bool(v.get("short")), "lang": v.get("lang", "zh"), "seconds": v.get("seconds"),
                    "views": v.get("views"), "likes": v.get("likes"),
                    "parts": v["parts"], "pose": v["pose"], "level": v["level"], "aud": v["aud"], "gear": v["gear"],
                    "tags": v.get("tags", []), "note": v["note"]})
    os.makedirs(os.path.dirname(CACHE), exist_ok=True)
    json.dump(cache, open(CACHE, "w", encoding="utf8"), ensure_ascii=False, indent=1)
    with open(os.path.join(HERE, "data.js"), "w", encoding="utf8") as f:
        f.write("// 由 build.py 產生，請勿手改\nwindow.STRENGTH_UPDATED = %s;\nwindow.STRENGTH_VIDEOS = %s;\n"
                % (json.dumps(time.strftime("%Y-%m-%d")), json.dumps(out, ensure_ascii=False, indent=1)))
    print(f"影片：寫入 {len(out)} 支（長 {sum(not v['short'] for v in out)}／短 {sum(v['short'] for v in out)}）；略過 {len(skipped)} 支")
    for s in skipped:
        print("  略過", *s)


def halves(mid):
    """兩格圖 → (起始, 終點, 整張)。中間的分隔線各讓掉一點。"""
    from PIL import Image
    im = Image.open(os.path.join(HERE, "raw", "gen", f"strength_{mid}.png")).convert("RGB")
    w, h = im.size
    gap = round(w * 0.006)
    return im.crop((0, 0, w // 2 - gap, h)), im.crop((w // 2 + gap, 0, w, h)), im


def move_images(mid):
    """-0 起始、-1 終點、-2 整張、.gif 動圖（起始停一下 → 淡入終點 → 停一下 → 淡回起始）"""
    names = [f"{mid}-0.jpg", f"{mid}-1.jpg", f"{mid}-2.jpg", f"{mid}.gif"]
    outs = [os.path.join(HERE, "img", n) for n in names]
    src = os.path.join(HERE, "raw", "gen", f"strength_{mid}.png")
    if all(os.path.exists(o) and os.path.getmtime(o) >= os.path.getmtime(src) for o in outs):
        return
    from PIL import Image
    a, b, whole = halves(mid)
    for part, out, width in zip((a, b, whole), outs, (480, 480, 640)):
        part.resize((width, round(part.height * width / part.width)), Image.LANCZOS).save(out, quality=84, optimize=True, progressive=True)
    size = (384, round(a.height * 384 / a.width))
    a, b = a.resize(size, Image.LANCZOS), b.resize(size, Image.LANCZOS)
    mids = [Image.blend(a, b, t) for t in (0.2, 0.5, 0.8)]
    frames = [a] + mids + [b] + mids[::-1]
    durs = [1100, 70, 70, 70, 1300, 70, 70, 70]
    # 全部影格共用同一組 96 色，檔案小、換格時顏色不會跳
    strip = Image.new("RGB", (size[0] * 2, size[1]))
    strip.paste(a, (0, 0)); strip.paste(b, (size[0], 0))
    pal = strip.quantize(colors=96, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    q = [f.quantize(palette=pal, dither=Image.Dither.NONE) for f in frames]
    q[0].save(outs[3], save_all=True, append_images=q[1:], duration=durs, loop=0, optimize=False, disposal=1)


def tiles():
    from PIL import Image, ImageChops
    for part, (key, mid, color) in TILES.items():
        src = os.path.join(HERE, "raw", "gen", f"strength_{mid}.png")
        out = os.path.join(HERE, "img", f"part-{key}.jpg")
        if not os.path.exists(src) or (os.path.exists(out) and os.path.getmtime(out) >= os.path.getmtime(src)):
            continue
        _, b, _ = halves(mid)
        side = b.height
        sq = Image.new("RGB", (side, side), "#fff")
        sq.paste(b, ((side - b.width) // 2, 0))
        sq = sq.resize((520, 520), Image.LANCZOS)
        ImageChops.multiply(sq, Image.new("RGB", sq.size, color)).save(out, quality=86, optimize=True, progressive=True)


def build_moves():
    moves = json.load(open(os.path.join(HERE, "moves.json"), encoding="utf8"))
    for key in ("id", "zh"):
        vals = [m[key] for m in moves]
        dup = {x for x in vals if vals.count(x) > 1}
        if dup:
            sys.exit(f"動作重複（{key}）：{dup}")
    for m in moves:
        bad = (set(m["parts"]) - set(PARTS)) | ({m["pose"]} - POSES_M) | ({m["gear"]} - GEARS_M) | ({m["level"]} - LEVELS) | (set(m["pri"] + m["sec"]) - set(MUSCLES))
        need = ("steps", "dose", "easier", "harder", "tip", "avoid", "pri")
        if bad or not m["parts"] or any(not m.get(k) for k in need) or set(m["pri"]) & set(m["sec"]):
            sys.exit(f"{m['id']} 欄位有問題：{bad}")
    os.makedirs(os.path.join(HERE, "img"), exist_ok=True)
    out, missing = [], []
    for m in moves:
        if not os.path.exists(os.path.join(HERE, "raw", "gen", f"strength_{m['id']}.png")):
            if not os.path.exists(os.path.join(HERE, "img", f"{m['id']}.gif")):
                missing.append(m["id"])
                continue
        else:
            move_images(m["id"])
        out.append({k: v for k, v in m.items() if k not in ("who", "left", "right")})
    tiles()
    with open(os.path.join(HERE, "moves-data.js"), "w", encoding="utf8") as f:
        f.write("// 由 build.py 產生，請勿手改\nwindow.STRENGTH_MUSCLES = %s;\nwindow.STRENGTH_MOVES = %s;\n"
                % (json.dumps(MUSCLES, ensure_ascii=False), json.dumps(out, ensure_ascii=False, indent=1)))
    print(f"動作：寫入 {len(out)} 個" + (f"；還沒有示意圖而略過 {len(missing)} 個：{missing}" if missing else ""))


if __name__ == "__main__":
    build_moves()
    build_videos()
