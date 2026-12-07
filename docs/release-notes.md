## search4paper 是什么？

search4paper 帮 AI agent 按指定会刊、年份和主题查论文，核对检索范围，减少文献调研中的遗漏。你也可以在 Zotero 里自己搜论文，把选中的结果添加到文献库。

## 怎么用？

- **交给 AI agent**。在 Codex 或其他能运行命令的 agent 中打开仓库，告诉它「用 search4paper 查 ICML 2026 关于时间序列异常检测的论文」。[Agent 快速开始](https://github.com/maojianhuan/search4paper/blob/zotero-v0.1.9/docs/agent-guide.md#zh-cn)
- **在 Zotero 里自己搜**。下载下方的 `search4paper-0.1.9.xpi`，在 Zotero 10 中打开「工具 → 插件 → 从文件安装插件」。重启后，从「工具」菜单打开 search4paper，选择会议和年份，输入关键词，勾选论文并导入。

## 支持哪些会议？

0.1.9 的 Python CLI 和 Zotero 插件均已覆盖 CCF 目录中的全部 58 个 A 类会议。可查询的年份和论文轨道因会议而异。[支持范围](https://github.com/maojianhuan/search4paper/blob/zotero-v0.1.9/zotero-plugin/README.md#支持的来源和年份)
