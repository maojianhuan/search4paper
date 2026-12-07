/* Verified official systems/security/software-engineering paper lists. No PDF requests. */
var Search4PaperSystemsSources = (() => {
  const configs = Search4PaperCore.SYSTEMS_SOURCES;
  const text = node => (node?.textContent || "").replace(/\s+/g, " ").trim();
  const html = raw => new DOMParser().parseFromString(raw, "text/html");
  const key = value => value.normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim();
  function configFor(conference, year) {
    const config = configs[conference]?.[year];
    if (!config) throw new Error(Search4PaperCore.sourceYearError(conference, year));
    return config;
  }
  function paper(conference, year, fields, provenance) {
    const config = configFor(conference, year);
    if (!fields.title || !fields.authors?.length || fields.authors.some(a => !a?.trim())) throw new Error(`${conference} 论文标题或作者不完整。`);
    const sourceURL = provenance.officialError ? provenance.urls[0] : config.sourceURL;
    return { source: conference.toLowerCase().replace(/ /g, "-"), year,
      venueID: Search4PaperCore.venueID(conference, year), id: `${year}:${encodeURIComponent(key(fields.title))}`,
      number: null, abstract: "", keywords: "", tldr: "", doi: "", pdfURL: "", bibtex: "", detailURL: "",
      url: sourceURL, sourceURL, sourceMetadata: provenance,
      track: "Research Papers", ...(config.warning ? { retrievalWarning: config.warning } : {}), ...fields };
  }
  function merge(papers) {
    const seen = new Map();
    for (const p of papers) {
      const prior = seen.get(p.id);
      if (!prior) seen.set(p.id, p);
      else {
        if (key(prior.title) !== key(p.title) || prior.authors.join(";") !== p.authors.join(";")) throw new Error("重复论文的标题/作者不一致。");
        if (p.cycles) prior.cycles = [...new Set([...(prior.cycles || []), ...p.cycles])];
      }
    }
    if (!seen.size) throw new Error("官方研究论文名单为空或结构无法识别，未保存。");
    return [...seen.values()];
  }
  function authors(raw) {
    let depth = 0, clean = "";
    for (const c of raw) {
      if (c === "(") depth++;
      else if (c === ")") { if (!depth) throw new Error("作者单位括号不匹配。"); depth--; }
      else if (!depth) clean += c;
    }
    if (depth) throw new Error("作者单位括号不完整。");
    return clean.split(/\s*(?:,|;|\band\b)\s*/).map(a => a.trim()).filter(Boolean);
  }
  function exposedLinks(node, base, selector = "a[href]") {
    let doi = "", detailURL = "", pdfURL = "";
    for (const a of node.querySelectorAll(selector)) {
      const url = new URL(a.getAttribute("href").trim(), base);
      if (!["https:", "http:"].includes(url.protocol)) continue;
      const match = url.href.match(/(?:doi\.org\/|dl\.acm\.org\/doi\/(?:abs\/|full\/|pdf\/)?)(10\.\d{4,9}\/[^?#\s]+)/);
      if (match) { doi = decodeURIComponent(match[1]); detailURL = url.href; }
      if (/\.pdf(?:$|\?)|\/doi\/pdf\/|arxiv\.org\/pdf\//.test(url.href)) pdfURL = url.href;
    }
    return { doi, detailURL, pdfURL, ...(detailURL ? { url: detailURL } : {}) };
  }
  function parseUSENIX(raw, conference, year, sourceURL, provenance) {
    const config = configFor(conference, year), doc = html(raw), base = config.sourceURL.replace(/technical-sessions$/, "");
    if (!text(doc.querySelector("title")).includes(`'${String(year).slice(-2)}`)) throw new Error("USENIX 页面年份无法核实。");
    const papers = [];
    for (const article of doc.querySelectorAll("article.node-paper")) {
      // Invited/keynote/award presentations use presented-by, not paper-people-text.
      const people = article.querySelector(".field-name-field-paper-people-text");
      if (!people) continue;
      const a = article.querySelector("h2 a[href]"), title = text(a);
      const url = a && new URL(a.getAttribute("href"), sourceURL).href;
      // Security 2026 includes a paper directly under /usenixsecurity26/yu-jerry.
      if (!url?.startsWith(base + "presentation/")
          && !(conference === "USENIX Security" && year === 2026 && url === base + "yu-jerry")) throw new Error("USENIX 论文详情不属于所选会议年份。");
      const names = (people.querySelector("p") || people).cloneNode(true);
      for (const em of names.querySelectorAll("em")) em.remove();
      papers.push(paper(conference, year, { title, authors: authors(text(names)), id: `${year}:${new URL(url).pathname}`,
        url, detailURL: url, abstract: text(article.querySelector('.field-name-field-paper-description-long, .field-name-field-paper-description')),
        ...(provenance.mode === "accepted-cycles" ? { cycles: [sourceURL], retrievalWarning: "仅官方已公布的周期录用名单，非最终完整 proceedings。" } : {}) }, provenance));
    }
    return merge(papers);
  }
  function completeUSENIX(p, raw) {
    const doc = html(raw), metas = name => [...doc.querySelectorAll(`meta[name="${name}"]`)].map(m => m.getAttribute("content").trim());
    const title = metas("citation_title")[0] || text(doc.querySelector("h1#page-title"));
    const authorList = metas("citation_author");
    if (!title || key(title.replace(/[{}]/g, "")) !== key(p.title)) throw new Error(`USENIX 论文详情元数据不符：${p.title}`);
    const date = metas("citation_publication_date")[0] || "";
    if (date && !date.startsWith(String(p.year))) throw new Error("USENIX 论文出版年份不符。");
    const first = metas("citation_firstpage")[0], last = metas("citation_lastpage")[0];
    const paperPDF = [...doc.querySelectorAll('.field-name-field-final-paper-pdf a[href]')].find(a => /\.pdf(?:$|\?)/i.test(a.href || a.getAttribute("href")) && !/appendix|slides|prepublication/i.test(text(a)));
    return { ...p, authors: authorList.length ? authorList : p.authors, date, publicationTitle: metas("citation_conference_title")[0] || "",
      doi: metas("citation_doi")[0] || "", pdfURL: metas("citation_pdf_url")[0] || (paperPDF ? new URL(paperPDF.getAttribute("href"), p.detailURL).href : ""),
      pages: first ? (last ? `${first}-${last}` : first) : "",
      abstract: p.abstract || text(doc.querySelector('.field-name-field-paper-description-long, .field-name-field-paper-description')) };
  }
  function securityCycleURLs(raw, year) {
    const base = configFor("USENIX Security", year).sourceURL.replace(/technical-sessions$/, "");
    const urls = [...new Set([...html(raw).querySelectorAll("a[href]")].map(a => new URL(a.getAttribute("href"), base).href)
      .filter(url => url.startsWith(base) && /^(cycle\d+|summer|fall|winter)-accepted-papers$/.test(url.slice(base.length))))];
    if (!urls.length) throw new Error("USENIX Security 尚无可核实的官方周期录用名单。");
    return urls;
  }
  async function fetchUSENIX(conference, year, settings) {
    const { request, signal, onProgress = () => {} } = settings, config = configFor(conference, year);
    let papers;
    let raw;
    try { raw = await request(config.sourceURL, signal, "text"); }
    catch (error) {
      signal?.throwIfAborted();
      // Only an unpublished (404) final list permits the explicit cycle-list path.
      if (conference !== "USENIX Security" || (error.status ?? error.xmlhttp?.status) !== 404) throw error;
    }
    if (raw !== undefined) papers = parseUSENIX(raw, conference, year, config.sourceURL, { mode: "final-program", urls: [config.sourceURL] });
    else {
      const home = config.sourceURL.replace(/technical-sessions$/, "");
      const urls = securityCycleURLs(await request(home, signal, "text"), year);
      const provenance = { mode: "accepted-cycles", urls };
      const lists = [];
      for (const url of urls) {
        signal?.throwIfAborted();
        lists.push(...parseUSENIX(await request(url, signal, "text"), conference, year, url, provenance));
      }
      papers = merge(lists);
    }
    // Metadata pages only: preserve official citation authors/PDF URLs without fetching PDFs.
    for (let i = 0; i < papers.length; i++) {
      signal?.throwIfAborted();
      papers[i] = completeUSENIX(papers[i], await request(papers[i].detailURL, signal, "text"));
      onProgress(i + 1, papers.length, `${conference} 论文元数据`);
    }
    return papers;
  }
  function parseCCS(data, year) {
    const config = configFor("CCS", year), papers = [];
    if (year === 2026) {
      const doc = html(data), provenance = { mode: "accepted-cycles", urls: [config.sourceURL], cycles: config.cycles };
      if (!text(doc.querySelector("title")).includes("CCS 2026")) throw new Error("CCS 页面年份不符。");
      for (const [index, label] of ["First Cycle", "Second Cycle"].entries()) {
        const headings = [...doc.querySelectorAll("h3")].filter(h => text(h) === label);
        const table = headings[0]?.nextElementSibling;
        if (headings.length !== 1 || !table?.matches("table.accepted-papers-table")) throw new Error(`CCS 缺少 ${label} 研究论文列表。`);
        const rows = [...table.querySelectorAll("tr")].filter(row => row.querySelector("td"));
        if (!rows.length) throw new Error(`CCS ${label} 研究论文列表为空。`);
        for (const row of rows) {
          const cells = row.querySelectorAll("td");
          if (cells.length !== 2) throw new Error("CCS 论文标题/作者列不完整。");
          const names = cells[1].cloneNode(true);
          for (const br of names.querySelectorAll("br")) br.replaceWith(";");
          papers.push(paper("CCS", year, { title: text(cells[0]), authors: authors(text(names)),
            cycles: [config.cycles[index]], ...exposedLinks(cells[0], config.sourceURL) }, provenance));
        }
      }
      return merge(papers);
    }
    if (typeof data === "string") data = JSON.parse(data);
    const provenance = { mode: "accepted-cycles", urls: [config.sourceURL, config.dataURL], cycles: config.cycles };
    for (const cycle of config.cycles) {
      if (!Array.isArray(data?.[cycle]) || !data[cycle].length) throw new Error(`CCS 缺少 ${cycle} 研究论文。`);
      for (const row of data[cycle]) {
        const title = typeof row.title === "string" ? row.title.replace(/^\(#\d+\)\s*/, "").trim() : "";
        const node = html("<div></div>").body;
        if (row.url) { const a = node.ownerDocument.createElement("a"); a.setAttribute("href", row.url); node.appendChild(a); }
        papers.push(paper("CCS", year, { title, authors: row.authors?.map(a => a.name?.trim()), cycles: [cycle],
          ...exposedLinks(node, config.sourceURL) }, provenance));
      }
    }
    return merge(papers);
  }
  function parseNDSS(raw, year) {
    const config = configFor("NDSS", year), doc = html(raw), papers = [];
    if (!text(doc.querySelector("title")).includes(String(year))) throw new Error("NDSS 页面年份不符。");
    const options = [...doc.querySelectorAll('select[name="tx_post_tag"] option[value]')].filter(o => o.value);
    if (options.length !== config.cycles.length || config.cycles.some(c => !options.some(o => o.value === c))) throw new Error("NDSS 录用周期无法核实。");
    const counts = options.map(o => Number(text(o).match(/\((\d+)\)$/)?.[1]));
    const provenance = { mode: "accepted-cycles", urls: [config.sourceURL], cycles: config.cycles };
    const list = doc.querySelector('select[name="tx_post_tag"]')?.closest('.pt-cv-wrapper');
    if (!list) throw new Error("NDSS 录用名单容器无法识别。");
    for (const row of list.querySelectorAll('.pt-cv-content-item')) {
      const a = row.querySelector('.pt-cv-title a[href]'), url = a && new URL(a.getAttribute("href"), config.sourceURL);
      if (!url || url.hostname !== "www.ndss-symposium.org" || !url.pathname.startsWith('/ndss-paper/')) throw new Error("NDSS 研究论文链接无法识别。");
      papers.push(paper("NDSS", year, { title: text(a), authors: authors(text(row.querySelector('.pt-cv-ctf-display_authors'))),
        url: url.href, detailURL: url.href }, provenance));
    }
    const result = merge(papers);
    if (counts.every(Number.isFinite) && result.length !== counts.reduce((a,b) => a+b, 0)) throw new Error("NDSS 论文数量与官方周期计数不符，名单可能分页或不完整。");
    return result;
  }
  function parseSIGCOMM(raw, year) {
    const config = configFor("SIGCOMM", year), doc = html(raw);
    if (year === 2026) {
      if (!text(doc.querySelector("title")).includes("SIGCOMM 2026")
          || !text(doc.body).includes("detailed technical program below is final")) throw new Error("SIGCOMM 2026 最终日程无法核实。");
      const papers = [], sessions = new Set();
      for (const cell of doc.querySelectorAll("table.long_table_program td")) {
        let session = "";
        for (const row of cell.children) {
          const heading = row.localName === "p" && row.querySelector(":scope > strong");
          if (heading) session = text(heading);
          // A cell can change from a research session to a sponsored/special session.
          if (!/^(Research|Experience) Session \d+:/.test(session)) continue;
          for (const title of row.querySelectorAll(".paper-title")) {
            const url = title.getAttribute("data-pdf"), doi = url?.match(/^https:\/\/dl\.acm\.org\/doi\/(10\.1145\/[^?#\s]+)$/)?.[1];
            if (!doi) throw new Error("SIGCOMM 主会论文缺少官方 DOI 链接。");
            sessions.add(session.split(":")[0]);
            const abstract = row.nextElementSibling?.matches(".paper-abstract") ? row.nextElementSibling : null;
            papers.push(paper("SIGCOMM", year, { title: text(title), authors: authors(text(row.querySelector(".table-description"))),
              doi, url, detailURL: url, track: session.startsWith("Research") ? "Research Papers" : "Experience Papers",
              abstract: text(abstract).replace(/^Abstract:\s*/, "") }, { mode: "final-program", urls: [config.sourceURL] }));
          }
        }
      }
      for (const [kind, count] of [["Research", 18], ["Experience", 6]]) {
        for (let i = 1; i <= count; i++) if (!sessions.has(`${kind} Session ${i}`)) throw new Error(`SIGCOMM 缺少 ${kind} Session ${i}，未返回部分名单。`);
      }
      return merge(papers);
    }
    if (!text(doc.querySelector("h1")).includes(`SIGCOMM ${year}`)) throw new Error("SIGCOMM 页面年份不符。");
    const heading = [...doc.querySelectorAll("h2")].find(h => text(h) === "Full papers");
    const list = heading?.parentElement.nextElementSibling;
    if (list?.localName !== "ul") throw new Error("SIGCOMM Full papers 列表无法识别。");
    return merge([...list.children].map(row => paper("SIGCOMM", year, {
      title: text(row.querySelector('.text-color-primary')), authors: authors(text(row.querySelector('.style_italic'))),
      track: "Full papers", ...exposedLinks(row, config.sourceURL)
    }, { mode: "accepted-papers", urls: [config.sourceURL] })));
  }
  function parseFSE(raw, year, conference = "FSE") {
    const config = configFor(conference, year), doc = html(raw);
    const title = text(doc.querySelector("title")).toLowerCase();
    if (!title.includes(`${conference === "OOPSLA" ? "splash" : conference.toLowerCase()} ${year}`) || !title.includes((config.track || "Research Papers").toLowerCase())) {
      throw new Error(`${conference} 页面不是所选年份 Research Papers。`);
    }
    const overview = doc.querySelector("#event-overview");
    if ((config.researchTrack || config.parser === "researchr") && ![...overview?.querySelectorAll("h3") || []].some(h => text(h) === "Accepted Papers")) {
      throw new Error(`${conference} 缺少官方 Accepted Papers 列表。`);
    }
    const rows = [...overview?.querySelectorAll("table tr") || []].filter(row => row.querySelector("td"));
    const papers = [];
    const track = (config.parser === "researchr" ? config.track : config.researchTrack) || "Research Papers";
    for (const row of rows) {
      if (text(row.querySelector(".prog-track")) !== track) {
        if (config.researchTrack || config.parser === "researchr") throw new Error(`${conference} 录用名单包含未知轨道。`);
        continue;
      }
      const a = row.querySelector("a[data-event-modal]");
      if (!a?.getAttribute("data-event-modal")) throw new Error(`${conference} 研究论文条目无法识别。`);
      if (config.excludedEvents?.includes(text(a)) || (conference === "OOPSLA" && text(a).startsWith("(TOPLAS)"))) continue;
      const publisherLinks = 'a[href*="doi.org/10.1145/"], a[href*="doi.org/10.1109/"], a[href*="doi.org/10.1007/"], a[href*="dl.acm.org/doi/10.1145/"]';
      const links = exposedLinks(row, config.sourceURL, config.parser === "researchr" ? publisherLinks : "a[href]");
      papers.push(paper(conference, year, { title: text(a), track, id: `${year}:${a.getAttribute("data-event-modal")}`,
        authors: [...row.querySelectorAll(".performers a")].map(text), ...links
      }, { mode: "accepted-papers", urls: [config.sourceURL] }));
    }
    if (config.count && papers.length !== config.count) throw new Error(`${conference} 录用名单数量不符。`);
    return merge(papers);
  }

  function parseSTOC(raw, year) {
    const config = configFor("STOC", year), doc = html(raw);
    if (!text(doc.querySelector("h1")).startsWith(`STOC '${String(year).slice(-2)}: Proceedings`)) {
      throw new Error("STOC 论文集年份不符。");
    }
    const provenance = { mode: "proceedings", urls: [config.sourceURL] };
    const papers = [];
    for (const heading of doc.querySelectorAll("#DLcontent h3")) {
      const authorList = heading.nextElementSibling;
      const { doi, detailURL } = exposedLinks(heading, config.sourceURL);
      if (!heading.querySelector("a.DLtitleLink") || !doi.startsWith(config.proceedingsDOI + ".")
          || !authorList?.matches("ul.DLauthors")) {
        throw new Error("STOC 论文的 DOI 或作者与正式论文集结构不符。");
      }
      const abstract = authorList.nextElementSibling;
      papers.push(paper("STOC", year, {
        id: `${year}:${doi}`, title: text(heading), authors: [...authorList.querySelectorAll("li.nameList")].map(text),
        doi, url: detailURL, detailURL, track: "Proceedings",
        abstract: abstract?.matches(".DLabstract") ? text(abstract) : ""
      }, provenance));
    }
    return merge(papers);
  }

  function parseIEEEVIS(raw, year, sourceURL, officialError) {
    const provenance = { mode: "final-program", urls: [sourceURL], ...(officialError ? { officialError } : {}) };
    const warning = officialError ? { retrievalWarning: `官网获取失败，使用 IEEE VIS 官方镜像：${officialError}` } : {};
    const track = "VIS Full Papers";
    if (year === 2025) {
      const records = JSON.parse(raw);
      if (!Array.isArray(records)) throw new Error("IEEE VIS 日程 JSON 不是论文列表。");
      return merge(records.filter(row => row.paper_type === "full" && row.event_id === "v-full").map(row => {
        const id = row.id || row.UID;
        if (!/^[a-f0-9-]+$/i.test(id || "") || !row.time_stamp?.startsWith(`${year}-`)) {
          throw new Error("IEEE VIS 日程论文标识或年份不符。");
        }
        const detailURL = new URL(`paper_${id}.html`, sourceURL).href;
        return paper("IEEE VIS", year, { id: `${year}:${id}`, track, title: row.title?.trim(),
          authors: row.authors?.map(author => author.name?.trim()), abstract: row.abstract?.trim() || "",
          keywords: row.keywords?.join("; ") || "", doi: row.doi || "", url: detailURL, detailURL, ...warning
        }, provenance);
      }));
    }

    const doc = html(raw);
    if (!text(doc.querySelector("title")).includes(`IEEE VIS ${year}`)) throw new Error("IEEE VIS 日程年份不符。");
    const expected = Number(text(doc.querySelector('[data-type-filter="full"] .u-filter-count')));
    const rows = [...doc.querySelectorAll('#papers-grid [data-program-card][data-type="full"]')];
    if (!expected || rows.length !== expected) throw new Error("IEEE VIS 正式长文数量与官方日程不符。");
    const papers = rows.map(row => {
      const id = row.getAttribute("data-paper-id");
      const link = row.querySelector(".program-card__title-link");
      const detailURL = new URL(link?.getAttribute("href") || "", sourceURL).href;
      if (!id || row.getAttribute("data-event-key") !== "v-full" || detailURL !== new URL(id, sourceURL).href) {
        throw new Error("IEEE VIS 日程论文链接或轨道不符。");
      }
      return paper("IEEE VIS", year, { id: `${year}:${id}`, track, title: text(link),
        authors: [...row.querySelectorAll(".program-card__people .program-card__person-link")].map(text),
        abstract: row.getAttribute("data-abstract") || "", keywords: row.getAttribute("data-keywords-label") || "",
        ...exposedLinks(row, sourceURL), url: detailURL, detailURL, ...warning
      }, provenance);
    });
    const unique = merge(papers);
    if (unique.length !== expected) throw new Error("IEEE VIS 正式长文存在重复记录。");
    return unique;
  }

  function repairISCAAuthors(names) {
    // The 2026 program has two lists with misbalanced Guangzhou affiliations.
    return names.replace(/((?:Jiahan Chen|Chenghong Zhu|Ge Bai) \(Guangzhou\))\)/g, "$1")
      .replace(/((?:Keming He|Xin Wang) \(The Hong Kong University of Science and Technology \(Guangzhou\)),/g, "$1),");
  }

  function parseSIGCHI(raw, conference, year) {
    const config = configFor(conference, year), program = JSON.parse(raw);
    const [, id, version] = config.sourceURL.match(/\/cache\/(\d+)\/(\d+)\/program$/);
    if (program.conference?.shortName !== conference || Number(program.conference.year) !== year
        || String(program.conference.id) !== id || String(program.publicationInfo?.version) !== version) {
      throw new Error(`${conference} 官方日程会议、年份或版本不符。`);
    }
    const types = new Set(program.contentTypes.filter(type => type.name.toLowerCase() === "paper").map(type => Number(type.id)));
    const people = new Map(program.people.map(person => [Number(person.id), person]));
    const provenance = { mode: "final-program", urls: [config.sourceURL] };
    const records = program.contents.filter(record => types.has(Number(record.typeId)) && !record.isBreak);
    if (records.length !== config.count) throw new Error(`${conference} 日程论文数量不符。`);
    const programURL = `https://programs.sigchi.org/${conference.toLowerCase()}/${year}/program/`;
    return merge(records.map(record => {
      const authorList = record.authors.map(({personId}) => {
        const person = people.get(Number(personId));
        return [person?.firstName, person?.middleInitial, person?.lastName].filter(Boolean).join(" ").trim();
      });
      if (!record.id) throw new Error(`${conference} 论文缺少日程标识。`);
      const doi = record.addons?.doi?.url?.match(/(?:doi\.org|dl\.acm\.org\/doi)\/(10\.[^?#\s]+)/)?.[1] || "";
      return paper(conference, year, { id: `${year}:${record.id}`, title: record.title.trim(), authors: authorList,
        abstract: record.abstract?.trim() || "", doi, url: doi ? `https://doi.org/${doi}` : programURL, track: config.track
      }, provenance);
    }));
  }

  function parseUbiComp(raw, year) {
    const conference = "UbiComp", config = configFor(conference, year), doc = html(raw);
    const pageTitle = text(doc.querySelector("title"));
    if (!/ubicomp/i.test(pageTitle) || !pageTitle.includes(String(year))) throw new Error("UbiComp 官方日程年份不符。");
    const provenance = { mode: "final-program", urls: [config.sourceURL] };
    const list = [];
    for (const item of doc.querySelectorAll("li")) {
      const doiLink = [...item.querySelectorAll("a[href]")].find(link =>
        /^https:\/\/(?:doi\.org\/|dl\.acm\.org\/doi\/(?:abs\/)?)10\.1145\/\d+$/.test(link.getAttribute("href")));
      if (year === 2025 ? !doiLink : text(item.querySelector(":scope > .id > .kindtag")) !== "IMWUT") continue;
      const headline = item.querySelector(year === 2025 ? "strong" : ":scope > .tt");
      const doi = doiLink?.getAttribute("href").match(/10\.1145\/\d+$/)?.[0];
      if (!doi || !headline) throw new Error("UbiComp IMWUT 条目缺少标题或 DOI。");
      const title = text(headline);
      let people = item.querySelector(":scope > .au");
      if (year === 2025) {
        if (doiLink.closest("li") !== item) continue;
        headline.remove();
        doiLink.remove();
        people = item;
      }
      list.push(paper(conference, year, { id: `${year}:${doi}`, title, authors: authors(text(people)),
        doi, url: `https://doi.org/${doi}`, track: config.track }, provenance));
    }
    const unique = merge(list);
    if (list.length !== config.count || unique.length !== config.count) throw new Error("UbiComp IMWUT 日程论文数量不符。");
    return unique;
  }

  function parseIEEEVR(raw, year) {
    const conference = "VR", config = configFor(conference, year), doc = html(raw);
    if (text(doc.querySelector("title")) !== `Papers | IEEE VR ${year}`) {
      throw new Error("IEEE VR 官方日程年份不符。");
    }
    const provenance = { mode: "final-program", urls: [config.sourceURL] };
    let list;
    if (year === 2025) {
      list = [...doc.querySelectorAll('p[id^="paper_"]')].flatMap(heading => {
        const people = heading.nextElementSibling, details = people?.nextElementSibling;
        if (!/^P\d+$/.test(details?.id || "")) return [];
        return [paper(conference, year, { id: `${year}:${details.id}`, title: text(heading),
          authors: [...people.querySelectorAll("span.bold")].map(node => text(node).replace(/,$/, "")),
          abstract: text(details.querySelector(".content-inner")), track: config.track,
          url: `${config.sourceURL}#${details.id}` }, provenance)];
      });
    } else {
      // This is a JSON object embedded in the published page. Do not execute the page script.
      const data = raw.match(/const psData\s*=\s*(\{.*?\n\});/s);
      if (!data) throw new Error("IEEE VR 日程缺少论文数据。");
      const sessions = Object.values(JSON.parse(data[1])).flat();
      list = sessions.flatMap(session => session.papers).filter(record => /^P\d+$/.test(record.id)).map(record =>
        paper(conference, year, { id: `${year}:${record.id}`, title: record.title.trim(),
          authors: record.authors.split(";").map(name => name.split(":", 1)[0].trim()), track: config.track
        }, provenance));
    }
    const unique = merge(list);
    if (list.length !== config.count || unique.length !== config.count) throw new Error("IEEE VR 主会日程论文数量不符。");
    return unique;
  }

  function parseMedium(raw, conference, year) {
    const config = configFor(conference, year), doc = html(raw);
    const pageTitle = text(doc.querySelector("title"));
    if (!pageTitle.includes(String(year)) && !pageTitle.includes(`${conference}${year % 100}`)) {
      throw new Error(`${conference} 官方页面年份无法核实。`);
    }
    let records;
    switch (config.parser) {
      case "eurosys": {
        const tables = doc.querySelectorAll("table.pap, table.papers");
        if (tables.length !== (year === 2025 ? 2 : 1)) throw new Error("EuroSys 缺少录用周期名单。");
        records = [...tables].flatMap(table => [...table.querySelectorAll("tbody tr")].map(row => [...row.cells || row.querySelectorAll("td")]));
        break;
      }
      case "atc": {
        const heading = doc.getElementById("all-accepted-papers");
        const list = heading?.nextElementSibling?.nextElementSibling;
        if (!list?.matches("ul.paperlist")) throw new Error("ATC 缺少 All Accepted Papers 列表。");
        records = [...list.querySelectorAll(":scope > li")].map(row => [row.querySelector("strong"), row.querySelector("em")]);
        break;
      }
      case "sosp":
        records = [...doc.querySelectorAll("ul.paperlist li")].map(row => [row.querySelector("b"), row.querySelector("em")]);
        break;
      case "cav": {
        const heading = [...doc.querySelectorAll("h4")].find(h => text(h) === "Research Papers");
        records = [...heading?.nextElementSibling?.querySelectorAll("li") || []].map(row => {
          const title = row.querySelector("p"), people = title?.querySelector("font");
          people?.remove();
          return [title, people];
        });
        break;
      }
      case "sp":
        records = [...doc.querySelectorAll(".list-group-item:has(.authorlist)")].map(row => {
          const names = row.querySelector(".authorlist");
          for (const br = names.querySelector("br"); br?.nextSibling;) br.nextSibling.remove();
          for (const sup of names.querySelectorAll("sup")) sup.remove();
          return [row.querySelector("b a"), names];
        });
        break;
      case "focs":
        records = [...doc.querySelectorAll(year === 2025 ? "table.alignleft td" : "td:has(.paper-title)")].map(cell => {
          if (year === 2026) return [cell.querySelector(".paper-title"), cell.querySelector(".paper-authors")];
          const title = cell.querySelector("em"), people = cell.querySelector("p");
          title?.remove();
          return [title, people];
        });
        break;
      case "architecture":
        records = [...doc.querySelectorAll("div.paper:has(.paper-title)")].flatMap(row => {
          const heading = row.closest(".panel-collapse")?.previousElementSibling;
          if (/Industry (Track|Session)|Opening Remarks/i.test(text(heading))) return [];
          if (!/Session \d+[A-Z]/i.test(text(heading))) throw new Error("主会研究论文场次无法核实。");
          const fields = [row.querySelector(".paper-title"), row.querySelector(".paper-authors")];
          return fields.some(node => text(node)) ? [fields] : [];
        });
        break;
      case "mobicom": {
        const main = doc.querySelector("#main article"), labels = text(main);
        if (!labels.includes("Summer Round") || !labels.includes("Winter Round")) throw new Error("MobiCom 缺少录用周期。");
        records = [...main.querySelectorAll(year === 2025 ? "p:has(> b):has(> i)" : "li:has(> .pauthors)")].map(row => [
          row.querySelector("b"), row.querySelector(year === 2025 ? "i" : ".pauthors")
        ]);
        break;
      }
      case "lics":
        records = [...doc.querySelectorAll("div.paper")].map(row => [
          row.querySelector(".title"), row.querySelector(".authors"), row.querySelector(".abstract-body"), row
        ]);
        break;
      case "infocom":
        records = [...doc.querySelectorAll("li:has(> p > strong)")].map(row => [
          row.querySelector("p > strong"), row.querySelector("p")?.nextElementSibling
        ]);
        break;
      case "hpdc":
        records = [...doc.querySelectorAll("td")].flatMap(row => {
          const label = [...row.querySelectorAll("b")].find(node => text(node) === "Authors:");
          if (!label) return [];
          const heading = row.querySelector("p > b"), people = label.closest("p");
          label.remove();
          return [[heading, people, null, heading?.parentElement]];
        });
        break;
      case "rtss":
        records = [];
        for (const heading of doc.querySelectorAll(year === 2025 ? "h2" : "h5")) {
          if (!/^Session \d+[A-Z]?:/.test(text(heading)) || text(heading).includes("Brief Presentations")) continue;
          if (year === 2025) {
            for (let row = heading.nextElementSibling; row && row.localName !== "h2"; row = row.nextElementSibling) {
              const title = row.localName === "p" && row.querySelector(":scope > strong");
              if (!title) continue;
              title.remove();
              for (const badge of row.querySelectorAll("mark")) badge.remove();
              records.push([title, row]);
            }
          } else {
            for (const row of heading.parentElement.querySelectorAll("ul > li")) {
              const people = row.querySelector("small.text-muted");
              for (const badge of row.querySelectorAll("small:not(.text-muted), span[aria-hidden]")) badge.remove();
              people?.remove();
              records.push([row, people]);
            }
          }
        }
        break;
      case "scarchive":
        records = [...doc.querySelectorAll('li:has(a[href^="paper_pages/pap"])')].map(row => [
          row.querySelector(".var-sub_title"), row.querySelector(".var-all_contributor_names_affs_short"), null, row
        ]);
        break;
      case "soda":
        records = [...doc.querySelectorAll("h2")].flatMap(heading => heading.nextElementSibling?.localName === "p"
          ? [[heading, heading.nextElementSibling]] : []);
        break;
    }
    if (records.length !== config.count) throw new Error(`${conference} 的官方论文列表不完整（${records.length}/${config.count}）。`);
    const provenance = { mode: "accepted-papers", urls: [config.sourceURL] };
    return merge(records.map(([heading, people, abstract, linkContainer]) => {
      let names = conference === "INFOCOM" && people ? text(html(`<p>${people.innerHTML.replace(/<[^>]+>/g, " ")}</p>`).querySelector("p")) : text(people);
      if (conference === "MobiCom") {
        names = names.replace(/^Authors:\s*/, "");
        if (year === 2025 && names.startsWith("Qingyong Hu")) names = names.replace("Science and Technology), Qian Zhang(HKUST)",
          "Science and Technology)), Qian Zhang(HKUST)");
      }
      if (conference === "LICS") names = names.replace(/\.$/, "");
      if (conference === "ISCA" && year === 2026) names = repairISCAAuthors(names);
      return paper(conference, year, { title: text(heading), authors: authors(names), track: config.track,
        abstract: text(abstract), ...(heading?.parentElement || linkContainer ? exposedLinks(linkContainer || heading.parentElement, config.sourceURL) : {}) }, provenance);
    }));

  }

  // Each archived page includes adjacent dates and covers the verified paper count.
  const linklingsDates = {
    SC: { 2025: "2025-11-19" },
    DAC: { 2025: "2025-06-24", 2026: "2026-07-28" },
    SIGGRAPH: { 2026: ["2026-07-20", "2026-07-21", "2026-07-22", "2026-07-23"] },
  };

  async function fetchLinklings(raw, conference, year, request, signal) {
    const config = configFor(conference, year);
    const event = conference === "SC" ? `sc${year % 100}` : `${conference.toLowerCase()}${year}`;
    const schedule = html(raw).querySelector(".linklings-wp-plugin-contents.program");
    if (schedule?.getAttribute("conference") !== conference || schedule.getAttribute("event") !== event) {
      throw new Error(`${conference} 日程会议或年份不符。`);
    }
    const provenance = { mode: "final-program", urls: [config.sourceURL] };
    const prefix = { DAC: "RESEARCH", SC: "pap", SIGGRAPH: "papers_" }[conference];
    const record = new RegExp(`<td class="title-speakers-td"><a data-link-type="[^"]*\\.${prefix}(\\d+)\\.presentation" href="([^"]+)">(.*?)</a>(.*?)</td>`, "gs");
    const papers = [];
    const dates = linklingsDates[conference][year];
    for (const day of Array.isArray(dates) ? dates : [dates]) {
      const path = schedule.querySelector(`.tablesched[date="${day}"]`)?.getAttribute("source") || "";
      const expected = `/wp-content/linklings_snippets/wp_program_view_all_${day}.txt`;
      if (!path.startsWith(expected) || (path !== expected && !/^\?v=\d+$/.test(path.slice(expected.length)))) {
        throw new Error(`${conference} 缺少 ${day} 的官方日程。`);
      }
      const snippet = await request(new URL(path, config.sourceURL).href, signal, "text");
      signal?.throwIfAborted();
      if (!snippet.includes("<!-- date_disp_table END -->")) throw new Error(`${day} 日程下载不完整。`);
      for (const [, number, href, titleHTML, details] of snippet.matchAll(record)) {
        const id = prefix + number;
        if (!details.includes('class="author speakers-line"')) throw new Error(`${id} 缺少官方作者。`);
        const authorPattern = new RegExp(`<a data-link-type="[^"]*\\.${id}\\.person"[^>]*>(.*?)</a>`, "gs");
        const name = fragment => text(html(`<p>${fragment}</p>`).querySelector("p"));
        const authors = [...details.matchAll(authorPattern)].map(match => name(match[1]));
        const detailURL = new URL(href.replaceAll("&amp;", "&"), config.sourceURL).href;
        papers.push(paper(conference, year, { id: `${year}:${id}`, title: name(titleHTML), authors,
          track: config.track, url: detailURL, detailURL }, provenance));
      }
    }
    const unique = merge(papers);
    if (unique.length !== config.count) throw new Error(`${conference} 官方日程论文数量不符。`);
    return unique;
  }

  function parseCrossrefProceedings(raw, conference, year, officialError) {
    const config = configFor(conference, year), atc = conference === "ACM SIGOPS ATC";
    const isbn = atc ? "" : config.fallbackURL.match(/isbn:(\d+)/)[1];
    const volumeDOI = atc ? "10.1145/3828523" : `10.1137/1.${isbn}`;
    const { message } = JSON.parse(raw);
    if (!Array.isArray(message?.items) || (!atc && message.items.length !== message["total-results"])) {
      throw new Error("Crossref 论文集书目不完整。");
    }
    const provenance = { mode: "crossref-fallback", urls: [config.fallbackURL], officialError };
    const list = message.items.filter(item => atc ? item.DOI?.startsWith(volumeDOI + ".") : item.type === "book-chapter").map(item => {
      const doi = item.DOI;
      const verified = atc
        ? item.type === "proceedings-article" && item["container-title"]?.includes("Proceedings of the 2026 ACM SIGOPS Annual Technical Conference")
        : item.ISBN?.includes(isbn);
      if (!verified || !doi.startsWith(volumeDOI + ".") || !/\.\d+$/.test(doi)) {
        throw new Error("Crossref 条目不属于所选论文集。");
      }
      return paper(conference, year, { id: `${year}:crossref:${doi}`, title: text(html(`<p>${item.title[0].replace(/<[^>]+>/g, " ")}</p>`).querySelector("p")),
        authors: item.author.map(author => [author.given, author.family].filter(Boolean).join(" ")),
        track: "Published proceedings", doi, url: `https://doi.org/${doi}`,
        retrievalWarning: `官网获取失败，当前为 Crossref 出版书目：${officialError}` }, provenance);
    });
    const unique = merge(list);
    if (list.length !== config.count || unique.length !== list.length) throw new Error("Crossref 出版论文数量或 DOI 不符。");
    return unique;
  }

  function parseDBLP(raw, conference, year, officialError, volumeURL) {
    const config = configFor(conference, year), url = volumeURL || config.fallbackURL;
    const doc = new DOMParser().parseFromString(raw, "application/xml");
    if (!["dblpcites", "dblp"].includes(doc.documentElement.localName) || doc.querySelector("parsererror")) {
      throw new Error("DBLP 未返回可解析的卷目录 XML。");
    }
    const isJournal = config.fallbackPrefix ? config.fallbackPrefix.startsWith("journals/") : Boolean(config.researchTrack);
    const journal = isJournal ? (config.fallbackPrefix?.split("/")[1] || (conference === "ISSTA" ? "pacmse" : "pacmpl")) : "";
    const prefix = config.fallbackPrefix || (journal ? `journals/${journal}` : "conf/stoc");
    const provenance = { mode: "dblp-fallback", urls: config.fallbackParts || [url], officialError };
    const list = [];
    const previousIMWUT = conference === "UbiComp" && url !== config.fallbackURL;
    const publicationYear = previousIMWUT ? year - 1 : year;
    const issues = previousIMWUT ? ["4"] : config.fallbackIssues || [conference];
    for (const record of doc.querySelectorAll(journal ? "article" : "inproceedings")) {
      const read = name => text(record.querySelector(name));
      const key = record.getAttribute("key") || "";
      if (journal) {
        if (!issues.includes(read("number").toUpperCase())) continue;
        if (!key.startsWith(prefix + "/") || read("volume") !== String(publicationYear - (journal === "pacmse" ? 2023 : 2016))) {
          throw new Error("DBLP 期刊卷期与所选会议不符。");
        }
      } else if (!key.startsWith(prefix + "/")) {
        throw new Error(`DBLP 论文不属于 ${conference}。`);
      }
      if (read("year") !== String(publicationYear)) throw new Error("DBLP 出版年份与所选年份不符。");
      const title = read("title"), authors = [...record.querySelectorAll("author")].map(text);
      if (/^(?:front matter|preface|(?:a )?message from the chairs|table of contents|proceedings)\.?$/i.test(title)
          || /editorial\.?$/i.test(title) || !authors.length) continue;
      const doi = read("doi") || [...record.querySelectorAll("ee")].map(text)
        .find(link => /^https?:\/\/(?:dx\.)?doi\.org\//i.test(link))?.replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, "") || "";
      if (config.proceedingsDOI && !doi.startsWith(config.proceedingsDOI + ".")) {
        throw new Error("DBLP 论文 DOI 与所选 STOC 论文集不符。");
      }
      const detailURL = `https://dblp.org/rec/${key}`;
      const scope = ["SIGGRAPH", "VR"].includes(conference) ? "会议论文集可能缺少期刊轨论文" : "覆盖可能不同";
      list.push(paper(conference, year, {
        id: `${year}:dblp:${key}`, title, authors, doi, detailURL, url: doi ? `https://doi.org/${doi}` : detailURL,
        pages: read("pages"), publicationTitle: read(journal ? "journal" : "booktitle"), track: "DBLP Published Bibliography",
        retrievalWarning: `官网获取失败，当前为 DBLP 已出版书目，${scope}：${officialError}`
      }, provenance));
    }
    if (!list.length) throw new Error("DBLP 卷目录没有可核实的会议论文。");
    return merge(list);
  }

  async function fetchAccepted(conference, year, settings) {
    const config = configFor(conference, year), { request, signal } = settings;
    signal?.throwIfAborted();
    if (config.usenix) return fetchUSENIX(conference, year, settings);
    try {
      const raw = await request(config.dataURL || config.sourceURL, signal, "text");
      signal?.throwIfAborted();
      if (config.researchTrack || config.parser === "researchr" || conference === "FSE") return parseFSE(raw, year, conference);
      if (config.parser === "linklings") return await fetchLinklings(raw, conference, year, request, signal);
      if (config.parser === "ubicomp") return parseUbiComp(raw, year);
      if (config.parser === "ieeevr") return parseIEEEVR(raw, year);
      if (config.parser === "sigchi") return parseSIGCHI(raw, conference, year);
      if (config.parser) return parseMedium(raw, conference, year);
      if (conference === "IEEE VIS") return parseIEEEVIS(raw, year, config.sourceURL);
      return ({ CCS: parseCCS, NDSS: parseNDSS, SIGCOMM: parseSIGCOMM, STOC: parseSTOC })[conference](raw, year);
    } catch (officialError) {
      signal?.throwIfAborted();
      if (!config.fallbackURL) throw officialError;
      const reason = officialError.message || String(officialError);
      try {
        if (config.fallbackParts) {
          const papers = [];
          for (const url of config.fallbackParts) {
            const raw = await request(url, signal, "text");
            signal?.throwIfAborted();
            papers.push(...parseDBLP(raw, conference, year, reason, url));
          }
          return merge(papers);
        }
        const raw = await request(config.fallbackURL, signal, "text");
        signal?.throwIfAborted();
        if (conference === "IEEE VIS") return parseIEEEVIS(raw, year, config.fallbackURL, reason);
        if (["SODA", "ACM SIGOPS ATC"].includes(conference)) return parseCrossrefProceedings(raw, conference, year, reason);
        return parseDBLP(raw, conference, year, reason);
      } catch (fallbackError) {
        signal?.throwIfAborted();
        throw new Error(`${conference} 官网获取失败：${reason}；回退获取失败：${fallbackError.message || fallbackError}`);
      }
    }
  }
  return { fetchAccepted, parseUSENIX, completeUSENIX, securityCycleURLs, parseCCS, parseNDSS, parseSIGCOMM, parseFSE, merge };
})();
