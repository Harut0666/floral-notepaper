import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// @ts-expect-error process is a nodejs global
const host = process.env.TAURI_DEV_HOST;

export default defineConfig(async () => ({
  plugins: [react(), tailwindcss()],
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    host: host || false,
    hmr: host
      ? {
          protocol: "ws",
          host,
          port: 1421,
        }
      : undefined,
    watch: {
      ignored: ["**/src-tauri/**"],
    },
  },
  build: {
    // 优化构建体积
    minify: 'terser',
    terserOptions: {
      compress: {
        drop_console: true, // 移除 console
        drop_debugger: true, // 移除 debugger
      },
    },
    // 代码分割优化
    rollupOptions: {
      output: {
        manualChunks: {
          // 将大型依赖分离成独立的 chunk
          'react-vendor': ['react', 'react-dom'],
          'editor': ['@codemirror/commands', '@codemirror/state', '@codemirror/view', 'md-editor-rt'],
          'charts': ['echarts', 'mermaid'],
          'highlight': ['highlight.js', 'katex'],
        },
      },
    },
    // 增加 chunk 大小警告阈值
    chunkSizeWarningLimit: 1000,
    // 启用 CSS 代码分割
    cssCodeSplit: true,
    // 生成 sourcemap（可选，生产环境可以关闭以减小体积）
    sourcemap: false,
  },
}));
