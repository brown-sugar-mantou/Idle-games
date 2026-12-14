#!/usr/bin/env node
// CSS 技術債棘輪守門員（Ratchet Gate）：零外部依賴
// 1. 掃描 style.css 與 src/ui/*.css，統計去除註解後的 `!important` 宣告總數（不可超過基準上限）
// 2. 驗證 index.html 不得出現任何 inline `<style>` 區塊（防止樣式回流 HTML）
// 用法：node tools/qa/check_css_budget.mjs [專案根目錄]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '../..'));

// 棘輪基準上限（現行實測基準 1337 + 0 餘裕；日後每移除一批 !important 應同步下調此常數）
export const MAX_IMPORTANT = 1311;

function stripCssComments(text) {
  return text.replace(/\/\*[\s\S]*?\*\//g, '');
}

function stripHtmlComments(text) {
  return text.replace(/<!--[\s\S]*?-->/g, '');
}

function countImportant(cssText) {
  const cleaned = stripCssComments(cssText);
  const matches = cleaned.match(/!\s*important\b/gi);
  return matches ? matches.length : 0;
}

function collectCssFiles(rootDir) {
  const files = [];
  const mainCss = path.join(rootDir, 'style.css');
  if (fs.existsSync(mainCss)) files.push('style.css');

  const uiDir = path.join(rootDir, 'src/ui');
  if (fs.existsSync(uiDir)) {
    const uiCss = fs
      .readdirSync(uiDir)
      .filter((name) => name.endsWith('.css'))
      .sort()
      .map((name) => path.posix.join('src/ui', name));
    files.push(...uiCss);
  }
  return files;
}

function checkIndexInlineStyles(rootDir) {
  const htmlPath = path.join(rootDir, 'index.html');
  if (!fs.existsSync(htmlPath)) {
    return { exists: false, count: 0 };
  }
  const html = fs.readFileSync(htmlPath, 'utf8');
  const cleaned = stripHtmlComments(html);
  const matches = cleaned.match(/<style\b[^>]*>/gi);
  return { exists: true, count: matches ? matches.length : 0 };
}

function main() {
  const cssFiles = collectCssFiles(ROOT);
  const breakdown = [];
  let totalImportant = 0;

  for (const rel of cssFiles) {
    const abs = path.join(ROOT, rel);
    const content = fs.readFileSync(abs, 'utf8');
    const count = countImportant(content);
    totalImportant += count;
    breakdown.push({ file: rel, count });
  }

  const inlineStyleCheck = checkIndexInlineStyles(ROOT);
  const errors = [];

  if (cssFiles.length === 0) {
    errors.push('未找到任何 CSS 檔案（預期至少包含 style.css 與 src/ui/*.css）');
  }
  if (!inlineStyleCheck.exists) {
    errors.push('找不到 index.html');
  } else if (inlineStyleCheck.count > 0) {
    errors.push(`index.html 偵測到 ${inlineStyleCheck.count} 個 inline <style> 區塊（上限為 0）`);
  }
  if (totalImportant > MAX_IMPORTANT) {
    errors.push(`!important 總數超標：目前 ${totalImportant} > 上限 ${MAX_IMPORTANT}（新增了 ${totalImportant - MAX_IMPORTANT} 處技術債）`);
  }

  console.log(`CSS 預算棘輪檢查（上限 MAX_IMPORTANT=${MAX_IMPORTANT}，index.html inline <style>=0）`);
  for (const row of breakdown) {
    console.log(`  ${row.file.padEnd(32)} ${String(row.count).padStart(4)} !important`);
  }
  console.log(`  ${'TOTAL'.padEnd(32)} ${String(totalImportant).padStart(4)} / ${MAX_IMPORTANT} !important`);
  console.log(`  ${'index.html inline <style>'.padEnd(32)} ${String(inlineStyleCheck.count).padStart(4)} / 0`);

  if (errors.length > 0) {
    console.error('\nFAIL：CSS 預算檢查未通過：');
    for (const e of errors) console.error(`  - ${e}`);
    process.exit(1);
  }

  if (totalImportant < MAX_IMPORTANT) {
    console.log(`\nTIP：!important 已降至 ${totalImportant}（低於上限 ${MAX_IMPORTANT}），請順手將 MAX_IMPORTANT 收緊為 ${totalImportant}！`);
  }
  console.log('\nPASS：CSS 預算與 inline <style> 檢查全部通過。');
  process.exit(0);
}

main();
