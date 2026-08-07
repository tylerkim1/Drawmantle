# -*- coding: utf-8 -*-
"""AI 그림 힌트 생성기.

Quick, Draw! 공개 데이터(구글, CC BY 4.0)에서 정답 라벨의 낙서를 몇 장 받아
로컬 SketchCLIP(CPU)으로 채점하고, 유사도 목표 대역(75~95, 이상 85)에 가장
가까운 한 장을 골라 public/hints/n{회차}.png 로 저장한다. 회차→점수 매니페스트는
lib/hint-sketches.ts 로 쓴다.

    .venv-sketchclip/Scripts/python.exe scripts/make_hint_sketches.py [--rounds 40]

**정답 단어·라벨은 절대 출력하지 않는다** — 회차 번호와 점수만 찍는다.
파일 이름에도 회차 번호만 쓴다.
"""
from __future__ import annotations

import argparse
import base64
import io
import json
import re
import sys
import urllib.parse
import urllib.request
from pathlib import Path

from PIL import Image, ImageDraw

sys.stdout.reconfigure(encoding="utf-8")
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))

ROW = re.compile(r"\{\s*word:\s*'([^']+)',\s*visionLabel:\s*'([^']+)',\s*category:\s*'([^']+)'\s*\}")

# 라벨 → Quick, Draw! 카테고리 이름이 다른 경우만 적는다. 나머지는 라벨 그대로 시도.
ALIASES = {
    "tv": "television",
    "sofa": "couch",
    "glasses": "eyeglasses",
    "plane": "airplane",
    "bike": "bicycle",
    "football": "soccer ball",
    "phone": "cellphone",
    "ship": "cruise ship",
    "turtle": "sea turtle",
}

TARGET = 85          # 이 점수에 가장 가까운 그림을 고른다
BAND = (70, 96)      # 대역 밖만 있으면 최고점을 쓴다
FLOOR = 60           # 이보다 낮으면 다른 걸 그린 그림이다 — 힌트로 쓰지 않는다
CANDIDATES = 4       # 후보 카테고리당 채점할 낙서 수
FETCH_BYTES = 400_000

def fetch_drawings(category: str) -> list[list[list[int]]]:
    """카테고리 ndjson 의 앞부분만 받아 낙서 몇 개를 꺼낸다. 없으면 []"""
    url = (
        "https://storage.googleapis.com/quickdraw_dataset/full/simplified/"
        + urllib.parse.quote(category)
        + ".ndjson"
    )
    req = urllib.request.Request(url, headers={"Range": f"bytes=0-{FETCH_BYTES}"})
    try:
        with urllib.request.urlopen(req, timeout=30) as res:
            blob = res.read()
    except Exception:
        return []
    lines = blob.split(b"\n")[:-1]  # 마지막 줄은 잘렸을 수 있다
    out = []
    for line in lines:
        try:
            d = json.loads(line)
        except Exception:
            continue
        if d.get("recognized"):
            out.append(d["drawing"])
    # 앞쪽에 몰린 같은 시기 그림만 쓰지 않도록 골고루 뽑는다
    if len(out) > CANDIDATES:
        step = len(out) // CANDIDATES
        out = [out[i * step] for i in range(CANDIDATES)]
    return out

def render(drawing: list[list[list[int]]], size: int = 448) -> Image.Image:
    img = Image.new("RGB", (size, size), "white")
    draw = ImageDraw.Draw(img)
    margin = size * 0.08
    scale = (size - margin * 2) / 255.0
    width = max(3, round(size / 90))
    for xs, ys in drawing:
        pts = [(margin + x * scale, margin + y * scale) for x, y in zip(xs, ys)]
        if len(pts) == 1:
            x, y = pts[0]
            draw.ellipse([x - width / 2, y - width / 2, x + width / 2, y + width / 2], fill="black")
        else:
            draw.line(pts, fill="black", width=width, joint="curve")
    return img

def to_data_url(img: Image.Image) -> str:
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode()

