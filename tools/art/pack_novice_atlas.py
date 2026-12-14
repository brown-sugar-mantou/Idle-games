#!/usr/bin/env python3
"""
把「無職旅人」男女主角的 7 方向（0/30/60/90/120/150/180°）走路 8 格、待機 4 格、普攻 1 四格，打包成 Phaser 圖集。
用法：python3 tools/art/pack_novice_atlas.py            （同時打包 novice_m、novice_f）
輸入：docs/protagonist/out/<novice_x>_a<角度>_{walk,idle,atk1}_strip.png（由 sprite_process.py 去背切格；每格 224×224）
輸出：assets/heroes/atlas_<novice_x>_dir12.png / .json（8 欄 × 14 列）
  列 0–6：各角度走路 8 格；列 7–13：各角度待機（欄 0–3）與普攻 1（欄 4–7）
  格名：<前綴>12_a<角度>_{walk,idle,atk1}_<i>（前綴 novice_m＝xm、novice_f＝xf）
與法師的 12 向圖集同格式，所以 HeroDir12.js 可以直接沿用，只要把 cid 換成 novice_m／novice_f。
"""
import json, os, sys
from PIL import Image

ROOT = os.path.join(os.path.dirname(__file__), '..', '..')
SRC = os.path.join(ROOT, 'docs', 'protagonist', 'out')
DST = os.path.join(ROOT, 'assets', 'heroes')
PREFIX = {'novice_m': 'xm', 'novice_f': 'xf'}
ANGLES = [0, 30, 60, 90, 120, 150, 180]
CELL = 224


def strip(cid, a, act, n):
    tag = 'a00' if a == 0 else f'a{a}'
    im = Image.open(os.path.join(SRC, f'{cid}_{tag}_{act}_strip.png')).convert('RGBA')
    assert im.size == (n * CELL, CELL), (cid, a, act, im.size)
    return im


def main():
    if not os.path.isdir(SRC) or not any(f.endswith('_strip.png') for f in os.listdir(SRC)):
        print(
            f'[pack_novice_atlas] 找不到中間切圖目錄或目錄為空：{SRC}\n'
            '提示：docs/protagonist/out/ 已移出 Git 追蹤（屬可重建中間物）。\n'
            '請先執行 tools/art/sprite_process.py 自 art/protagonist/ 重新產出 *_strip.png，再重新執行本腳本。',
            file=sys.stderr,
        )
        sys.exit(1)
    for cid, pre in PREFIX.items():
        sheet = Image.new('RGBA', (8 * CELL, 14 * CELL), (0, 0, 0, 0))
        frames = {}

        def put(row, col0, im, n, name_fmt):
            for i in range(n):
                cell = im.crop((i * CELL, 0, (i + 1) * CELL, CELL))
                sheet.paste(cell, ((col0 + i) * CELL, row * CELL))
                frames[name_fmt.format(i=i)] = {
                    'frame': {'x': (col0 + i) * CELL, 'y': row * CELL, 'w': CELL, 'h': CELL}, 'rotated': False, 'trimmed': False,
                    'spriteSourceSize': {'x': 0, 'y': 0, 'w': CELL, 'h': CELL}, 'sourceSize': {'w': CELL, 'h': CELL}}

        for r, a in enumerate(ANGLES):
            put(r, 0, strip(cid, a, 'walk', 8), 8, f'{pre}12_a{a}_walk_{{i}}')
            put(7 + r, 0, strip(cid, a, 'idle', 4), 4, f'{pre}12_a{a}_idle_{{i}}')
            put(7 + r, 4, strip(cid, a, 'atk1', 4), 4, f'{pre}12_a{a}_atk1_{{i}}')
        out = os.path.join(DST, f'atlas_{cid}_dir12')
        sheet.save(out + '.png', optimize=True)
        json.dump({'frames': frames, 'meta': {'image': f'atlas_{cid}_dir12.png', 'size': {'w': sheet.width, 'h': sheet.height}, 'scale': '1'}},
                  open(out + '.json', 'w'), separators=(',', ':'))
        print(cid, sheet.size, len(frames), 'frames', os.path.getsize(out + '.png') // 1024, 'KB')


if __name__ == '__main__':
    main()
