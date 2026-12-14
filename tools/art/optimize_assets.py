#!/usr/bin/env python3
"""
tools/art/optimize_assets.py — Runtime PNG asset optimizer for Idle-games.

Optimizes runtime PNGs under `assets/` IN PLACE while preserving:
  - 100% exact `.png` filenames (no `.webp` / `.json` path changes)
  - 100% exact `(width, height)` pixel dimensions
  - 100% crisp `alpha == 0` transparency (verified pixel-by-pixel)
  - Visual fidelity (lossless for soft-glow VFX/UI; 256-color FASTOCTREE with
    no dithering for sprite atlases, icons, and crisp UI frames)

Usage:
  python3 tools/art/optimize_assets.py [--assets assets] [--workers N] [--dry-run]
"""

from __future__ import annotations

import argparse
import io
import os
import sys
import time
from collections import defaultdict
from concurrent.futures import ProcessPoolExecutor, as_completed
from pathlib import Path
from PIL import Image, ImageChops

# Strategy groups by top-level folder under `assets/`
QUANT_FOLDERS = frozenset({
    'towns', 'monsters', 'heroes', 'items', 'skills', 'pets', 'buffs', 'props',
})
LOSSLESS_VFX_FOLDERS = frozenset({'fx', 'vfx'})
SMART_UI_FOLDERS = frozenset({'ui'})

QUANT_MIN_SAVINGS = 0.10    # >= 10% reduction required for quantized assets
LOSSLESS_MIN_SAVINGS = 0.05  # >= 5% reduction required for VFX / UI assets


def _is_soft_glow_ui(rgba: Image.Image) -> bool:
    """Detect smooth alpha gradients (e.g. radial glows, soft cursors) in UI PNGs."""
    alpha = rgba.getchannel('A')
    hist = alpha.histogram()
    total_px = rgba.width * rgba.height
    if total_px <= 0:
        return False
    semi_px = sum(hist[1:255])
    semi_levels = sum(1 for c in hist[1:255] if c > 0)
    return (semi_px / total_px) > 0.15 and semi_levels > 80


def _quantize_image(im: Image.Image) -> bytes | None:
    """Quantize RGBA/RGB image via 256-color FASTOCTREE (no dither) with strict alpha==0 preservation."""
    has_alpha = im.mode in ('RGBA', 'LA') or (im.mode == 'P' and 'transparency' in im.info)
    if has_alpha:
        rgba = im.convert('RGBA')
        alpha = rgba.getchannel('A')
        # Zero out RGB behind fully transparent pixels so all transparent pixels
        # map cleanly to a single (0, 0, 0, 0) palette entry without wasting slots.
        mask = alpha.point(lambda a: 255 if a > 0 else 0)
        clean = Image.new('RGBA', rgba.size, (0, 0, 0, 0))
        clean.paste(rgba, (0, 0), mask)

        q = clean.quantize(
            colors=256,
            method=Image.Quantize.FASTOCTREE,
            dither=Image.Dither.NONE,
        )
        # Strict check: every pixel with original alpha==0 MUST stay alpha==0.
        q_alpha = q.convert('RGBA').getchannel('A')
        if ImageChops.subtract(q_alpha, mask).getbbox() is not None:
            return None
    else:
        rgb = im.convert('RGB')
        q = rgb.quantize(
            colors=256,
            method=Image.Quantize.FASTOCTREE,
            dither=Image.Dither.NONE,
        )

    buf = io.BytesIO()
    q.save(buf, format='PNG', optimize=True)
    return buf.getvalue()


def _lossless_bytes(im: Image.Image) -> bytes:
    """Lossless PNG recompression preserving exact pixel & alpha gradients."""
    buf = io.BytesIO()
    im.save(buf, format='PNG', optimize=True, compress_level=6)
    return buf.getvalue()