def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--rounds", type=int, default=40, help="1회차부터 여기까지 생성")
    ap.add_argument("--only", type=int, default=0, help="한 회차만 다시 생성")
    ap.add_argument("--rank", action="store_true", help="랭크 풀(lib/rank-words.ts)로 생성")
    args = ap.parse_args()

    pool = "rank" if args.rank else "normal"
    words_file = "rank-words.ts" if args.rank else "rounds.ts"
    prefix = "r" if args.rank else "n"
    manifest_const = "RANK_SKETCH_HINTS" if args.rank else "SKETCH_HINTS"

    rows = ROW.findall((ROOT / "lib" / words_file).read_text(encoding="utf-8"))
    assert len(rows) == 365, len(rows)

    # Quick, Draw! 345개 카테고리. 라벨과 정확히 같지 않아도 후보로 삼되,
    # **모델 점수로 걸러낸다** — 엉뚱한 그림은 낮은 점수를 받아 탈락한다.
    qd_path = ROOT / ".qd-categories.txt"
    qd = [l.strip() for l in qd_path.read_text(encoding="utf-8").splitlines() if l.strip()]
    qd_set = set(qd)

    def candidates_for(label: str) -> list[str]:
        l = label.lower().replace("-", " ")
        out = []
        alias = ALIASES.get(l)
        if alias:
            out.append(alias)
        if l in qd_set:
            out.append(l)
        for form in (l + "s", l[:-1] if l.endswith("s") else ""):
            if form in qd_set:
                out.append(form)
        head = l.split()[-1]
        out += [c for c in qd if c.split()[-1] == head]
        out += [c for c in qd if l in c or c in l]
        seen, uniq = set(), []
        for c in out:
            if c not in seen:
                seen.add(c)
                uniq.append(c)
        return uniq[:3]

    print("SketchCLIP 로딩(CPU)…", flush=True)
    import torch
    torch.set_num_threads(max(2, (torch.get_num_threads() or 4)))
    import sketchclip_worker
    # 워커의 디버그 로그에는 target=단어 가 찍힌다 — 터미널에 정답이 새므로 꺼 버린다.
    sketchclip_worker.log = lambda *a, **k: None
    inference = sketchclip_worker.Inference()
    print("준비 완료", flush=True)

    out_dir = ROOT / "public" / "hints"
    out_dir.mkdir(parents=True, exist_ok=True)

    manifest_path = ROOT / "lib" / "hint-sketches.ts"
    manifest_src = manifest_path.read_text(encoding="utf-8")
    existing: dict[int, int] = {}
    m = re.search(manifest_const + r": Record<number, number> = \{([^}]*)\}", manifest_src)
    if m:
        for part in m.group(1).split(","):
            part = part.strip()
            if ":" in part:
                k, v = part.split(":")
                existing[int(k)] = int(v)

    todo = [args.only] if args.only else range(1, args.rounds + 1)
    made = skipped = 0
    for round_no in todo:
        if not args.only and round_no in existing:
            continue  # 이미 있음
        word, label, _cat = rows[round_no - 1]
        scored = []
        for category in candidates_for(label):
            for d in fetch_drawings(category):
                img = render(d)
                try:
                    result = inference.score(to_data_url(img), [], label)
                except Exception as error:
                    print(f"#{round_no}: 채점 실패 ({type(error).__name__})", flush=True)
                    continue
                scored.append((result["score"], img))
            # 이미 충분히 좋은 그림을 찾았으면 다음 후보 카테고리는 보지 않는다.
            if any(s[0] >= TARGET for s in scored):
                break
        if not scored:
            print(f"#{round_no}: QD 후보 없음 — 건너뜀", flush=True)
            skipped += 1
            continue

        best = max(s[0] for s in scored)
        if best < FLOOR:
            # 엉뚱한 그림이다 — 힌트로 쓰면 오히려 방해가 되므로 버린다.
            print(f"#{round_no}: 최고 {best}점 < {FLOOR} — 버림", flush=True)
            skipped += 1
            continue

        in_band = [s for s in scored if BAND[0] <= s[0] <= BAND[1]]
        picks = in_band or scored
        score, img = min(picks, key=lambda s: abs(s[0] - TARGET))
        img.save(out_dir / f"{prefix}{round_no}.png")
        existing[round_no] = score
        made += 1
        print(f"#{round_no}: 후보 {len(scored)}장 → 채택 {score}점", flush=True)

    body = ", ".join(f"{k}: {v}" for k, v in sorted(existing.items()))
    updated = re.sub(
        manifest_const + r": Record<number, number> = \{[^}]*\}",
        manifest_const + ": Record<number, number> = { " + body + " }",
        manifest_path.read_text(encoding="utf-8"),
        count=1,
    )
    manifest_path.write_text(updated, encoding="utf-8")
    print(f"\n완료 — 생성 {made} · 건너뜀 {skipped} · 매니페스트 {len(existing)}개", flush=True)
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
