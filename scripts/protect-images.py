#!/usr/bin/env python3
"""Prepare photos in media/images for the public site.

For each JPG that has not been through this script yet:
  - shrinks it so the long edge is at most 2000 px (web size, too small for a large print),
  - burns a small "© RoninRecon" mark into the lower right corner,
  - writes copyright and creator into the file's metadata.

Run it after adding photos and before committing:

    pip install Pillow            # once, 10.1 or newer
    python3 scripts/protect-images.py

It is safe to run again: files it has already handled are skipped. The full-resolution
masters never belong in this repo; these are the only copies visitors can reach.
Screenshots and the link-preview card get the metadata but no mark (NO_MARK below).
"""
import argparse
import datetime
import pathlib
import sys

from PIL import Image, ImageDraw, ImageFilter, ImageFont

MAX_EDGE = 2000
OWNER = "RoninRecon"
SITE = "https://roninrecon.com"
MARK = "© RoninRecon"
STAMP = "roninrecon protect-images v1"
NO_MARK = {"og-card.jpg", "intelscraperstudio.jpg", "isr-triage.jpg"}

# EXIF tags
ARTIST, COPYRIGHT, SOFTWARE, DESCRIPTION = 0x013B, 0x8298, 0x0131, 0x010E


def already_done(im):
    return str(im.getexif().get(SOFTWARE, "")).startswith("roninrecon protect-images")


def add_mark(im):
    """Light text with a soft dark halo, so it reads on bright and dark corners alike."""
    w, h = im.size
    size = max(14, round(min(w, h) * 0.017))
    font = ImageFont.load_default(size)
    pad = round(size * 1.3)
    layer = Image.new("RGBA", im.size, (0, 0, 0, 0))
    x0, y0, x1, y1 = ImageDraw.Draw(layer).textbbox((0, 0), MARK, font=font)
    pos = (w - pad - x1, h - pad - y1)
    halo = Image.new("RGBA", im.size, (0, 0, 0, 0))
    ImageDraw.Draw(halo).text(pos, MARK, font=font, fill=(0, 0, 0, 150))
    halo = halo.filter(ImageFilter.GaussianBlur(size * 0.18))
    ImageDraw.Draw(layer).text(pos, MARK, font=font, fill=(255, 255, 255, 140))
    out = Image.alpha_composite(im.convert("RGBA"), halo)
    return Image.alpha_composite(out, layer).convert("RGB")


def protect(path, year):
    with Image.open(path) as src:
        if src.format != "JPEG":
            return "skipped (not a JPG)"
        if already_done(src):
            return None
        qtables, icc = src.quantization, src.info.get("icc_profile")
        im = src.convert("RGB")
        exif = src.getexif()
    notes = []
    if max(im.size) > MAX_EDGE:
        im.thumbnail((MAX_EDGE, MAX_EDGE), Image.LANCZOS)
        notes.append("resized to %dx%d" % im.size)
    if path.name not in NO_MARK:
        im = add_mark(im)
        notes.append("marked")
    exif[ARTIST] = OWNER
    exif[COPYRIGHT] = "Copyright %d %s. All rights reserved. %s" % (year, OWNER, SITE)
    exif[SOFTWARE] = STAMP
    # Reusing the file's own compression tables keeps size and quality close to the original.
    save = dict(format="JPEG", exif=exif, optimize=True, progressive=True)
    if icc:
        save["icc_profile"] = icc
    try:
        im.save(path, qtables=qtables, subsampling=2 if len(qtables) > 1 else 0, **save)
    except (ValueError, TypeError):
        im.save(path, quality=88, **save)
    notes.append("copyright written")
    return ", ".join(notes)


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("folder", nargs="?", default=str(pathlib.Path(__file__).resolve().parent.parent / "media" / "images"))
    ap.add_argument("--check", action="store_true", help="list files that still need protecting and exit 1 if there are any")
    args = ap.parse_args()
    year = datetime.date.today().year
    todo = 0
    for path in sorted(pathlib.Path(args.folder).iterdir()):
        if path.suffix.lower() not in (".jpg", ".jpeg"):
            if path.suffix.lower() in (".png", ".webp"):
                print("%s: not handled, export it as JPG" % path.name)
            continue
        if args.check:
            with Image.open(path) as im:
                if not already_done(im):
                    todo += 1
                    print("%s: not protected yet" % path.name)
            continue
        result = protect(path, year)
        if result:
            print("%s: %s" % (path.name, result))
    if args.check and todo:
        sys.exit(1)


if __name__ == "__main__":
    main()
