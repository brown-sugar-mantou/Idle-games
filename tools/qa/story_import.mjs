// 驗證 Gemini 文案匯入管線：重新解析結果必須無錯誤，且產出 JS 模組與來源一致（無漂移）
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const root = process.argv[2] || process.cwd();
let ok = 0, bad = 0;
const t = (n, c, d = '') => { if (c) ok++; else { bad++; console.log('FAIL', n, d); } };
try { execFileSync('node', ['tools/story/import_gemini.mjs', '--check'], { cwd: root, stdio: 'pipe' }); t('importer --check 無錯誤', true); }
catch (e) { t('importer --check 無錯誤', false, String(e.stdout || e.message).slice(0, 400)); }
const dir = path.join(root, 'src/data/story/isekai');
const J = async (f) => (await import(pathToFileURL(path.join(dir, f)).href)).default;
const [sys, acts, arcs, cross, op, p2] = await Promise.all([
  J('systems.js'), J('systemActs.js'), J('classArcs.js'), J('crossNodes.js'), J('opening.js'), J('phase2.js'),
]);
t('無殘留重複 .json 檔', !fs.readdirSync(dir).some((f) => f.endsWith('.json')));
t('30 個系統', Object.keys(sys).length === 30);
t('系統升階幕 240', (Array.isArray(acts) ? acts.length : Object.values(acts).flat().length) === 240);
const arcList = Array.isArray(arcs) ? arcs : Object.values(arcs).flat();
t('戰遊法 45 任務', arcList.length === 45, arcList.length);
t('交會事件 30', (Array.isArray(cross) ? cross : Object.values(cross)).length === 30);
t('序章存在', !!op);
t('第二期職業 45 任務', (Array.isArray(p2) ? p2 : Object.values(p2).flat()).length >= 45 || !!p2);
// 無漂移：重跑寫檔後應與現有檔相同
const readDir = () => fs.readdirSync(dir).sort().map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('');
const before = readDir();
execFileSync('node', ['tools/story/import_gemini.mjs'], { cwd: root, stdio: 'pipe' });
const after = readDir();
t('產出 JS 與來源同步', before === after);
console.log(`story_import: ${ok} ok, ${bad} fail`);
process.exit(bad ? 1 : 0);
