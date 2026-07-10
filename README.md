<p align="center">
  <img src="docs/assets/app-icon.png" width="96" alt="BookLingo logo" />
</p>

<h1 align="center">BookLingo</h1>

<p align="center">
  安静读原文，顺手查生词。
</p>

<p align="center">
  <a href="https://dawsonliu0202.github.io/book-lingo/">产品介绍页</a>
  ·
  <a href="https://github.com/Dawsonliu0202/book-lingo/releases">下载 Releases</a>
  ·
  <a href="https://github.com/Dawsonliu0202/book-lingo/issues">反馈问题</a>
  ·
  <a href="docs/012-开发指南.md">开发指南</a>
</p>

<p align="center">
  <img alt="Tauri" src="https://img.shields.io/badge/Tauri-v2-2f6f63?style=flat-square" />
  <img alt="React" src="https://img.shields.io/badge/React-18-4f8f7b?style=flat-square" />
  <img alt="Rust" src="https://img.shields.io/badge/Rust-backend-b86b3c?style=flat-square" />
  <img alt="SQLite" src="https://img.shields.io/badge/SQLite-local--first-335c67?style=flat-square" />
</p>

## 项目简介

BookLingo 是一个面向外文电子书阅读的桌面阅读器。它把 EPUB 原文阅读、悬浮查词、离线词典、生词沉淀和卡片复习放在同一个阅读空间里，让查词不打断阅读，让复习自然回到上下文。

项目基于 `Tauri v2 + React + Rust + SQLite` 构建，优先服务本地阅读、本地词典和本地数据。

## 核心能力

| 能力 | 说明 |
| --- | --- |
| 原文阅读 | 面向 EPUB 的桌面阅读体验 |
| 悬浮查词 | 鼠标停留即可查看释义 |
| 离线词典 | 内置 ECDICT，约 `770,611` 条词条 |
| 生词沉淀 | 查过、读过、记过的词留在生词本 |
| 卡片复习 | 从阅读上下文回到记忆 |
| 阅读调节 | 主题、字号、行距和页边距可调 |

## 当前状态

- 已完成书架、阅读器、生词表、复习、设置等页面骨架
- Rust 侧已接入 EPUB metadata / spine / TOC / 封面提取流程
- ECDICT 资源支持签名判定，按需重建本地词典库
- 产品介绍页已部署到 GitHub Pages

## 技术栈

```text
Desktop   Tauri v2
Frontend  React 18 / TypeScript / Vite / Tailwind CSS / Zustand
Backend   Rust / SQLite
Dict      ECDICT
```

## 文档导航

| 文档 | 内容 |
| --- | --- |
| [开发指南](docs/012-开发指南.md) | 本地开发、调试、打包与发布前自查 |
| [项目功能文档](docs/001-项目功能文档.md) | 产品范围与功能拆解 |
| [项目架构设计文档](docs/002-项目架构设计文档.md) | 前后端模块与数据流 |
| [全局 UI 设计系统与组件库方案](docs/003-全局UI设计系统与组件库方案.md) | 视觉系统与组件约束 |
| [数据库设计文档](docs/004-数据库设计文档.md) | SQLite 表结构与迁移 |
| [IPC 接口契约文档](docs/005-IPC接口契约文档.md) | Tauri command 契约 |
| [开发规范与工作流文档](docs/007开发规范与工作流文档.md) | 分支、提交、命名和自查规范 |

## 目录结构

```text
docs/         产品、架构、UI、数据库、IPC 与开发文档
src/          React 前端
src-tauri/    Rust / Tauri 后端
```

## License

暂未声明开源许可证。
