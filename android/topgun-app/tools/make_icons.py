#!/usr/bin/env python3
"""TOPGUN 작전앱 런처 아이콘 생성.

원본: deploy-portfolio/topgun-app/assets (PWA 아이콘)
  - icon-512.png          : 풀블리드 패치 (레거시 아이콘용)
  - icon-maskable-512.png : 안전 영역(61%) 안에 패치가 들어간 마스커블 (적응형 아이콘 전경용)

산출: app/src/main/res/mipmap-*/ic_launcher.png, ic_launcher_foreground.png

사용:
  python3 tools/make_icons.py /path/to/topgun-app/assets
"""
import os
import sys

from PIL import Image, ImageChops

DENSITIES = {
    "mdpi": 1.0,
    "hdpi": 1.5,
    "xhdpi": 2.0,
    "xxhdpi": 3.0,
    "xxxhdpi": 4.0,
}
BG = (10, 12, 15)
OUT_ROOT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
                        "app", "src", "main", "res")


def content_bbox(img):
    """배경색과 다른 픽셀의 경계 상자."""
    bg = Image.new("RGB", img.size, BG)
    diff = ImageChops.difference(img.convert("RGB"), bg).convert("L")
    mask = diff.point(lambda v: 255 if v > 12 else 0)
    return mask.getbbox()


def main():
    src = sys.argv[1] if len(sys.argv) > 1 else "deploy-portfolio/topgun-app/assets"
    legacy_src = Image.open(os.path.join(src, "icon-512.png")).convert("RGB")
    maskable = Image.open(os.path.join(src, "icon-maskable-512.png")).convert("RGB")

    bbox = content_bbox(maskable)
    patch = maskable.crop(bbox).convert("RGBA")

    for density, scale in DENSITIES.items():
        folder = os.path.join(OUT_ROOT, "mipmap-" + density)
        os.makedirs(folder, exist_ok=True)

        legacy_size = int(round(48 * scale))
        legacy = legacy_src.resize((legacy_size, legacy_size), Image.LANCZOS)
        legacy.save(os.path.join(folder, "ic_launcher.png"), "PNG", optimize=True)

        # 적응형 전경: 108dp 캔버스의 62%를 패치가 차지하도록 투명 배경에 배치
        fg_size = int(round(108 * scale))
        canvas = Image.new("RGBA", (fg_size, fg_size), (0, 0, 0, 0))
        inner = int(round(fg_size * 0.62))
        art = patch.resize((inner, inner), Image.LANCZOS)
        offset = (fg_size - inner) // 2
        canvas.paste(art, (offset, offset), art)
        canvas.save(os.path.join(folder, "ic_launcher_foreground.png"), "PNG", optimize=True)

    print("icons written to", OUT_ROOT)


if __name__ == "__main__":
    main()
