# -*- coding: utf-8 -*-
"""손으로 그린 AI 그림 힌트 생성기.

Quick, Draw! 에 없는 정답 단어는 make_hint_sketches.py 가 통째로 건너뛴다.
그 회차를 메우려고, 라벨별 획을 직접 정의해 렌더링하고 같은 SketchCLIP 으로
채점한다. **합격 기준(FLOOR)은 QD 파이프라인과 동일**하다 — 못 알아볼 그림은
낮은 점수를 받아 그대로 탈락한다.

    .venv-sketchclip/Scripts/python.exe scripts/make_drawn_hints.py          # 점수만
    .venv-sketchclip/Scripts/python.exe scripts/make_drawn_hints.py --write  # 합격분 저장

좌표계는 Quick, Draw! 와 같은 0~255. 렌더 규격(여백·선 두께·크기)도 맞춰
모델이 보기에 같은 종류의 입력이 되게 한다.
"""
from __future__ import annotations

import argparse
import base64
import io
import math
import re
import sys
from pathlib import Path

from PIL import Image, ImageDraw

sys.stdout.reconfigure(encoding="utf-8")
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))

ROW = re.compile(
    r"\{\s*word:\s*'([^']+)',\s*visionLabel:\s*'([^']+)',\s*category:\s*'([^']+)'\s*\}"
)

FLOOR = 60  # make_hint_sketches.py 와 동일한 합격선

# ── 획 만들기 도우미 (전부 0~255 좌표) ────────────────────────────────

from hint_drawings import DRAWINGS  # noqa: E402  (획 정의는 별도 모듈)


def render(strokes, size: int = 448, margin_frac: float = 0.08, width_mul: float = 1.0) -> Image.Image:
    """기본값은 make_hint_sketches.render 와 같은 규격(여백 8%, 선 두께 size/90)."""
    img = Image.new("RGB", (size, size), "white")
    draw = ImageDraw.Draw(img)
    margin = size * margin_frac
    scale = (size - margin * 2) / 255.0
    width = max(3, round(size / 90 * width_mul))
    for pts in strokes:
        p = [(margin + x * scale, margin + y * scale) for x, y in pts]
        if len(p) == 1:
            x, y = p[0]
            draw.ellipse([x - width / 2, y - width / 2, x + width / 2, y + width / 2], fill="black")
        else:
            draw.line(p, fill="black", width=width, joint="curve")
    return img


# 같은 획이라도 굵기·여백에 따라 모델 점수가 크게 갈린다. 몇 조합을 재보고
# 가장 좋은 것을 쓴다 — 사람이 그릴 때 펜을 바꿔 보는 것과 같다.
RENDER_MODES = [
    (0.08, 1.0),
    (0.08, 1.6),
    (0.04, 1.2),
    (0.16, 0.8),
]


def to_data_url(img: Image.Image) -> str:
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode()


def load_manifest(path: Path, const: str) -> dict[int, int]:
    text = path.read_text(encoding="utf-8")
    body = re.search(const + r"[^=]*=\s*\{([^}]*)\}", text).group(1)
    out = {}
    for part in body.split(","):
        if ":" in part:
            k, v = part.split(":")
            out[int(k.strip())] = int(v.strip())
    return out


def write_manifest(path: Path, const: str, data: dict[int, int]) -> None:
    text = path.read_text(encoding="utf-8")
    body = " ".join(f"{k}: {v}," for k, v in sorted(data.items())).rstrip(",")
    new = re.sub(
        const + r"([^=]*=\s*)\{[^}]*\}",
        lambda m: f"{const}{m.group(1)}{{ {body} }}",
        text,
        count=1,
    )
    path.write_text(new, encoding="utf-8")


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--rank", action="store_true", help="랭크 풀로 생성 (기본: 일반)")
    ap.add_argument("--write", action="store_true", help="합격분을 실제로 저장")
    ap.add_argument("--show-labels", action="store_true", help="점검용 — 라벨을 함께 출력")
    args = ap.parse_args()

    words_file = "rank-words.ts" if args.rank else "rounds.ts"
    prefix = "r" if args.rank else "n"
    const = "RANK_SKETCH_HINTS" if args.rank else "SKETCH_HINTS"

    rows = ROW.findall((ROOT / "lib" / words_file).read_text(encoding="utf-8"))
    manifest_path = ROOT / "lib" / "hint-sketches.ts"
    existing = load_manifest(manifest_path, const)

    # 라벨 → 아직 그림이 없는 회차
    targets: list[tuple[int, str]] = []
    for i, (_word, label, _cat) in enumerate(rows):
        round_no = i + 1
        if round_no in existing:
            continue
        if label in DRAWINGS:
            targets.append((round_no, label))

    if not targets:
        print("그릴 대상 없음 (모두 커버됐거나 정의된 획이 없음)")
        return 0

    print(f"대상 {len(targets)}개 · SketchCLIP 로딩(CPU)…")
    import sketchclip_worker

    sketchclip_worker.log = lambda *a, **k: None
    inference = sketchclip_worker.Inference()
    print("준비 완료\n")

    out_dir = ROOT / "public" / "hints"
    out_dir.mkdir(parents=True, exist_ok=True)

    passed = 0
    for round_no, label in targets:
        # 후보를 전부 채점해 가장 높은 것을 쓴다.
        scored = []
        for variant in DRAWINGS[label]:
            for margin_frac, width_mul in RENDER_MODES:
                img = render(variant, margin_frac=margin_frac, width_mul=width_mul)
                try:
                    scored.append((int(inference.score(to_data_url(img), [], label)["score"]), img))
                except Exception as exc:  # noqa: BLE001
                    print(f"#{round_no}: 채점 실패 — {exc}")
                    break
        if not scored:
            continue
        score, img = max(scored, key=lambda s: s[0])

        tag = f" [{label}]" if args.show_labels else ""
        if len(scored) > 1:
            tag += f" (최고 {score} / 후보 {len(scored)}장)"
        if score < FLOOR:
            print(f"#{round_no}: {score}점 < {FLOOR} — 버림{tag}")
            continue

        passed += 1
        print(f"#{round_no}: {score}점 — 채택{tag}")
        if args.write:
            img.save(out_dir / f"{prefix}{round_no}.png")
            existing[round_no] = score

    if args.write and passed:
        write_manifest(manifest_path, const, existing)
        print(f"\n매니페스트 갱신 — 총 {len(existing)}개")
    print(f"\n합격 {passed} / 시도 {len(targets)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
