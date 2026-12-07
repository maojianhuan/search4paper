# search4paper 0.1.9

Python CLI 和 Zotero 插件现已覆盖 CCF 2026 目录中全部 58 个 A 类会议。插件共支持 64 个会议、3 本期刊。

- 按会议、届次和论文轨道采集，优先使用会议官网、官方日程或官方论文集。
- 部分来源获取失败时，回退到 DBLP、Crossref 或官方镜像，并记录实际来源。已出版书目的范围可能与官网录用名单不同。
- 可查询届次因会议而异。例如，插件目前支持 2026 年 SIGGRAPH 和 2025 年 ACM MM。具体届次、轨道及回退规则见插件使用说明。

发布前，Python 回归测试 148 项通过、27 项跳过，插件 Node 测试 175 项通过。会议覆盖按目录条目计算，论文记录、历年来源与全文下载的验证以对应测试和来源检查为限。

在 Zotero 10 中，选择「工具 → 插件 → 从文件安装插件」，安装下方的 `search4paper-0.1.9.xpi` 后重启。

[插件使用说明与支持范围](https://github.com/maojianhuan/search4paper/blob/zotero-v0.1.9/zotero-plugin/README.md) · [Python CLI 使用说明](https://github.com/maojianhuan/search4paper/blob/zotero-v0.1.9/docs/python-guide.md)
