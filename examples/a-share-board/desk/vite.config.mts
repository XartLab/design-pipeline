// 在 KatanaUI 仓库里打包三张工作台：见上一级 README 的「改工作台」。
import tailwindcss from '@tailwindcss/vite'
import { resolve } from 'node:path'
import { defineConfig } from 'vite-plus'
import { sourceConditions } from '../vite.config.ts'

export default defineConfig({
  root: resolve(import.meta.dirname, '..'),
  publicDir: false,
  plugins: [tailwindcss()],
  ...sourceConditions,
  define: { 'process.env.NODE_ENV': '"production"' },
  build: {
    outDir: resolve(import.meta.dirname, 'out'),
    emptyOutDir: true,
    cssCodeSplit: false,
    lib: { entry: resolve(import.meta.dirname, 'main.tsx'), formats: ['iife'], name: 'AShareDesk', fileName: () => 'desk.js', cssFileName: 'desk' },
  },
})
