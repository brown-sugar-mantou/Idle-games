// Idle-games 統一快取版號檢查與發布升版工具（T0 專屬）
// 用法：
//   node tools/release/bump_version.mjs --check          # 僅檢查 JS import ?v= 一致性與 0 循環依賴（CI / 交工必跑）
//   node tools/release/bump_version.mjs --dry-run        # 預覽升級到下一版將改動哪些檔案（不寫入）
//   node tools/release/bump_version.mjs --next           # 升級到 V(目前+1)
//   node tools/release/bump_version.mjs --to 400         # 升級到指定版號
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');

function walkFiles(dir, exts) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  const stack = [dir];
  while (stack.length) {
    const cur = stack.pop();
    for (const ent of fs.readdirSync(cur, { withFileTypes: true })) {
      const full = path.join(cur, ent.name);
      if (ent.isDirectory()) {
        if (ent.name === 'node_modules' || ent.name === '.git' || ent.name === 'fb' || ent.name === 'fbemu') continue;
        stack.push(full);
      } else if (exts.some((e) => ent.name.endsWith(e))) {
        out.push(full);
      }
    }
  }
  return out.sort();
}

function readCurrentVersion() {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const m = html.match(/src\/main\.js\?v=(\d+)/);
  if (!m) throw new Error('無法在 index.html 找到 src/main.js?v=NNN');
  return m[1];
}

function checkVersionAndCycles(curVer) {
  const srcJsFiles = walkFiles(path.join(ROOT, 'src'), ['.js']);
  const versionIssues = [];
  const staticGraph = new Map();
  const dynamicLinks = [];

  const staticImportRe = /(?:^|\n)\s*import\s+(?:[\s\S]*?\s+from\s+)?['"](\.[^'"]+)['"]/g;
  const dynamicImportRe = /import\s*\(\s*['"](\.[^'"]+)['"]\s*\)/g;

  const inspectSpec = (rel, abs, spec, isDynamic) => {
    const [cleanPath, query] = spec.split('?');
    if (!cleanPath.endsWith('.js')) return null;
    const resolved = path.relative(ROOT, path.resolve(path.dirname(abs), cleanPath));
    if (query) {
      const vm = query.match(/^v=(\d+)$/);
      if (vm && vm[1] !== curVer) {
        versionIssues.push(`${rel}: ${isDynamic ? 'dynamic ' : ''}import '${spec}' 版本不符（現行應為 ?v=${curVer}）`);
      }
    }
    return resolved;
  };

  for (const abs of srcJsFiles) {
    const rel = path.relative(ROOT, abs);
    const txt = fs.readFileSync(abs, 'utf8');
    const deps = [];
    for (const m of txt.matchAll(staticImportRe)) {
      const resolved = inspectSpec(rel, abs, m[1], false);
      if (resolved) deps.push(resolved);
    }
    for (const m of txt.matchAll(dynamicImportRe)) {
      const resolved = inspectSpec(rel, abs, m[1], true);
      if (resolved) dynamicLinks.push([rel, resolved]);
    }
    staticGraph.set(rel, deps);
  }

  // 檢查 README.md 與 package.json 版號是否對齊
  const readmePath = path.join(ROOT, 'README.md');
  if (fs.existsSync(readmePath)) {
    const readme = fs.readFileSync(readmePath, 'utf8');
    const rm = readme.match(/目前版本：\*\*V(\d+)\*\*/);
    if (rm && rm[1] !== curVer) {
      versionIssues.push(`README.md: 目前版本為 V${rm[1]}，與 index.html 的 V${curVer} 不符`);
    }
  }
  const pkgPath = path.join(ROOT, 'package.json');
  if (fs.existsSync(pkgPath)) {
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    const pm = String(pkg.version || '').match(/^0\.(\d+)\.0$/);
    if (pm && pm[1] !== curVer) {
      versionIssues.push(`package.json: version 為 ${pkg.version}，與 index.html 的 V${curVer} 不符`);
    }
  }

  // 檢查靜態 0 循環依賴
  const visited = new Set();
  const inStack = new Set();
  const cycles = [];
  function dfs(node, trail) {
    visited.add(node);
    inStack.add(node);
    for (const nxt of staticGraph.get(node) || []) {
      if (!staticGraph.has(nxt)) continue;
      if (!visited.has(nxt)) {
        dfs(nxt, [...trail, nxt]);
      } else if (inStack.has(nxt)) {
        const idx = trail.indexOf(nxt);
        cycles.push([...trail.slice(idx), nxt]);
      }
    }
    inStack.delete(node);
  }
  for (const node of staticGraph.keys()) {
    if (!visited.has(node)) dfs(node, [node]);
  }

  // 額外檢查動態 import 回指（警示但不阻斷，利於追蹤歷史遺留如 splashes.js）
  const dynamicBackEdges = dynamicLinks.filter(([from, to]) => (staticGraph.get(to) || []).includes(from));

  console.log(`🔎 版本與架構健康檢查（現行版號 V${curVer}，掃描 ${srcJsFiles.length} 支 src/*.js）`);
  if (versionIssues.length === 0) {
    console.log(`  ✅ JS import ?v=${curVer} 與中繼檔版號一致（無飄移）`);
  } else {
    console.log(`  ❌ 發現 ${versionIssues.length} 處版號不一致：`);
    for (const s of versionIssues.slice(0, 30)) console.log(`     - ${s}`);
  }
  if (cycles.length === 0) {
    console.log('  ✅ 靜態循環依賴檢查通過（0 個循環）');
  } else {
    console.log(`  ❌ 發現 ${cycles.length} 個靜態循環依賴：`);
    for (const c of cycles.slice(0, 10)) console.log(`     - ${c.join(' -> ')}`);
  }
  if (dynamicBackEdges.length > 0) {
    console.log(`  ⚠️  動態 import 雙向耦合提醒（${dynamicBackEdges.length} 處，建議於 Phase 1 清除）：`);
    for (const [a, b] of dynamicBackEdges) console.log(`     - ${a} =(dynamic)=> ${b} -> ${a}`);
  }

  return versionIssues.length === 0 && cycles.length === 0;
}

