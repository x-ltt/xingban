import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { candidateFs, diandianChat } from './server/diandian-chat.mjs';
import { knowledgeForum } from './server/knowledge-forum.mjs';
import { tongyuPwa } from './build/tongyuPwa';

const build = '1.0.0+' + new Date().toISOString().replace(/[-:.]/g, '');

// 候选版只在回环地址运行，端口固定 5178（任务书指定的首选端口）。
// 本地点点对话与科普讨论由 Vite 的本机接口提供。
//
// 目录保护（负责人复核 01）：
// node_modules 是指向现用依赖目录的 junction，链接本身并不让目标只读。
// Vite 默认把依赖预构建缓存写到 node_modules/.vite —— 那会直接写进现用程序目录。
// 因此这里把所有可写路径都显式指向候选目录内部，现用目录只读使用。
export default defineConfig({
  plugins: [vue(), diandianChat(), knowledgeForum(), tongyuPwa(build)],
  define: { __TONGYU_BUILD__: JSON.stringify(build) },
  cacheDir: '.vite-cache',
  // 本机该目录的 deps_temp_* 子目录写入被策略拒绝；
  // 关闭依赖预构建发现，直接让浏览器按 ESM 加载依赖，
  // 仍然是同一份现有依赖，不安装、不升级。
  optimizeDeps: {
    noDiscovery: true,
    include: [],
  },
  server: {
    host: '127.0.0.1',
    port: 5179,
    strictPort: true,
    open: false,
    fs: candidateFs,
    // 本机在同步盘/沙箱路径上 watcher 会因临时文件占用报 EBUSY 并退出；
    // 候选版只用于本地验收，关闭文件监听以保证服务稳定（改动后重启即可）。
    watch: null,
  },
  preview: { host: '127.0.0.1', port: 5178, strictPort: true },
  build: {
    outDir: 'dist',
    sourcemap: false,
    emptyOutDir: true,
  },
});
