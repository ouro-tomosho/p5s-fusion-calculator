import { defineConfig } from 'vite';

export default defineConfig({
  // 源码入口放在 src/，根目录的 index.html 留给构建产物（GitHub Pages 直接使用）。
  root: 'src',
  base: './',
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    target: 'es2022',
    // 产物要求：打包成单个可双击打开的 HTML。CSS 与资源都内联，
    // 因此关闭代码分割，并把小资源全部转成 data URL。
    cssCodeSplit: false,
    assetsInlineLimit: Number.MAX_SAFE_INTEGER,
    rollupOptions: {
      output: {
        // 经典 IIFE 而不是 ES module，避免 file:// 下的 CORS 限制。
        format: 'iife',
      },
    },
  },
});