function planBump(curVer, nextVer) {
  const candidates = [
    path.join(ROOT, 'index.html'),
    path.join(ROOT, 'README.md'),
    path.join(ROOT, 'package.json'),
    ...walkFiles(path.join(ROOT, 'src'), ['.js', '.css']),
    ...walkFiles(path.join(ROOT, 'tools'), ['.js', '.mjs']),
  ].filter((p) => fs.existsSync(p));

  const escaped = curVer.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const queryRe = new RegExp(`\\?v=${escaped}(?![0-9A-Za-z_-])`, 'g');
  const qaDefaultRe = new RegExp(`\\b(ver|v)(\\s*=\\s*['"])${escaped}(['"])`, 'g');
  const readmeVerRe = new RegExp(`(目前版本：\\*\\*V)${escaped}(\\*\\*)`, 'g');
  const pkgVerRe = new RegExp(`("version":\\s*"0\\.)${escaped}(\\.0")`, 'g');
  const pkgSimVerRe = new RegExp(`(--ver\\s+)${escaped}\\b`, 'g');

  const changes = [];
  for (const abs of candidates) {
    const rel = path.relative(ROOT, abs);
    if (rel === 'tools/release/bump_version.mjs') continue;
    const orig = fs.readFileSync(abs, 'utf8');
    let next = orig.replace(queryRe, `?v=${nextVer}`);
    if (rel.startsWith('tools/qa/')) {
      next = next.replace(qaDefaultRe, `$1$2${nextVer}$3`);
    }
    if (rel === 'README.md') {
      next = next.replace(readmeVerRe, `$1${nextVer}$2`);
    }
    if (rel === 'package.json') {
      next = next.replace(pkgVerRe, `$1${nextVer}$2`).replace(pkgSimVerRe, `$1${nextVer}`);
    }
    if (next !== orig) {
      let count = 0;
      for (const _ of orig.matchAll(queryRe)) count++;
      if (rel.startsWith('tools/qa/')) {
        for (const _ of orig.matchAll(qaDefaultRe)) count++;
      }
      if (rel === 'README.md') {
        for (const _ of orig.matchAll(readmeVerRe)) count++;
      }
      if (rel === 'package.json') {
        for (const _ of orig.matchAll(pkgVerRe)) count++;
        for (const _ of orig.matchAll(pkgSimVerRe)) count++;
      }
      changes.push({ abs, rel, count, next });
    }
  }
  return changes;
}

const args = process.argv.slice(2);
const curVer = readCurrentVersion();

if (args.includes('--check')) {
  const ok = checkVersionAndCycles(curVer);
  process.exit(ok ? 0 : 1);
}

const dryRun = args.includes('--dry-run') || (!args.includes('--next') && !args.includes('--to'));
let nextVer = String(Number(curVer) + 1);
const toIdx = args.indexOf('--to');
if (toIdx !== -1 && args[toIdx + 1]) {
  nextVer = args[toIdx + 1].replace(/^v/i, '');
  if (!/^\d+$/.test(nextVer)) {
    console.error(`無效目標版號：${args[toIdx + 1]}（請提供純數字，例如 --to 399）`);
    process.exit(2);
  }
}

if (nextVer === curVer) {
  console.error(`目標版號 V${nextVer} 與現行版號相同，取消執行。`);
  process.exit(2);
}

const changes = planBump(curVer, nextVer);
const totalReplacements = changes.reduce((acc, c) => acc + c.count, 0);

console.log(`${dryRun ? '🧪 [DRY-RUN 預覽]' : '🚀 [執行升版]'} V${curVer} → V${nextVer}`);
console.log(`預計更新 ${changes.length} 個檔案，共 ${totalReplacements} 處版本標記。`);

if (dryRun) {
  for (const c of changes.slice(0, 20)) console.log(`  - ${c.rel} (${c.count} 處)`);
  if (changes.length > 20) console.log(`  ... 另含 ${changes.length - 20} 個檔案`);
  console.log('\n提示：確認無誤後可執行 `npm run release:bump -- --next` 套用變更。');
  process.exit(0);
}

for (const c of changes) {
  fs.writeFileSync(c.abs, c.next, 'utf8');
}
console.log(`✅ 已完成升版至 V${nextVer}，請接著執行 \`npm run check:version\` 與 \`npm run test:logic\` 驗證。`);