def optimize_one(task: tuple[str, str, bool]) -> dict:
    """Worker function for a single PNG file."""
    path_str, folder, dry_run = task
    orig_size = os.path.getsize(path_str)

    with Image.open(path_str) as src:
        orig_size_px = src.size
        src.load()
        orig_mode = src.mode

        if folder in QUANT_FOLDERS:
            min_savings = QUANT_MIN_SAVINGS
            if orig_mode == 'P':
                # Already palette-indexed: only try lossless recompression
                candidate = _lossless_bytes(src)
                method = 'lossless(P)'
            else:
                candidate = _quantize_image(src)
                if candidate is not None:
                    method = 'quant256'
                else:
                    candidate = _lossless_bytes(src)
                    method = 'lossless(alpha-fallback)'
        elif folder in LOSSLESS_VFX_FOLDERS:
            min_savings = LOSSLESS_MIN_SAVINGS
            candidate = _lossless_bytes(src)
            method = 'lossless'
        elif folder in SMART_UI_FOLDERS:
            min_savings = LOSSLESS_MIN_SAVINGS
            has_alpha = orig_mode in ('RGBA', 'LA') or (orig_mode == 'P' and 'transparency' in src.info)
            if orig_mode == 'P':
                candidate = _lossless_bytes(src)
                method = 'lossless(P)'
            elif has_alpha and _is_soft_glow_ui(src.convert('RGBA')):
                candidate = _lossless_bytes(src)
                method = 'lossless(glow)'
            else:
                candidate = _quantize_image(src)
                if candidate is not None:
                    method = 'quant256'
                else:
                    candidate = _lossless_bytes(src)
                    method = 'lossless(alpha-fallback)'
        else:
            min_savings = LOSSLESS_MIN_SAVINGS
            candidate = _lossless_bytes(src)
            method = 'lossless'

    cand_size = len(candidate)
    savings_ratio = (orig_size - cand_size) / orig_size if orig_size > 0 else 0.0
    should_replace = savings_ratio >= min_savings

    if should_replace:
        # Validate candidate decodes cleanly and matches exact (width, height) BEFORE writing
        with Image.open(io.BytesIO(candidate)) as check_im:
            check_im.load()
            if check_im.size != orig_size_px:
                raise RuntimeError(
                    f'Dimension mismatch for {path_str}: {orig_size_px} -> {check_im.size}'
                )

        if not dry_run:
            tmp_path = f'{path_str}.opt.tmp'
            with open(tmp_path, 'wb') as f:
                f.write(candidate)
            os.replace(tmp_path, path_str)

            # Post-write verification on disk
            with Image.open(path_str) as disk_im:
                disk_im.load()
                if disk_im.size != orig_size_px:
                    raise RuntimeError(
                        f'Post-write dimension mismatch for {path_str}: {orig_size_px} -> {disk_im.size}'
                    )

        final_size = cand_size
    else:
        final_size = orig_size

    return {
        'path': path_str,
        'folder': folder,
        'orig_size': orig_size,
        'final_size': final_size,
        'replaced': should_replace,
        'method': method,
        'dims': orig_size_px,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description='Optimize runtime PNGs in assets/ in place.')
    parser.add_argument('--assets', default='assets', help='Assets directory (default: assets)')
    parser.add_argument(
        '--workers',
        type=int,
        default=max(1, os.cpu_count() or 2),
        help='Parallel worker processes (default: CPU count)',
    )
    parser.add_argument('--dry-run', action='store_true', help='Measure savings without overwriting files')
    args = parser.parse_args()

    assets_dir = Path(args.assets).resolve()
    if not assets_dir.is_dir():
        print(f'Error: assets directory not found: {assets_dir}', file=sys.stderr)
        return 1

    tasks: list[tuple[str, str, bool]] = []
    for root, _, files in os.walk(assets_dir):
        for fname in sorted(files):
            if fname.lower().endswith('.png'):
                full = Path(root) / fname
                rel = full.relative_to(assets_dir)
                folder = rel.parts[0] if len(rel.parts) > 1 else '.'
                tasks.append((str(full), folder, args.dry_run))

    # Process largest files first for better worker load balancing
    tasks.sort(key=lambda t: os.path.getsize(t[0]), reverse=True)

    t0 = time.time()
    mode_tag = 'DRY-RUN' if args.dry_run else 'IN-PLACE'
    print(f'[optimize_assets] Scanning {len(tasks)} PNGs in {assets_dir} ({mode_tag}, workers={args.workers})...')

    results: list[dict] = []
    with ProcessPoolExecutor(max_workers=args.workers) as pool:
        futures = [pool.submit(optimize_one, task) for task in tasks]
        for idx, fut in enumerate(as_completed(futures), 1):
            res = fut.result()
            results.append(res)
            if idx % 100 == 0 or idx == len(tasks):
                print(f'  progress: {idx}/{len(tasks)} ({time.time() - t0:.1f}s)', flush=True)

    # Aggregate per-folder stats
    by_folder: dict[str, dict[str, int]] = defaultdict(
        lambda: {'count': 0, 'replaced': 0, 'before': 0, 'after': 0}
    )
    method_counts: dict[str, int] = defaultdict(int)
    for r in results:
        st = by_folder[r['folder']]
        st['count'] += 1
        st['replaced'] += 1 if r['replaced'] else 0
        st['before'] += r['orig_size']
        st['after'] += r['final_size']
        if r['replaced']:
            method_counts[r['method']] += 1

    total_before = sum(v['before'] for v in by_folder.values())
    total_after = sum(v['after'] for v in by_folder.values())
    total_replaced = sum(v['replaced'] for v in by_folder.values())
    total_saved = total_before - total_after
    total_pct = (total_saved / total_before * 100.0) if total_before else 0.0

    print('\n' + '=' * 78)
    print(f'{"Folder":12s} {"PNGs":>5s} {"Opt":>5s} {"Before MB":>11s} {"After MB":>11s} {"Saved MB":>11s} {"Drop %":>8s}')
    print('-' * 78)
    for folder, st in sorted(by_folder.items(), key=lambda kv: -kv[1]['before']):
        b_mb = st['before'] / 1024 / 1024
        a_mb = st['after'] / 1024 / 1024
        s_mb = b_mb - a_mb
        pct = (s_mb / b_mb * 100.0) if b_mb > 0 else 0.0
        print(f'{folder:12s} {st["count"]:5d} {st["replaced"]:5d} {b_mb:11.2f} {a_mb:11.2f} {s_mb:11.2f} {pct:7.1f}%')
    print('-' * 78)
    print(
        f'{"TOTAL":12s} {len(results):5d} {total_replaced:5d} '
        f'{total_before/1024/1024:11.2f} {total_after/1024/1024:11.2f} '
        f'{total_saved/1024/1024:11.2f} {total_pct:7.1f}%'
    )
    print('=' * 78)
    print(f'Methods used (replaced files): {dict(sorted(method_counts.items()))}')
    print(f'Verified {len(results)}/{len(results)} PNGs readable with exact pixel dimensions in {time.time() - t0:.1f}s.')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
