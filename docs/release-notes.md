# search4paper 0.1.8

**让 AI agent 按明确范围查文献，减少调研中的遗漏。**

我最初开发 search4paper，是因为自己用 AI 查文献时，经常发现它漏掉相关论文。这个仓库提供了可以直接交给 **Codex 或其他能执行命令的 agent** 调用的工具：从指定会刊和年份采集论文记录，进行多字段检索，检查来源与覆盖情况，再基于证据完成文献调研。

## 交给 agent 做系统检索

- 通过 Python CLI 配置会刊、年份和主题词，检索标题、摘要、关键词与 TLDR。
- 输出 JSONL/CSV 候选、来源链接、命中片段和运行清单，供 agent 阅读、筛选、核对范围并撰写调研。
- 按需补齐引用数和作者机构证据；CLI 独立于 Zotero，使用 Python 3.10+ 标准库。

[Agent 快速开始与可运行示例](https://github.com/maojianhuan/search4paper/blob/main/docs/agent-guide.md#zh-cn)

关键词、元数据缺失和来源可用性仍会影响召回。工具帮助检查已查范围及缺口，不保证找到所有相关论文；agent 应在调研中明确未查范围与失败项。

## Zotero 0.1.8

本次 XPI 发布集中包含以下功能与修复；agent 调用的是仓库中的 Python CLI，XPI 提供 Zotero 内的交互入口。

- 支持 30 个会议、3 本期刊，并提示来源范围与可用年份。
- 跨来源关键词检索，合并本地名单、OpenReview 和 OpenAlex 候选；后续分页由用户主动加载。
- 查询选中论文的引用数、排序与 JSON 导出，导入时保留查询证据。
- 种子论文扩展、关系图谱与有界二跳发现，以及论文代码链接与 GitHub 仓库内容检查。
- 修复未知引用数误记为零、种子返回标识未核对、已有 OpenReview PDF 地址被遗漏的问题。

验证：174 项 Node 测试通过；包内源码与通过 138 项隔离 Linux Zotero 10.0.3 原生检查的版本一致。远程查询主要使用固定样本响应。

限制：Windows/macOS 与真实机构登录下载尚未完成验收；OpenReview 403 和 API 限流仍可能影响查询与全文。插件内的机构标签和检索条件保存尚未加入；Python CLI 已有机构证据能力。本次未更新 Windows EXE。

下载下方 `search4paper-0.1.8.xpi`，在 Zotero 10 的“工具 → 插件 → 从文件安装插件”中安装后重启。此前安装过本地 0.1.8 候选包的用户请手动重新安装。

[插件使用说明与支持范围](https://github.com/maojianhuan/search4paper/blob/zotero-v0.1.8/zotero-plugin/README.md)
