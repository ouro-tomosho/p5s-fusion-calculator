// 把 `vite build` 的产物合并成一个自包含的 dist/index.html：
// 内联 JS 与 CSS，删除 assets 目录，使产物可以直接双击打开或单独分发。
import { readFile, rm, stat, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const DIST = fileURLToPath(new URL('../dist/', import.meta.url));
const HTML_PATH = `${DIST}index.html`;
const ASSETS_DIR = `${DIST}assets`;

const SCRIPT_TAG = /<script type="module" crossorigin src="\.\/assets\/([^"]+\.js)"><\/script>/;
const LINK_TAG = /<link rel="stylesheet" crossorigin href="\.\/assets\/([^"]+\.css)">/;

function singleMatch(source, pattern, label) {
  const matches = [...source.matchAll(new RegExp(pattern, 'g'))];
  if (matches.length !== 1) {
    throw new Error(`期望恰好一个 ${label}，实际找到 ${matches.length} 个`);
  }
  return matches[0];
}

function assertInlineSafe(code, label, closingTag) {
  // 内联进 HTML 后，这些序列会提前结束标签或开启注释。
  for (const bad of [closingTag, '<!--']) {
    if (code.includes(bad)) {
      throw new Error(`${label} 含有不能内联的序列：${bad}`);
    }
  }
}

const html = await readFile(HTML_PATH, 'utf8');

const scriptMatch = singleMatch(html, SCRIPT_TAG.source, '脚本标签');
const linkMatch = singleMatch(html, LINK_TAG.source, '样式表标签');

const js = await readFile(`${ASSETS_DIR}/${scriptMatch[1]}`, 'utf8');
const css = await readFile(`${ASSETS_DIR}/${linkMatch[1]}`, 'utf8');
assertInlineSafe(js, 'JS', '</script');
assertInlineSafe(css, 'CSS', '</style');

const inlined = html
  // 经典脚本没有 module 的 defer 语义，必须放在 </body> 之前，
  // 否则执行时 #app 还没解析出来。
  .replace(scriptMatch[0], '')
  .replace(linkMatch[0], () => `<style>\n${css}\n</style>`)
  .replace('</body>', () => `  <script>\n${js}\n  </script>\n  </body>`)
  .replace('<head>', '<head>\n  <!-- 构建产物：源码位于 src/index.html，请勿直接编辑本文件。 -->');

await writeFile(HTML_PATH, inlined);
// 分发用的文件名：index.html 留给本地预览，另存一份便于直接发送。
await writeFile(`${DIST}p5s-fusion-calculator.html`, inlined);
// GitHub Pages 直接使用仓库根目录的 index.html。
await writeFile(`${ROOT}index.html`, inlined);
await rm(ASSETS_DIR, { recursive: true, force: true });

const { size } = await stat(HTML_PATH);
const kb = (size / 1024).toFixed(2);
console.log(`自包含产物：根目录 index.html、dist/index.html、dist/p5s-fusion-calculator.html（${kb} KB，无外部依赖）`);
