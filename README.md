# search4paper

**让 AI agent 按明确范围查文献，减少调研中的遗漏。**

[English](README.en.md) · [Agent 快速开始](docs/agent-guide.md#zh-cn) · [Zotero v0.1.9](https://github.com/maojianhuan/search4paper/releases/download/zotero-v0.1.9/search4paper-0.1.9.xpi) · [更新说明](https://github.com/maojianhuan/search4paper/releases/tag/zotero-v0.1.9)

我最初开发 search4paper，是因为自己用 AI 查文献时，经常发现它漏掉相关论文。这个仓库提供了可以直接交给 **Codex 或其他能执行命令的 agent** 调用的工具：采集论文记录、按会刊和年份检索、核对来源与覆盖情况，再基于证据完成文献调研。

## 给 agent 补上什么

- **明确检索范围**：按会议、期刊和年份采集记录，复用已有来源快照。
- **不只看标题**：在标题、摘要、关键词和 TLDR 中匹配主题词，按需补全摘要。
- **保留可核对的证据**：输出来源链接、命中词和原文片段，检查采集范围、缺失元数据及补全错误。
- **提供可继续处理的结果**：读取 JSONL/CSV 候选，按需补齐引用数与机构证据，再筛选、归纳和撰写调研。

目标是减少漏检、说清覆盖范围。关键词和可用元数据仍会影响召回；运行成功不代表已经找到全部相关论文。

## 交给 Codex 或其他 agent

克隆仓库，在具备终端执行能力的 agent 中打开。CLI 需要 **Python 3.10+**，只使用标准库，独立于 Zotero 运行；采集与补全需要联网。

可以直接给 agent 这样的任务：

> 使用 search4paper 调研 ICLR 2026 中的时间序列异常检测工作。
> 先读 docs/agent-guide.md，创建主题配置并调用 Python CLI。
> 检查候选记录和运行清单后，再归纳相关论文。
> 附上来源链接，并说明缺失摘要、失败查询和未检索范围。

```sh
python -m code.query_research_topic --help
```

[查看可运行的配置、命令和输出文件 →](docs/agent-guide.md#zh-cn)

## 在 Zotero 中使用

也可以自己浏览和整理论文。**Zotero 10 插件**提供检索、摘要预览、引用数、文献关系图谱、全文查找和 GitHub 仓库检查。

1. 下载 [search4paper-0.1.9.xpi](https://github.com/maojianhuan/search4paper/releases/download/zotero-v0.1.9/search4paper-0.1.9.xpi)。
2. 打开 **工具 → 插件 → ⚙ → 从文件安装插件**，选择 XPI。
3. 重启 Zotero，从 **工具 → search4paper** 打开插件。

插件目前为**中文界面**，支持 **64 个会议、3 本期刊**，各来源有年份限制；无需 Python 或本地服务。[查看支持来源与年份 →](zotero-plugin/README.md#支持的来源和年份)

## 使用文档

| 你想做什么 | 查看这里 |
| --- | --- |
| 让 agent 执行文献检索 | [Agent 快速开始](docs/agent-guide.md#zh-cn) |
| Python 界面、命令行参数及来源覆盖 | [Python 使用指南](docs/python-guide.md#zh-cn) |
| 了解插件操作与来源细节 | [Zotero 使用指南](zotero-plugin/README.md) |
| 查看计划与已知限制 | [任务路线](TODO.md) |

CLI 与插件支持范围不同；引用数据和全文访问取决于外部服务。Zotero 界面已在 Linux 中验证，Windows/macOS 尚待实测。仓库既有 Windows EXE 尚未包含当前源码的全部功能。

## 需求与反馈

如果你也遇到 AI 查文献不全，或希望工具支持自己的调研流程，欢迎 [提交文献调研需求](https://github.com/maojianhuan/search4paper/issues/new?template=research-request.yml)。描述你的研究主题、检索范围和当前困难；我会结合具体场景，优先考虑能帮助更多人的功能适配。

发现漏检论文或不可用的来源？请在 [Issue](https://github.com/maojianhuan/search4paper/issues) 中提供会议、年份和可复现查询。具体的漏检样例能帮助改进工具。

[MIT 许可证](LICENSE)
