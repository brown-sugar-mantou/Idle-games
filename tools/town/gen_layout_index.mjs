// 由版面檔產生引擎用的資源清單 src/data/towns/layoutIndex.js（哪些章節啟用新版面、要預載哪些圖）。
// 啟用條件：版面 status 為 aligned 或 final，且主圖與每個模組圖檔都存在。
// 用法：node tools/town/gen_layout_index.mjs [--check]（--check 只比對、不寫檔；不同步時 exit 1）
import fs from 'fs';

const ROOT = new URL('../../', import.meta.url).pathname;
const DIR = ROOT + 'assets/towns/layouts/';
const OUT = ROOT + 'src/data/towns/layoutIndex.js';
const VER = (fs.readFileSync(ROOT + 'index.html', 'utf8').match(/main\.js\?v=(\d+)/) || [])[1] || '1';
const check = process.argv.includes('--check');

const entries = [];
const chNo = (f) => (f === 'plaza.json' ? 99 : parseInt(f.slice(2)));
for (const f of fs.readdirSync(DIR).filter((x) => /^(ch\d+|plaza)\.json$/.test(x)).sort((a, b) => chNo(a) - chNo(b))) {
  const L = JSON.parse(fs.readFileSync(DIR + f, 'utf8'));
  if (!['aligned', 'final'].includes(L.status)) continue;
  const isPlaza = L.chapter === 'plaza';
  // 廣場：8192×5120 主圖不整張載入，改成「低解析底圖＋圖塊串流」（見 src/town/TileGround.js、tools/town/make_tiles.py）
  const ground = isPlaza ? 'assets/towns/new/plaza/ground_lo.webp' : (L.art?.ground || L.art?.master);
  const missing = [];
  if (!ground || !fs.existsSync(ROOT + ground)) missing.push(ground || 'art.master');
  if (isPlaza) for (let c = 0; c < 8; c++) for (let r = 0; r < 5; r++) if (!fs.existsSync(ROOT + `assets/towns/new/plaza/tiles/t_${c}_${r}.webp`)) missing.push(`tiles/t_${c}_${r}.webp`);
  const mods = [];
  for (const b of L.buildings) if (b.sprite) { if (!fs.existsSync(ROOT + b.sprite.file)) missing.push(b.sprite.file); else mods.push([b.id, `./${b.sprite.file}?v=${VER}`]); }
  if (missing.length) { console.error(`第 ${L.chapter} 章缺少檔案，略過：${missing.join(', ')}`); continue; }
  // 用 '?v=NNN'.slice(3) 讓 bump_version.mjs 升版時同步更新圖塊版號，避免 layoutIndex.js 與 --check 飄移
  const tiles = isPlaza ? `\n    tiles: { size: 1024, overlap: 2, cols: 8, rows: 5, dir: './assets/towns/new/plaza/tiles/', ext: 'webp', version: '?v=${VER}'.slice(3), keyPrefix: 'plaza_tile' },` : '';
  entries.push(`  ${isPlaza ? 10 : L.chapter - 1}: {\n    chapter: ${isPlaza ? "'plaza'" : L.chapter},\n    layout: './assets/towns/layouts/${f}?v=${VER}',\n    ground: './${ground}?v=${VER}',${tiles}\n    modules: ${JSON.stringify(mods)},\n  },`);
}
const src = `// 由 tools/town/gen_layout_index.mjs 產生，請勿手改。啟用新版面（融合主圖＋建築模組）的章節與其預載資源。\n// 沒列在這裡的章節維持舊版主城。\nexport const TOWN_LAYOUTS = {\n${entries.join('\n')}\n};\n`;
if (check) {
  const cur = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
  if (cur !== src) { console.error('layoutIndex.js 與版面檔不同步，請執行 node tools/town/gen_layout_index.mjs'); process.exit(1); }
  console.log('layoutIndex.js 已同步'); process.exit(0);
}
fs.writeFileSync(OUT, src);
console.log('wrote', OUT, '章節數', entries.length);
