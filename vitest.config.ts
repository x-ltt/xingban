import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

// 候选版只在回环地址运行，端口固定 5178（任务书指定的首选端口）。
// 不代理任何后端：本候选为纯前端演示，不请求现用平台接口。
//
// 目录保护（负责人复核 01）：
// node_modules 是指向现用依赖目录的 junction，链接本身并不让目标只读。
// Vite 默认把依赖预构建缓存写到 node_modules/.vite —— 那会直接写进现用程序目录。
// 因此这里把所有可写路径都显式指向候选目录内部，现用目录只读使用。
export default defineConfig({
  plugins: [vue()],
  cacheDir: '.vite-cache',
  server: {
    host: '127.0.0.1',
    port: 5178,
    strictPort: false,
    open: false,
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    emptyOutDir: true,
  },
  test: {
    include: ['tests/**/*.test.{ts,mjs}'],
    environment: 'node',
  },
});
