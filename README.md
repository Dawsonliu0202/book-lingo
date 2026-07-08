# BookLingo

BookLingo 是一个基于 `Tauri v2 + React + Rust + SQLite` 的外文电子书辅助阅读器项目骨架。

## 当前状态

- 已按 `docs/` 中的架构、UI、数据库和 IPC 文档搭起前后端目录结构
- 前端包含书架、阅读器、生词表、复习、设置五个页面骨架
- Rust 侧已经接入真实 EPUB metadata / spine / TOC / 封面提取流程
- 已集成完整官方 `ECDICT` 数据源（`770,611` 条记录），并通过资源签名自动判定是否需要重建本地词典库

## 开发命令

```bash
pnpm install
pnpm dev
pnpm build
cargo check --manifest-path src-tauri/Cargo.toml
```

如果需要运行桌面端，后续可安装 Tauri CLI 后执行：

```bash
pnpm tauri dev
```

## 打包 EXE

```bash
pnpm tauri build
```

构建产物输出到 `src-tauri/target/release/bundle/` 目录：
- `.msi` / `.exe` — Windows 安装包 / 安装程序
- `.exe` (nsis) — 便携版单文件（若启用 NSIS）

## 日志调试

- 前端统一使用 `src/lib/logger.ts`：`const logger = createLogger("reader")`
- 后端统一使用 `src-tauri/src/logging.rs`：`crate::logging::info("epub_importer", "import.start", json!({...}))`
- 开发模式下日志会同时输出到浏览器控制台、Tauri webview 和终端
- 桌面端日志文件会由 `tauri-plugin-log` 写入应用日志目录，文件名前缀为 `booklingo`

## 目录概览

```text
docs/         产品、架构、UI、数据库、IPC 文档
src/          React 前端
src-tauri/    Rust/Tauri 后端
```

## 下一步建议

1. 接入真实 `epub.js` 渲染与文件选择导入流程
2. 把书架和阅读器页面的 mock 展示切换到真实导入结果与章节数据
3. 为词典初始化和 EPUB 导入补充更细的前端进度反馈与异常提示
