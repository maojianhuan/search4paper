# Agent quick start

[Home](../README.en.md) · [中文](#zh-cn) · [Full Python guide](python-guide.md#en)

Use these tools from Codex or another agent that can run terminal commands. The agent chooses the search scope, runs the CLI, examines the records and writes the review. The repository provides collection and retrieval tools; it does not require a dedicated agent integration or Zotero.

## 1. Open the repository

Requires Python 3.10+; the CLI uses the standard library. Collection and enrichment need network access.

```sh
git clone https://github.com/maojianhuan/search4paper.git
cd search4paper
python -m code.query_research_topic --help
```

## 2. Define a small, explicit search

Create `configs/my_topic.json`. This example looks for anomaly-related terms alongside time-series context in one conference year. It is a starting query, not a complete vocabulary for the field.

```json
{
  "targets": [{"conference": "ICLR", "year": 2026}],
  "search_fields": ["title", "abstract", "keywords", "tldr"],
  "context_anchors": ["time series"],
  "query_groups": {
    "anomaly_detection": {
      "terms": ["anomaly", "anomalies", "outlier"]
    }
  }
}
```

Run from the repository root:

```sh
python -m code.query_research_topic --config configs/my_topic.json --output-dir research_results/my_topic
```

The command reuses source snapshots under `output/`; missing snapshots are collected for the selected targets. Missing candidate abstracts may also trigger network requests. To add citation and affiliation evidence, explicitly append `--enrich-openalex`; `OPENALEX_API_KEY` can be supplied through the environment. Use a new result directory when preserving an earlier run, and expand the scope or vocabulary based on observed gaps.

For a local-only search of already collected snapshots, use:

```sh
python -m code.paper_search --config configs/my_topic.json --snapshot-output-root output --output-dir research_results/my_topic_local
```

This local-only command has a different report format: `coverage.csv` and `search_report.json` describe available and missing coverage. See the [full guide](python-guide.md#en).

## 3. Read the evidence before writing the review

For `query_research_topic`, a completed pipeline writes:

| File | What the agent should inspect |
| --- | --- |
| `candidate_papers.jsonl` / `.csv` | Candidate metadata, abstracts, source links, matched terms, fields and text snippets; enrichment fields when requested |
| `query_summary.csv` | Raw evidence counts and deduplicated counts by venue/year/group/field; do not sum rows as a global unique-paper total |
| `run_manifest.json` | Requested targets, source snapshots, record counts, integrity checks, missing candidate abstracts, warnings, enrichment errors and the run command |

Inspect stdout and the exit status. A collection failure can stop before the run manifest is written. Some incomplete operations return a nonzero status even when partial results exist; inspect the records and errors before deciding what succeeded. Exit 0 does not prove full coverage or semantic relevance.

Read the candidate abstracts, check relevance, and cite the original sources in the review. Distinguish the searched scope from unsearched venues/years, and identify missing metadata or failed requests. Use concrete missed-paper examples to revise the query rather than claiming that no further related work exists.

## Example task for your agent

> Investigate time-series anomaly detection in ICLR 2026 with this repository.
> Create an explicit topic configuration and call the Python CLI.
> Inspect the candidate JSONL and the run manifest, then group relevant papers by approach and cite their source links.
> Report the search scope, missing metadata, failed requests and unsearched areas. Suggest targeted follow-up queries where the evidence is weak.

The available sources and year rules are documented in the [Python guide](python-guide.md#zh-cn). The Python catalogue and Zotero plugin have different coverage.

<a id="zh-cn"></a>

## 中文：交给 agent 使用

这些工具可由 Codex 或其他具备终端执行能力的 agent 直接调用。agent 负责确定范围、执行命令、阅读候选并撰写调研；仓库提供采集与检索能力，无需专门的 agent 集成或 Zotero。

1. 准备 Python 3.10+，克隆仓库并在仓库根目录运行命令。CLI 只使用标准库，采集和补全需要联网。
2. 将上面的 JSON 保存为 `configs/my_topic.json`，按实际需求修改会议、年份和词组。示例只查 ICLR 2026，不代表该领域完整词表。
3. 执行上面的 `code.query_research_topic` 命令。已有来源快照会复用，缺失快照会采集，缺少候选摘要时也可能联网补全。
4. 读取 `candidate_papers.jsonl`、`query_summary.csv`、`run_manifest.json`，核对来源、命中依据及覆盖限制后，再筛选和归纳论文。

需要引用数和作者机构证据时，显式加 `--enrich-openalex`；可通过环境变量提供 `OPENALEX_API_KEY`。保留上次结果时使用新的输出目录。仅检索已有本地快照可使用上面的 `code.paper_search` 命令，它的覆盖报告是 `coverage.csv` 和 `search_report.json`。

注意 stdout 和退出码：采集失败可能在运行清单生成前中止；某些不完整运行会保留部分结果并返回非零退出码。退出 0 也不意味着文献查全或候选全部相关。

可以直接把这段话交给 agent：

> 使用这个仓库调研 ICLR 2026 中的时间序列异常检测工作。
> 创建明确的主题配置并调用 Python CLI。
> 检查候选 JSONL 和运行清单，阅读摘要后按方法归纳相关论文，附上原始来源链接。
> 说明检索范围、缺失元数据、失败请求和未查范围；针对证据不足的部分提出具体补查词组。

更多参数、来源年份口径、可选补全与人工筛选见 [Python 使用指南](python-guide.md#zh-cn)。Python CLI 与 Zotero 插件的支持范围分别维护。
