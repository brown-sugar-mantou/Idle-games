// Idle-games 統一純邏輯測試總管（支援依軌道 T1/T2/T3/T5 平行執行，零瀏覽器依賴）
// 用法：
//   node tools/qa/run_logic_all.mjs                 # 跑全部純邏輯測試（預設並發 4）
//   node tools/qa/run_logic_all.mjs t2              # 只跑 T2 軌道測試
//   node tools/qa/run_logic_all.mjs --track t1 -j 6 # 指定軌道與並發數
//   node tools/qa/run_logic_all.mjs --list          # 列出所有軌道與腳本清單
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');

function detectVersion() {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const m = html.match(/src\/main\.js\?v=(\d+)/);
  if (!m) throw new Error('無法從 index.html 讀取 src/main.js?v= 版號');
  return m[1];
}

// 各軌道純邏輯測試清單：
// args: 'rootVer' => [ROOT, ver] | 'root' => [ROOT] | 'none' => []
const TRACKS = {
  t1: [
    { file: 'tools/qa/autoorder.mjs', args: 'rootVer' },
    { file: 'tools/qa/bossphase.mjs', args: 'rootVer' },
    { file: 'tools/qa/dir12.mjs', args: 'rootVer' },
    { file: 'tools/qa/resist.mjs', args: 'rootVer' },
    { file: 'tools/qa/skilltier.mjs', args: 'rootVer' },
  ],
  t2: [
    { file: 'tools/qa/logic.mjs', args: 'rootVer' },
    { file: 'tools/qa/loot_nan.mjs', args: 'rootVer' },
    { file: 'tools/qa/death.mjs', args: 'rootVer' },
    { file: 'tools/qa/guide.mjs', args: 'rootVer' },
    { file: 'tools/qa/login.mjs', args: 'rootVer' },
    { file: 'tools/qa/respec.mjs', args: 'rootVer' },
    { file: 'tools/qa/savesize.mjs', args: 'rootVer' },
    { file: 'tools/qa/oldsave.mjs', args: 'rootVer' },
    { file: 'tools/qa/stack.mjs', args: 'rootVer' },
    { file: 'tools/qa/isekai_save.mjs', args: 'rootVer' },
    { file: 'tools/qa/isekai_slot.mjs', args: 'rootVer' },
    { file: 'tools/qa/isekai_novice.mjs', args: 'rootVer' },
    { file: 'tools/qa/isekai_hookbus.mjs', args: 'root' },
    { file: 'tools/qa/isekai_systems.mjs', args: 'root' },
    { file: 'tools/qa/isekai_systems_game.mjs', args: 'rootVer' },
    { file: 'tools/qa/isekai_systems_game2.mjs', args: 'rootVer' },
    { file: 'tools/qa/isekai_systems_game3.mjs', args: 'rootVer' },
    { file: 'tools/qa/isekai_systems_game4.mjs', args: 'rootVer' },
    { file: 'tools/qa/isekai_systems_game5.mjs', args: 'rootVer' },
    { file: 'tools/qa/isekai_systems_game6.mjs', args: 'rootVer' },
    { file: 'tools/qa/isekai_systems_game7.mjs', args: 'rootVer' },
    { file: 'tools/qa/isekai_flow.mjs', args: 'rootVer' },
    { file: 'tools/qa/isekai_arc.mjs', args: 'rootVer' },
    { file: 'tools/qa/isekai_bounty.mjs', args: 'rootVer' },
    { file: 'tools/qa/isekai_class.mjs', args: 'rootVer' },
    { file: 'tools/qa/isekai_story1.mjs', args: 'rootVer' },
    { file: 'tools/qa/isekai_story2.mjs', args: 'rootVer' },
  ],
  t3: [
    { file: 'tools/qa/townnav.mjs', args: 'none', serial: true },
    { file: 'tools/qa/townlayout.mjs', args: 'none' },
    { file: 'tools/qa/party.mjs', args: 'none' },
    { file: 'tools/qa/mpcrowd.mjs', args: 'none' },
    { file: 'tools/qa/townbgm.mjs', args: 'none' },
    { file: 'tools/qa/leaderboard.mjs', args: 'rootVer' },
  ],
  t5: [
    { file: 'tools/story/validate.mjs', args: 'root' },
    { file: 'tools/qa/story.mjs', args: 'rootVer' },
    { file: 'tools/qa/story_r7.mjs', args: 'rootVer' },
    { file: 'tools/qa/story_import.mjs', args: 'root' },
  ],
};

