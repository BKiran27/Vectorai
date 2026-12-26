#!/usr/bin/env python3
"""Generate cross-platform Vectorai branding assets from site/assets/logo.svg."""

from pathlib import Path
import shutil
import struct
import io
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
SOURCE_SVG = ROOT / "site" / "assets" / "logo.svg"
BRAND_DIR = ROOT / "assets" / "branding"
APP_ICON_DIR = ROOT / "app" / "assets" / "icon"
APP_ICONS_DIR = ROOT / "app" / "assets" / "icons"


def render_logo_png(size: int) -> Image.Image:
    """Render site/assets/logo.svg geometry at 4x supersampling with transparent background."""
    scale = 4
    s = size * scale
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    r = round(16 / 64 * s)
    draw.rounded_rectangle([0, 0, s - 1, s - 1], radius=r, fill=(10, 10, 10, 255))
    pts = [(17, 18), (31.5, 48), (47, 18), (39.2, 18), (31.5, 34.4), (24.8, 18)]
    poly = [(x / 64 * s, y / 64 * s) for x, y in pts]
    draw.polygon(poly, fill=(255, 255, 255, 255))
    cx, cy, cr = 46.5 / 64 * s, 44.5 / 64 * s, 4.5 / 64 * s
    draw.ellipse([cx - cr, cy - cr, cx + cr, cy + cr], fill=(181, 227, 107, 255))
    return img.resize((size, size), Image.Resampling.LANCZOS)


def build_icns(dest: Path) -> None:
    """Build a valid Apple .icns file containing PNG icon chunks (16..1024px)."""
    chunks = [
        (b"icp4", 16),
        (b"icp5", 32),
        (b"icp6", 64),
        (b"ic07", 128),
        (b"ic08", 256),
        (b"ic09", 512),
        (b"ic10", 1024),
    ]
    body = bytearray()
    for ostype, size in chunks:
        buf = io.BytesIO()
        render_logo_png(size).save(buf, format="PNG")
        png_bytes = buf.getvalue()
        body.extend(ostype)
        body.extend(struct.pack(">I", 8 + len(png_bytes)))
        body.extend(png_bytes)
    header = b"icns" + struct.pack(">I", 8 + len(body))
    dest.write_bytes(header + body)


def main() -> None:
    assert SOURCE_SVG.is_file(), f"Missing authoritative logo: {SOURCE_SVG}"
    win_dir = BRAND_DIR / "windows"
    mac_dir = BRAND_DIR / "macos"
    lin_dir = BRAND_DIR / "linux"
    for d in (BRAND_DIR, win_dir, mac_dir, lin_dir, APP_ICON_DIR, APP_ICONS_DIR):
        d.mkdir(parents=True, exist_ok=True)

    # Copy authoritative SVG
    shutil.copyfile(SOURCE_SVG, BRAND_DIR / "logo.svg")
    shutil.copyfile(SOURCE_SVG, APP_ICON_DIR / "vouy.svg")
    shutil.copyfile(SOURCE_SVG, APP_ICONS_DIR / "mark.svg")

    # Windows multi-resolution ICO + PNGs
    img1024 = render_logo_png(1024)
    img256 = render_logo_png(256)
    img512 = render_logo_png(512)
    img64 = render_logo_png(64)

    ico_sizes = [(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)]
    img1024.save(win_dir / "vectorai.ico", format="ICO", sizes=ico_sizes)
    img1024.save(win_dir / "vectorai-1024.png", format="PNG")
    img256.save(win_dir / "vectorai-256.png", format="PNG")

    # Sync to app/assets/icon/
    shutil.copyfile(win_dir / "vectorai.ico", APP_ICON_DIR / "vouy.ico")
    img1024.save(APP_ICON_DIR / "AppIcon.png", format="PNG")
    img512.save(APP_ICON_DIR / "vouy-full.png", format="PNG")
    img64.save(APP_ICON_DIR / "tray.png", format="PNG")

    # macOS PNG + valid ICNS
    img1024.save(mac_dir / "AppIcon.png", format="PNG")
    build_icns(mac_dir / "AppIcon.icns")
    shutil.copyfile(mac_dir / "AppIcon.icns", APP_ICON_DIR / "AppIcon.icns")

    # Linux PNGs + .desktop entry
    for s in (16, 32, 48, 128, 256, 512):
        render_logo_png(s).save(lin_dir / f"vectorai-{s}.png", format="PNG")

    (lin_dir / "dev.vectorai.app.desktop").write_text(
        "[Desktop Entry]\n"
        "Type=Application\n"
        "Name=Vectorai\n"
        "Comment=Native AI desktop development environment\n"
        "Exec=vectorai\n"
        "Icon=vectorai\n"
        "Categories=Development;\n"
        "Terminal=false\n"
        "StartupWMClass=dev.vectorai.app\n",
        encoding="utf-8",
    )

    print("Generated all Vectorai branding assets in assets/branding/ and app/assets/icon/.")


if __name__ == "__main__":
    main()
