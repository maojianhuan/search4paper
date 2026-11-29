# search4paper

**Give your AI agent a systematic way to search the literature.**

[中文](README.md) · [Agent quick start](docs/agent-guide.md) · [Zotero v0.1.8](https://github.com/maojianhuan/search4paper/releases/download/zotero-v0.1.8/search4paper-0.1.8.xpi) · [Release notes](https://github.com/maojianhuan/search4paper/releases/tag/zotero-v0.1.8)

I started search4paper because the AI literature searches I used kept missing relevant papers. It gives **Codex and other agents that can run commands** tools to collect paper records, search explicit venues and years, and inspect source evidence before writing a review.

## What your agent gets

- **A defined search scope.** Collect records for chosen conferences, journals and years, and reuse existing source snapshots.
- **More than title search.** Match topic terms across titles, abstracts, keywords and TLDR, with optional abstract enrichment.
- **Evidence it can inspect.** Keep source links, matched terms and excerpts; inspect collection scope, missing metadata and enrichment errors.
- **Results it can work with.** Read JSONL/CSV candidates, optionally enrich citation and affiliation evidence, then screen and synthesize the findings.

The aim is fewer overlooked papers and clearer coverage. Keyword matches and available metadata still limit recall; a successful run does not prove that every relevant paper was found.

## Use with Codex or another agent

Clone this repository and open it in an agent with terminal access. The CLI needs **Python 3.10+**, uses the standard library, and runs independently of Zotero. Collection and enrichment require network access.

Give the agent a task such as:

> Use search4paper to investigate time-series anomaly detection in ICLR 2026.
> Read docs/agent-guide.md, create a topic configuration, and call the Python CLI.
> Inspect the candidate records and run manifest before summarizing relevant papers.
> Include source links and report missing metadata, failed queries and unsearched scope.

```sh
python -m code.query_research_topic --help
```

[Runnable configuration, commands and output files →](docs/agent-guide.md)

## Use in Zotero

Prefer to browse and organize papers yourself? The **Zotero 10 plugin** adds search, abstract previews, citation counts, discovery graphs, full-text lookup and GitHub repository checks.

1. Download [search4paper-0.1.8.xpi](https://github.com/maojianhuan/search4paper/releases/download/zotero-v0.1.8/search4paper-0.1.8.xpi).
2. Open **Tools → Plugins → ⚙ → Install Plugin From File** and select the XPI.
3. Restart Zotero, then open **Tools → search4paper**.

The plugin currently has a **Chinese interface** and supports **30 conferences and 3 journals**, with venue/year limits. It requires no Python or local server. [Supported sources and years →](zotero-plugin/README.md#支持的来源和年份)

## Documentation

| Need | Start here |
| --- | --- |
| Let an agent run a literature search | [Agent quick start](docs/agent-guide.md) |
| Python UI, CLI options and source coverage | [Python guide](docs/python-guide.md#en) |
| Plugin usage and source details | [Zotero guide (中文)](zotero-plugin/README.md) |
| Planned features and known limitations | [Roadmap (中文)](TODO.md) |

CLI and plugin coverage differ. Citation data and full-text access depend on external providers. Zotero UI validation has been on Linux; Windows/macOS validation remains pending. The existing Windows EXE does not include all current source features.

## Requests & feedback

If your AI literature searches miss papers, or the tool does not yet fit your research workflow, [share your literature research needs](https://github.com/maojianhuan/search4paper/issues/new?template=research-request.yml). Describe your topic, search scope and current difficulties. I will use these concrete examples to prioritize features that can help more researchers.

Found a missed paper or a source that does not work? [Open an issue](https://github.com/maojianhuan/search4paper/issues) with the venue, year and a reproducible query. Concrete missed-paper examples help improve the tool.

[MIT license](LICENSE)