function parseCli(argv) {
  let track = 'all';
  let concurrency = Math.max(2, Math.min(6, os.cpus().length));
  let listOnly = false;
  let verbose = false;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--list') listOnly = true;
    else if (a === '--verbose' || a === '-v') verbose = true;
    else if (a === '--track' || a === '-t') track = (argv[++i] || 'all').toLowerCase();
    else if (a === '--concurrency' || a === '-j') concurrency = Math.max(1, Number(argv[++i]) || 4);
    else if (!a.startsWith('-')) track = a.toLowerCase();
  }
  return { track, concurrency, listOnly, verbose };
}

function resolveTests(track) {
  if (track === 'all' || track === 't0') {
    return Object.entries(TRACKS).flatMap(([t, list]) => list.map((x) => ({ ...x, track: t })));
  }
  if (!TRACKS[track]) {
    console.error(`未知軌道：${track}（可用值：all, t0, t1, t2, t3, t5）`);
    process.exit(2);
  }
  return TRACKS[track].map((x) => ({ ...x, track }));
}

function runOne(item, ver) {
  return new Promise((resolve) => {
    const t0 = Date.now();
    const scriptAbs = path.join(ROOT, item.file);
    const cliArgs = [scriptAbs];
    if (item.args === 'rootVer') cliArgs.push(ROOT, ver);
    else if (item.args === 'root') cliArgs.push(ROOT);

    const child = spawn(process.execPath, cliArgs, {
      cwd: ROOT,
      env: process.env,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let out = '';
    let err = '';
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { err += d; });
    child.on('close', (code) => {
      resolve({
        ...item,
        code: code ?? 1,
        ms: Date.now() - t0,
        out: out.trim(),
        err: err.trim(),
      });
    });
  });
}

async function runPool(items, limit, fn) {
  const results = new Array(items.length);
  let next = 0;
  async function worker() {
    while (true) {
      const idx = next++;
      if (idx >= items.length) return;
      results[idx] = await fn(items[idx]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

const { track, concurrency, listOnly, verbose } = parseCli(process.argv.slice(2));
const ver = detectVersion();
const tests = resolveTests(track);

if (listOnly) {
  console.log(`目前版號：V${ver}，軌道 [${track}] 共 ${tests.length} 支測試：`);
  for (const t of tests) console.log(`  [${t.track.toUpperCase()}] ${t.file} (${t.args}${t.serial ? ', serial' : ''})`);
  process.exit(0);
}

const tStart = Date.now();
console.log(`▶ 執行純邏輯測試：軌道=${track.toUpperCase()} | 版號=V${ver} | 腳本數=${tests.length} | 並發=${concurrency}`);
const parallelTests = tests.filter((t) => !t.serial);
const serialTests = tests.filter((t) => t.serial);
const parallelResults = await runPool(parallelTests, concurrency, (item) => runOne(item, ver));
const serialResults = [];
for (const item of serialTests) serialResults.push(await runOne(item, ver));
const results = [...parallelResults, ...serialResults];

let passed = 0;
let failed = 0;
for (const r of results) {
  if (r.code === 0) {
    passed++;
    console.log(`  ✅ [${r.track.toUpperCase()}] ${r.file} (${r.ms}ms)`);
    if (verbose && r.out) console.log(`     ${r.out.split('\n').slice(-2).join(' | ')}`);
  } else {
    failed++;
    console.log(`  ❌ [${r.track.toUpperCase()}] ${r.file} (exit=${r.code}, ${r.ms}ms)`);
    if (r.out) console.log(r.out.split('\n').map((l) => `     | ${l}`).join('\n'));
    if (r.err) console.log(r.err.split('\n').map((l) => `     ! ${l}`).join('\n'));
  }
}

const totalMs = Date.now() - tStart;
console.log(`\n結果：${passed}/${tests.length} 通過，${failed} 失敗（總耗時 ${(totalMs / 1000).toFixed(2)}s）`);
process.exit(failed > 0 ? 1 : 0);
