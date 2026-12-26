#!/usr/bin/env python3
"""Validate Vectorai branding assets and packaged desktop artifacts."""

import argparse
from pathlib import Path
import plistlib
import struct
import sys

ROOT = Path(__file__).resolve().parent.parent


def check_icns(path: Path) -> None:
    data = path.read_bytes()
    assert data[:4] == b"icns" and len(data) > 1000, f"Invalid ICNS file: {path}"
    total_len = struct.unpack(">I", data[4:8])[0]
    assert total_len == len(data), f"Corrupt ICNS length in {path}"
    types = set()
    pos = 8
    while pos + 8 <= len(data):
        t = data[pos : pos + 4]
        sz = struct.unpack(">I", data[pos + 4 : pos + 8])[0]
        assert sz >= 8, f"Invalid ICNS chunk size in {path}"
        types.add(t)
        pos += sz
    for req in (b"ic07", b"ic08", b"ic09", b"ic10"):
        assert req in types, f"Missing {req!r} icon size in {path}"


def check_ico(path: Path) -> None:
    data = path.read_bytes()
    reserved, img_type, count = struct.unpack("<HHH", data[:6])
    assert reserved == 0 and img_type == 1 and count >= 5, f"Invalid multi-res ICO: {path} (count={count})"


def check_pe_has_icon(exe_path: Path) -> None:
    """Verify a Windows PE executable contains an RT_GROUP_ICON (14) resource."""
    data = exe_path.read_bytes()
    assert data[:2] == b"MZ", f"Not a PE executable: {exe_path}"
    pe_offset = struct.unpack("<I", data[0x3C:0x40])[0]
    assert data[pe_offset : pe_offset + 4] == b"PE\x00\x00", f"Invalid PE header: {exe_path}"
    num_sections = struct.unpack("<H", data[pe_offset + 6 : pe_offset + 8])[0]
    opt_size = struct.unpack("<H", data[pe_offset + 20 : pe_offset + 22])[0]
    opt_start = pe_offset + 24
    magic = struct.unpack("<H", data[opt_start : opt_start + 2])[0]
    # DataDirectory[2] is Resource Table (RVA, Size)
    dd_offset = opt_start + (112 if magic == 0x20B else 96) + 2 * 8
    rsrc_rva, rsrc_size = struct.unpack("<II", data[dd_offset : dd_offset + 8])
    assert rsrc_rva != 0 and rsrc_size != 0, f"No .rsrc resource directory in {exe_path}"

    sec_start = opt_start + opt_size
    rsrc_raw = None
    for i in range(num_sections):
        off = sec_start + i * 40
        vsize, vaddr, raw_size, raw_ptr = struct.unpack("<IIII", data[off + 8 : off + 24])
        if vaddr <= rsrc_rva < vaddr + max(vsize, raw_size):
            rsrc_raw = raw_ptr + (rsrc_rva - vaddr)
            break
    assert rsrc_raw is not None, f"Could not map .rsrc section in {exe_path}"

    named_cnt, id_cnt = struct.unpack("<HH", data[rsrc_raw + 12 : rsrc_raw + 16])
    entry_off = rsrc_raw + 16 + named_cnt * 8
    ids = set()
    for i in range(id_cnt):
        res_id = struct.unpack("<I", data[entry_off + i * 8 : entry_off + i * 8 + 4])[0]
        ids.add(res_id)
    assert 3 in ids and 14 in ids, f"Executable {exe_path} missing RT_ICON (3) or RT_GROUP_ICON (14); found IDs={sorted(ids)}"


def check_base_branding() -> None:
    site_logo = ROOT / "site" / "assets" / "logo.svg"
    brand_logo = ROOT / "assets" / "branding" / "logo.svg"
    assert site_logo.is_file() and brand_logo.is_file(), "Missing logo.svg"
    assert site_logo.read_bytes() == brand_logo.read_bytes(), "assets/branding/logo.svg out of sync with site/assets/logo.svg"

    check_ico(ROOT / "assets" / "branding" / "windows" / "vectorai.ico")
    check_ico(ROOT / "app" / "assets" / "icon" / "vouy.ico")
    check_icns(ROOT / "assets" / "branding" / "macos" / "AppIcon.icns")
    check_icns(ROOT / "app" / "assets" / "icon" / "AppIcon.icns")

    for s in (16, 32, 48, 128, 256, 512):
        p = ROOT / "assets" / "branding" / "linux" / f"vectorai-{s}.png"
        assert p.is_file() and p.stat().st_size > 100, f"Missing Linux icon: {p}"

    desktop = (ROOT / "assets" / "branding" / "linux" / "dev.vectorai.app.desktop").read_text(encoding="utf-8")
    assert "Name=Vectorai" in desktop and "Icon=vectorai" in desktop, "Invalid desktop entry"

    iss = (ROOT / "app" / "installer" / "vouy.iss").read_text(encoding="utf-8")
    assert "SetupIconFile=" in iss and "AppName=Vectorai" in iss, "Inno Setup missing SetupIconFile or AppName=Vectorai"


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--windows-exe", type=Path)
    parser.add_argument("--windows-installer", type=Path)
    parser.add_argument("--macos-app", type=Path)
    parser.add_argument("--linux-appdir", type=Path)
    args = parser.parse_args()

    check_base_branding()

    if args.windows_exe:
        check_pe_has_icon(args.windows_exe)
        print(f"OK: Windows PE icon resource verified in {args.windows_exe}")

    if args.windows_installer:
        assert args.windows_installer.is_file() and args.windows_installer.stat().st_size > 5_000_000, (
            f"Invalid Windows installer: {args.windows_installer}"
        )
        print(f"OK: Windows installer verified at {args.windows_installer}")

    if args.macos_app:
        plist_path = args.macos_app / "Contents" / "Info.plist"
        assert plist_path.is_file(), f"Missing Info.plist: {plist_path}"
        plist = plistlib.loads(plist_path.read_bytes())
        assert plist.get("CFBundleName") == "Vectorai", f"Unexpected CFBundleName: {plist.get('CFBundleName')}"
        assert plist.get("CFBundleIconFile") == "AppIcon", f"Unexpected CFBundleIconFile: {plist.get('CFBundleIconFile')}"
        exe = args.macos_app / "Contents" / "MacOS" / plist["CFBundleExecutable"]
        assert exe.is_file(), f"Missing macOS executable: {exe}"
        icns = args.macos_app / "Contents" / "Resources" / "AppIcon.icns"
        check_icns(icns)
        print(f"OK: macOS bundle branding & ICNS verified in {args.macos_app}")

    if args.linux_appdir:
        for rel in (
            "vectorai.png",
            ".DirIcon",
            "dev.vectorai.app.desktop",
            "usr/share/icons/hicolor/512x512/apps/vectorai.png",
            "usr/share/icons/hicolor/256x256/apps/vectorai.png",
        ):
            p = args.linux_appdir / rel
            assert p.is_file(), f"Missing Linux AppDir file: {p}"
        d_txt = (args.linux_appdir / "dev.vectorai.app.desktop").read_text(encoding="utf-8")
        assert "Name=Vectorai" in d_txt and "Icon=vectorai" in d_txt
        print(f"OK: Linux AppDir branding verified in {args.linux_appdir}")

    print("Branding validation passed.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
