/* Pure retrieval/matching logic; also exercised by Node's built-in test runner. */
var Search4PaperCore = (() => {
  const FIELDS = ["title", "abstract", "keywords", "tldr"];
  const CONFERENCES = ["ICML", "NeurIPS", "ICLR", "AAAI", "ACL", "CVPR", "ICCV", "EMNLP", "ECCV", "CRYPTO", "EUROCRYPT", "ASIACRYPT", "ICDE", "SIGMOD", "KDD", "SIGIR", "VLDB", "FAST", "NSDI", "OSDI", "USENIX Security", "CCS", "NDSS", "SIGCOMM", "FSE", "PLDI", "POPL", "ISSTA", "STOC", "IEEE VIS", "PPoPP", "HPCA", "ASE", "FM", "EuroSys", "SOSP", "CAV", "S&P", "FOCS", "ICSE", "ISCA", "MICRO", "ASPLOS", "MobiCom", "LICS", "INFOCOM", "HPDC", "RTSS", "CHI", "UIST", "DAC", "SC", "SODA", "ACM SIGOPS ATC", "OOPSLA", "CSCW", "UbiComp", "SIGGRAPH", "VR", "WWW", "IJCAI", "ACM MM", "IROS", "ICRA"];
  // CCF 2026: JMLR / TPAMI are AI A; TKDE is database/data mining A.
  // TNNLS is B and TMLR is not listed, so neither belongs to this A-only addition.
  const JOURNAL_SOURCES = {
    JMLR: { title: "Journal of Machine Learning Research", issn: "1533-7928", source: "jmlr",
      years: [2025, 2026], volumes: { 2025: 26, 2026: 27 },
      yearBasis: "JMLR 卷目录标注的出版年",
      warning: "JMLR 官网卷目录与论文详情；含 MLOSS 等栏目；当年目录会持续更新。" },
    TPAMI: { title: "IEEE Transactions on Pattern Analysis and Machine Intelligence", issn: "0162-8828", source: "crossref-journal",
      years: [2025, 2026], yearBasis: "Crossref published（登记的最早出版日期）",
      warning: "按 Crossref 登记的最早出版年查询，可能与卷期年不同；仅覆盖已索引 journal-article，可能含社论、勘误；摘要可能缺失。" },
    TKDE: { title: "IEEE Transactions on Knowledge and Data Engineering", issn: "1041-4347", source: "crossref-journal",
      years: [2025, 2026], yearBasis: "Crossref published（登记的最早出版日期）",
      warning: "按 Crossref 登记的最早出版年查询，可能与卷期年不同；仅覆盖已索引 journal-article，可能含社论、勘误；摘要可能缺失。" }
  };
  // Verified PaperPlaza technical-program days, not an acceptance-only feed.
  const ROBOTICS_SOURCES = {
    IROS: { 2025: { code: "IROS25", days: [1, 2, 3], dates: { 1: "Tuesday October 21, 2025", 2: "Wednesday October 22, 2025", 3: "Thursday October 23, 2025" } } },
    ICRA: { 2026: { code: "ICRA26", days: [3, 4, 5], dates: { 3: "Tuesday June 2, 2026", 4: "Wednesday June 3, 2026", 5: "Thursday June 4, 2026" } } }
  };
  const VENUES = [...CONFERENCES, ...Object.keys(JOURNAL_SOURCES)];
  // CCF 2026: supported subset of code/ccf_venues.json; https://ccf.atom.im/
  const CONFERENCE_CATEGORIES = {
    "ICML": {
      "field": "人工智能",
      "type": "会议",
      "rank": "A"
    },
    "NeurIPS": {
      "field": "人工智能",
      "type": "会议",
      "rank": "A"
    },
    "ICLR": {
      "field": "人工智能",
      "type": "会议",
      "rank": "A"
    },
    "AAAI": {
      "field": "人工智能",
      "type": "会议",
      "rank": "A"
    },
    "ACL": {
      "field": "人工智能",
      "type": "会议",
      "rank": "A"
    },
    "CVPR": {
      "field": "人工智能",
      "type": "会议",
      "rank": "A"
    },
    "ICCV": {
      "field": "人工智能",
      "type": "会议",
      "rank": "A"
    },
    "EMNLP": {
      "field": "人工智能",
      "type": "会议",
      "rank": "B"
    },
    "ECCV": {
      "field": "人工智能",
      "type": "会议",
      "rank": "B"
    },
    "CRYPTO": {
      "field": "网络与信息安全",
      "type": "会议",
      "rank": "A"
    },
    "EUROCRYPT": {
      "field": "网络与信息安全",
      "type": "会议",
      "rank": "A"
    },
    "ASIACRYPT": {
      "field": "网络与信息安全",
      "type": "会议",
      "rank": "B"
    },
    "ICDE": {
      "field": "数据库/数据挖掘/内容检索",
      "type": "会议",
      "rank": "A"
    }
  };
  for (const name of ["SIGMOD", "KDD", "SIGIR", "VLDB"]) {
    CONFERENCE_CATEGORIES[name] = { field: "数据库/数据挖掘/内容检索", type: "会议", rank: "A" };
  }
  // Explicit official mappings; never extrapolate publication/calendar years.
  const DATABASE_SOURCES = {
    SIGMOD: { 2025: { sourceURL: "https://sigmodconf.hosting.acm.org/2025/sigmod_papers.shtml", rounds: ["round4", "round3", "round2", "round1"] } },
    KDD: { 2025: { sourceURL: "https://kdd.org/kdd2025/research-track-papers-2/",
      cycles: ["KDD.org/2025/Research_Track_August", "KDD.org/2025/Research_Track_February"],
      acceptedVenues: ["KDD 2025 Research Track August", "KDD 2025 Research Track February"] } },
    SIGIR: { 2025: { sourceURL: "https://sigir2025.dei.unipd.it/accepted-papers.html", tracks: ["full-papers", "short-papers"] } },
    VLDB: { 2025: { sourceURL: "https://www.vldb.org/pvldb/volumes/18/", volume: 18,
      issues: [1,2,3,4,5,6,7,8,9,10,11],
      mappingURL: "https://www.vldb.org/pvldb/vol18/FrontMatterVol18No12.pdf" } }
  };
  // Verified medium-difficulty conference editions.
  const CONFERENCE_EDITIONS = {
    "PPoPP": { name: "ACM SIGPLAN Symposium on Principles & Practice of Parallel Programming", field: "计算机体系结构/并行与分布计算/存储系统",
      editions: {
        2025: {"sourceURL": "https://ppopp25.sigplan.org/track/PPoPP-2025-Main-Conference-1", "parser": "researchr", "track": "Main Conference", "count": 49, "fallbackURL": "https://dblp.org/db/conf/ppopp/ppopp2025.xml", "fallbackPrefix": "conf/ppopp"},
        2026: {"sourceURL": "https://ppopp26.sigplan.org/track/PPoPP-2026-papers", "parser": "researchr", "track": "Main Conference", "count": 51, "fallbackURL": "https://dblp.org/db/conf/ppopp/ppopp2026.xml", "fallbackPrefix": "conf/ppopp"},
      } },
    "HPCA": { name: "IEEE International Symposium on High Performance Computer Architecture", field: "计算机体系结构/并行与分布计算/存储系统",
      editions: {
        2026: {"sourceURL": "https://2026.hpca-conf.org/track/hpca-2026-main-conference", "parser": "researchr", "track": "Main Conference", "count": 119, "fallbackURL": "https://dblp.org/db/conf/hpca/hpca2026.xml", "fallbackPrefix": "conf/hpca"},
      } },
    "ASE": { name: "International Conference on Automated Software Engineering", field: "软件工程/系统软件/程序设计语言",
      editions: {
        2026: {"sourceURL": "https://conf.researchr.org/track/ase-2026/ase-2026-research-track", "parser": "researchr", "track": "Research Papers", "count": 263, "fallbackURL": "https://dblp.org/db/conf/kbse/ase2026.xml", "fallbackPrefix": "conf/kbse"},
        2025: {"sourceURL": "https://conf.researchr.org/track/ase-2025/ase-2025-papers", "parser": "researchr", "track": "Research Papers", "count": 246, "fallbackURL": "https://dblp.org/db/conf/kbse/ase2025.xml", "fallbackPrefix": "conf/kbse"},
      } },
    "FM": { name: "International Symposium on Formal Methods", field: "软件工程/系统软件/程序设计语言",
      editions: {
        2026: {"sourceURL": "https://conf.researchr.org/track/fm-2026/fm-2026-research-paper", "parser": "researchr", "track": "Research Track", "count": 43, "fallbackURL": "https://dblp.org/db/conf/fm/fm2026.xml", "fallbackPrefix": "conf/fm"},
      } },
    "EuroSys": { name: "European Conference on Computer Systems", field: "计算机体系结构/并行与分布计算/存储系统",
      editions: {
        2025: {"sourceURL": "https://2025.eurosys.org/accepted-papers.html", "parser": "eurosys", "track": "Accepted Papers", "count": 85, "fallbackURL": "https://dblp.org/db/conf/eurosys/eurosys2025.xml", "fallbackPrefix": "conf/eurosys"},
        2026: {"sourceURL": "https://2026.eurosys.org/papers.html", "parser": "eurosys", "track": "Accepted Papers", "count": 138, "fallbackURL": "https://dblp.org/db/conf/eurosys/eurosys2026.xml", "fallbackPrefix": "conf/eurosys"},
      } },
    "SOSP": { name: "ACM Symposium on Operating Systems Principles", field: "软件工程/系统软件/程序设计语言",
      editions: {
        2025: {"sourceURL": "https://sigops.org/s/conferences/sosp/2025/accepted.html", "parser": "sosp", "track": "Accepted Papers", "count": 66, "fallbackURL": "https://dblp.org/db/conf/sosp/sosp2025.xml", "fallbackPrefix": "conf/sosp"},
        2026: {"sourceURL": "https://sigops.org/s/conferences/sosp/2026/accepted.html", "parser": "sosp", "track": "Accepted Papers", "count": 62, "fallbackURL": "https://dblp.org/db/conf/sosp/sosp2026.xml", "fallbackPrefix": "conf/sosp"},
      } },
    "CAV": { name: "International Conference on Computer Aided Verification", field: "计算机科学理论",
      editions: {
        2025: {"sourceURL": "https://conferences.i-cav.org/2025/accepted/", "parser": "cav", "track": "Research Papers", "count": 51, "fallbackURL": "https://dblp.org/db/conf/cav/cav2025.xml", "fallbackPrefix": "conf/cav"},
        2026: {"sourceURL": "https://conferences.i-cav.org/2026/accepted/", "parser": "cav", "track": "Research Papers", "count": 55, "fallbackURL": "https://dblp.org/db/conf/cav/cav2026.xml", "fallbackPrefix": "conf/cav"},
      } },
    "S&P": { name: "IEEE Symposium on Security and Privacy", field: "网络与信息安全",
      editions: {
        2025: {"sourceURL": "https://www.ieee-security.org/TC/SP2025/accepted-papers.html", "parser": "sp", "track": "Accepted Papers", "count": 255, "fallbackURL": "https://dblp.org/db/conf/sp/sp2025.xml", "fallbackPrefix": "conf/sp"},
        2026: {"sourceURL": "https://www.ieee-security.org/TC/SP2026/accepted-papers.html", "parser": "sp", "track": "Accepted Papers", "count": 254, "fallbackURL": "https://dblp.org/db/conf/sp/sp2026.xml", "fallbackPrefix": "conf/sp"},
      } },
    "FOCS": { name: "IEEE Annual Symposium on Foundations of Computer Science", field: "计算机科学理论",
      editions: {
        2025: {"sourceURL": "https://focs.computer.org/2025/accepted-papers/", "parser": "focs", "track": "Accepted Papers", "count": 137, "fallbackURL": "https://dblp.org/db/conf/focs/focs2025.xml", "fallbackPrefix": "conf/focs"},
        2026: {"sourceURL": "https://focs.computer.org/2026/accepted-papers/", "parser": "focs", "track": "Accepted Papers", "count": 174, "fallbackURL": "https://dblp.org/db/conf/focs/focs2026.xml", "fallbackPrefix": "conf/focs"},
      } },
    "ICSE": { name: "International Conference on Software Engineering", field: "软件工程/系统软件/程序设计语言",
      editions: {
        2025: {"sourceURL": "https://conf.researchr.org/track/icse-2025/icse-2025-research-track", "parser": "researchr", "track": "Research Track", "count": 245, "fallbackURL": "https://dblp.org/db/conf/icse/icse2025.xml", "fallbackPrefix": "conf/icse"},
        2026: {"sourceURL": "https://conf.researchr.org/track/icse-2026/icse-2026-research-track", "parser": "researchr", "track": "Research Track", "count": 321, "fallbackURL": "https://dblp.org/db/conf/icse/icse2026.xml", "fallbackPrefix": "conf/icse"},
      } },
    "ISCA": { name: "International Symposium on Computer Architecture", field: "计算机体系结构/并行与分布计算/存储系统",
      editions: {
        2025: {"sourceURL": "https://www.iscaconf.org/isca2025/program/", "parser": "architecture", "track": "Main research sessions", "count": 131, "fallbackURL": "https://dblp.org/db/conf/isca/isca2025.xml", "fallbackPrefix": "conf/isca"},
        2026: {"sourceURL": "https://www.iscaconf.org/isca2026/program/", "parser": "architecture", "track": "Main research sessions", "count": 161, "fallbackURL": "https://dblp.org/db/conf/isca/isca2026.xml", "fallbackPrefix": "conf/isca"},
      } },
    "MICRO": { name: "IEEE/ACM International Symposium on Microarchitecture", field: "计算机体系结构/并行与分布计算/存储系统",
      editions: {
        2025: {"sourceURL": "https://www.microarch.org/micro58/program/", "parser": "architecture", "track": "Main research sessions", "count": 123, "fallbackURL": "https://dblp.org/db/conf/micro/micro2025.xml", "fallbackPrefix": "conf/micro"},
        2026: {"sourceURL": "https://www.microarch.org/micro59/program/", "parser": "architecture", "track": "Main research sessions", "count": 213, "fallbackURL": "https://dblp.org/db/conf/micro/micro2026.xml", "fallbackPrefix": "conf/micro"},
      } },
    "ASPLOS": { name: "International Conference on Architectural Support for Programming Languages and Operating Systems", field: "计算机体系结构/并行与分布计算/存储系统",
      editions: {
        2026: {"sourceURL": "https://www.asplos-conference.org/asplos2026/program/", "parser": "architecture", "track": "Main research sessions", "count": 168, "fallbackURL": "https://dblp.org/db/conf/asplos/asplos2026.xml", "fallbackPrefix": "conf/asplos"},
        2025: {"sourceURL": "https://asplos-conference.org/asplos2025/program.html", "parser": "architecture", "track": "Main research sessions", "count": 184, "fallbackURL": "https://dblp.org/db/conf/asplos/asplos2025.xml", "fallbackPrefix": "conf/asplos"},
      } },
    "MobiCom": { name: "ACM International Conference on Mobile Computing and Networking", field: "计算机网络",
      editions: {
        2025: {"sourceURL": "https://www.sigmobile.org/mobicom/2025/accepted.html", "parser": "mobicom", "track": "Summer / Winter research papers", "count": 76, "fallbackURL": "https://dblp.org/db/conf/mobicom/mobicom2025.xml", "fallbackPrefix": "conf/mobicom"},
        2026: {"sourceURL": "https://www.sigmobile.org/mobicom/2026/accepted.html", "parser": "mobicom", "track": "Summer / Winter research papers", "count": 88, "fallbackURL": "https://dblp.org/db/conf/mobicom/mobicom2026.xml", "fallbackPrefix": "conf/mobicom"},
      } },
    "LICS": { name: "ACM/IEEE Symposium on Logic in Computer Science", field: "计算机科学理论",
      editions: {
        2025: {"sourceURL": "https://lics.siglog.org/lics25/accepted.php", "parser": "lics", "track": "Accepted Papers", "count": 66, "fallbackURL": "https://dblp.org/db/conf/lics/lics2025.xml", "fallbackPrefix": "conf/lics"},
        2026: {"sourceURL": "https://lics.siglog.org/lics26/accepted.php", "parser": "lics", "track": "Accepted Papers", "count": 82, "fallbackURL": "https://dblp.org/db/conf/lics/lics2026.xml", "fallbackPrefix": "conf/lics"},
      } },
    "INFOCOM": { name: "IEEE International Conference on Computer Communications", field: "计算机网络",
      editions: {
        2025: {"sourceURL": "https://infocom2025.ieee-infocom.org/program/accepted-paper-list-main-conference.html", "parser": "infocom", "track": "Main Conference Accepted Papers", "count": 272, "fallbackURL": "https://dblp.org/db/conf/infocom/infocom2025.xml", "fallbackPrefix": "conf/infocom"},
        2026: {"sourceURL": "https://infocom2026.ieee-infocom.org/main-technical-program", "parser": "infocom", "track": "Main Technical Program", "count": 327, "fallbackURL": "https://dblp.org/db/conf/infocom/infocom2026.xml", "fallbackPrefix": "conf/infocom"},
      } },
    "HPDC": { name: "The International ACM Symposium on High-Performance Parallel and Distributed Computing", field: "计算机体系结构/并行与分布计算/存储系统",
      editions: {
        2025: {"sourceURL": "https://hpdc.sci.utah.edu/2025/program.html", "parser": "hpdc", "track": "Main conference research sessions", "count": 25, "fallbackURL": "https://dblp.org/db/conf/hpdc/hpdc2025.xml", "fallbackPrefix": "conf/hpdc"},
        2026: {"sourceURL": "https://hpdc.sci.utah.edu/2026/program.html", "parser": "hpdc", "track": "Main conference research sessions", "count": 40, "fallbackURL": "https://dblp.org/db/conf/hpdc/hpdc2026.xml", "fallbackPrefix": "conf/hpdc"},
      } },
    "RTSS": { name: "IEEE Real-Time Systems Symposium", field: "交叉/综合/新兴",
      editions: {
        2025: {"sourceURL": "https://2025.rtss.org/program/index.html", "parser": "rtss", "track": "Main research sessions", "count": 43, "fallbackURL": "https://dblp.org/db/conf/rtss/rtss2025.xml", "fallbackPrefix": "conf/rtss"},
        2026: {"sourceURL": "https://2026.rtss.org/program/program/", "parser": "rtss", "track": "Main research sessions", "count": 44, "fallbackURL": "https://dblp.org/db/conf/rtss/rtss2026.xml", "fallbackPrefix": "conf/rtss"},
      } },
    "CHI": { name: "ACM Conference on Human Factors in Computing Systems", field: "人机交互与普适计算",
      editions: {
        2025: {"sourceURL": "https://files.sigchi.org/conference/cache/10127/224/program", "parser": "sigchi", "track": "Paper", "count": 1249, "fallbackURL": "https://dblp.org/db/conf/chi/chi2025.xml", "fallbackPrefix": "conf/chi"},
        2026: {"sourceURL": "https://files.sigchi.org/conference/cache/10142/86/program", "parser": "sigchi", "track": "Paper", "count": 1702, "fallbackURL": "https://dblp.org/db/conf/chi/chi2026.xml", "fallbackPrefix": "conf/chi"},
      } },
    "UIST": { name: "ACM Symposium on User Interface Software and Technology", field: "人机交互与普适计算",
      editions: {
        2025: {"sourceURL": "https://files.sigchi.org/conference/cache/10138/35/program", "parser": "sigchi", "track": "Paper", "count": 210, "fallbackURL": "https://dblp.org/db/conf/uist/uist2025.xml", "fallbackPrefix": "conf/uist"},
        2026: {"sourceURL": "https://files.sigchi.org/conference/cache/10151/41/program", "parser": "sigchi", "track": "Paper", "count": 227, "fallbackURL": "https://dblp.org/db/conf/uist/uist2026.xml", "fallbackPrefix": "conf/uist"},
      } },
    "DAC": { name: "Design Automation Conference", field: "计算机体系结构/并行与分布计算/存储系统",
      editions: {
        2025: {"sourceURL": "https://62dac.conference-program.com/", "parser": "linklings", "track": "Research Manuscripts", "count": 419, "fallbackURL": "https://dblp.org/db/conf/dac/dac2025.xml", "fallbackPrefix": "conf/dac"},
        2026: {"sourceURL": "https://63dac.conference-program.com/", "parser": "linklings", "track": "Research Manuscripts", "count": 543, "fallbackURL": "https://dblp.org/db/conf/dac/dac2026.xml", "fallbackPrefix": "conf/dac"},
      } },
    "SC": { name: "International Conference for High Performance Computing, Networking, Storage, and Analysis", field: "计算机体系结构/并行与分布计算/存储系统",
      editions: {
        2025: {"sourceURL": "https://sc25.conference-program.com/", "parser": "linklings", "track": "Technical Papers", "count": 136, "fallbackURL": "https://dblp.org/db/conf/sc/sc2025.xml", "fallbackPrefix": "conf/sc"},
        2026: {"sourceURL": "https://sc26.supercomputing.org/proceedings/papers/index.html", "parser": "scarchive", "track": "Technical Papers", "count": 149, "fallbackURL": "https://dblp.org/db/conf/sc/sc2026.xml", "fallbackPrefix": "conf/sc"},
      } },
    "SODA": { name: "ACM-SIAM Symposium on Discrete Algorithms", field: "计算机科学理论",
      editions: {
        2025: {"sourceURL": "https://www.siam.org/conferences-events/past-event-archive/soda25/program/accepted-papers/", "parser": "soda", "track": "Accepted Papers", "count": 192, "fallbackURL": "https://api.crossref.org/works?filter=isbn:9781611978322&rows=250&select=DOI,title,author,ISBN,type", "fallbackPrefix": "conf/soda"},
        2026: {"sourceURL": "https://www.siam.org/conferences-events/past-event-archive/soda26/program/accepted-papers/", "parser": "soda", "track": "Accepted Papers", "count": 243, "fallbackURL": "https://api.crossref.org/works?filter=isbn:9781611978971&rows=250&select=DOI,title,author,ISBN,type", "fallbackPrefix": "conf/soda"},
      } },
    "ACM SIGOPS ATC": { name: "ACM SIGOPS Annual Technical Conference", field: "计算机体系结构/并行与分布计算/存储系统",
      editions: {
        2026: {"sourceURL": "https://atc.sigops.org/2026/accepted.html", "parser": "atc", "track": "All Accepted Papers", "count": 135, "fallbackURL": "https://api.crossref.org/works?filter=prefix:10.1145,from-pub-date:2026-01-01,type:proceedings-article&query.container-title=Proceedings%20of%20the%202026%20ACM%20SIGOPS%20Annual%20Technical%20Conference&rows=250&select=DOI,title,author,container-title,type", "fallbackPrefix": "conf/usenix"},
      } },
    "OOPSLA": { name: "Conference on Object-Oriented Programming Systems, Languages,and Applications", field: "软件工程/系统软件/程序设计语言",
      editions: {
        2025: {"sourceURL": "https://2025.splashcon.org/track/OOPSLA", "parser": "researchr", "track": "OOPSLA", "count": 211, "fallbackURL": "https://dblp.org/db/journals/pacmpl/pacmpl9.xml", "fallbackPrefix": "journals/pacmpl", "fallbackIssues": ["OOPSLA1", "OOPSLA2"]},
        2026: {"sourceURL": "https://2026.splashcon.org/track/splash-2026/oopsla-2026", "parser": "researchr", "track": "OOPSLA", "count": 170, "fallbackURL": "https://dblp.org/db/journals/pacmpl/pacmpl10.xml", "fallbackPrefix": "journals/pacmpl", "fallbackIssues": ["OOPSLA1", "OOPSLA2"]},
      } },
    "CSCW": { name: "ACM Conference on Computer Supported Cooperative Work and Social Computing", field: "人机交互与普适计算",
      editions: {
        2025: {"sourceURL": "https://files.sigchi.org/conference/cache/10140/49/program", "parser": "sigchi", "track": "Paper", "count": 456, "fallbackURL": "https://dblp.org/db/journals/pacmhci/pacmhci9.xml", "fallbackPrefix": "journals/pacmhci", "fallbackIssues": ["2", "7", "CSCW1", "CSCW2"]},
        2026: {"sourceURL": "https://files.sigchi.org/conference/cache/10156/53/program", "parser": "sigchi", "track": "Paper", "count": 172, "fallbackURL": "https://dblp.org/db/journals/pacmhci/pacmhci10.xml", "fallbackPrefix": "journals/pacmhci", "fallbackIssues": ["2", "7", "CSCW1", "CSCW2"]},
      } },
    "UbiComp": { name: "ACM International Joint Conference on Pervasive and Ubiquitous Computing", field: "人机交互与普适计算",
      editions: {
        2025: {"sourceURL": "https://ubicomp.org/ubicomp-iswc-2025/program/", "parser": "ubicomp", "track": "IMWUT Paper presentations", "count": 179, "fallbackURL": "https://dblp.org/db/journals/imwut/imwut9.xml", "fallbackPrefix": "journals/imwut", "fallbackIssues": ["1", "2", "3"]},
        2026: {"sourceURL": "https://www.ubicomp.org/ubicomp-iswc-2026/accepted-papers/", "parser": "ubicomp", "track": "IMWUT Paper presentations", "count": 233, "fallbackURL": "https://dblp.org/db/journals/imwut/imwut10.xml", "fallbackPrefix": "journals/imwut", "fallbackIssues": ["1", "2", "3"]},
      } },
    "SIGGRAPH": { name: "ACM Special Interest Group on Computer Graphics", field: "计算机图形学与多媒体",
      editions: {
        2026: {"sourceURL": "https://s2026.conference-schedule.org/?filter1=sstype132", "parser": "linklings", "track": "SIGGRAPH Technical Papers", "count": 309, "fallbackURL": "https://dblp.org/db/conf/siggraph/siggraph2026.xml", "fallbackPrefix": "conf/siggraph"},
      } },
    "VR": { name: "IEEE Conference on Virtual Reality and 3D User Interfaces", field: "计算机图形学与多媒体",
      editions: {
        2025: {"sourceURL": "https://ieeevr.org/2025/program/papers/", "parser": "ieeevr", "track": "IEEE VR Paper Sessions", "count": 211, "fallbackURL": "https://dblp.org/db/conf/vr/vr2025.xml", "fallbackPrefix": "conf/vr"},
        2026: {"sourceURL": "https://ieeevr.org/2026/program/papers/", "parser": "ieeevr", "track": "IEEE VR Paper Sessions", "count": 228, "fallbackURL": "https://dblp.org/db/conf/vr/vr2026.xml", "fallbackPrefix": "conf/vr"},
      } },
  };
  // Security cycle links are discovered on its official homepage.
  const SYSTEMS_SOURCES = {
    "FAST": { 2025: { sourceURL: "https://www.usenix.org/conference/fast25/technical-sessions", usenix: true } },
    "NSDI": { 2025: { sourceURL: "https://www.usenix.org/conference/nsdi25/technical-sessions", usenix: true } },
    "OSDI": { 2025: { sourceURL: "https://www.usenix.org/conference/osdi25/technical-sessions", usenix: true } },
    "USENIX Security": { 2025: { sourceURL: "https://www.usenix.org/conference/usenixsecurity25/technical-sessions", usenix: true } },
    "CCS": { 2025: { sourceURL: "https://www.sigsac.org/ccs/CCS2025/accepted-papers/", dataURL: "https://www.sigsac.org/ccs/CCS2025/assets/accepted-papers.json", cycles: ["firstCycle", "secondCycle"] } },
    "NDSS": { 2025: { sourceURL: "https://www.ndss-symposium.org/ndss2025/accepted-papers/", cycles: ["summer-cycle-2025", "fall-cycle-2025"] } },
    "SIGCOMM": { 2025: { sourceURL: "https://conferences.sigcomm.org/sigcomm/2025/accepted-papers/" } },
    "FSE": { 2025: { sourceURL: "https://conf.researchr.org/track/fse-2025/fse-2025-research-papers" } },
    PLDI: {
      2025: { sourceURL: "https://pldi25.sigplan.org/track/pldi-2025-papers", researchTrack: "PLDI Research Papers" },
      2026: { sourceURL: "https://pldi26.sigplan.org/track/pldi-2026-papers", researchTrack: "PLDI Research Papers" },
    },
    POPL: {
      2025: { sourceURL: "https://popl25.sigplan.org/track/POPL-2025-popl-research-papers", researchTrack: "POPL",
        excludedEvents: ["SIGPLAN Awards, PC Chair's Report, and Business Meeting", "Welome from the general chair"] },
      2026: { sourceURL: "https://popl26.sigplan.org/track/POPL-2026-popl-research-papers", researchTrack: "POPL" },
    },
    ISSTA: {
      2025: { sourceURL: "https://conf.researchr.org/track/issta-2025/issta-2025-papers", researchTrack: "Research Papers" },
      2026: { sourceURL: "https://conf.researchr.org/track/issta-2026/issta-2026-research-papers", researchTrack: "Research papers" },
    },
    STOC: {
      2025: { sourceURL: "https://acm-stoc.org/stoc2025/toc.html", proceedingsDOI: "10.1145/3717823" },
      2026: { sourceURL: "https://acm-stoc.org/stoc2026/toc.html", proceedingsDOI: "10.1145/3798129" },
    },
    "IEEE VIS": {
      2025: { sourceURL: "https://ieeexplore.ieeevis.org/year/2025/program/papers.json" },
      2026: { sourceURL: "https://ieeevis.org/year/2026/program/content/" },
    },
  };
  for (const [name, entry] of Object.entries(CONFERENCE_EDITIONS)) SYSTEMS_SOURCES[name] = entry.editions;
  for (const year of [2025, 2026]) {
    for (const conference of ["PLDI", "POPL", "ISSTA"]) {
      const journal = conference === "ISSTA" ? "pacmse" : "pacmpl";
      const volume = year - (conference === "ISSTA" ? 2023 : 2016);
      SYSTEMS_SOURCES[conference][year].fallbackURL = `https://dblp.org/db/journals/${journal}/${journal}${volume}.xml`;
    }
    SYSTEMS_SOURCES.STOC[year].fallbackURL = `https://dblp.org/db/conf/stoc/stoc${year}.xml`;
    const vis = SYSTEMS_SOURCES["IEEE VIS"][year];
    const mirror = new URL(vis.sourceURL);
    mirror.hostname = "vispubdata.ieeevis.org";
    vis.fallbackURL = mirror.href;
  }
  for (const [conference, year, parts] of [["CAV", 2025, 4], ["CAV", 2026, 3], ["FM", 2026, 2]]) {
    const config = SYSTEMS_SOURCES[conference][year];
    config.fallbackParts = Array.from({ length: parts }, (_, i) => config.fallbackURL.replace(/\.xml$/, `-${i + 1}.xml`));
    config.fallbackURL = config.fallbackParts[0];
  }
  SYSTEMS_SOURCES.DAC[2025].warning = "技术日程列出 419 篇 Research Manuscripts，官方录用公告列出 420 个 ID。";
  SYSTEMS_SOURCES.RTSS[2025].warning = "官方研究场次列出 43 篇论文，初始有条件录用公告为 44 篇。";
  for (const year of [2025, 2026]) {
    const config = SYSTEMS_SOURCES.UbiComp[year];
    config.fallbackParts = [config.fallbackURL, `https://dblp.org/db/journals/imwut/imwut${year - 2017}.xml`];
  }
  // 2026 official lists checked on 2026-09-29. Keep the 2025 cache identities intact.
  DATABASE_SOURCES.SIGMOD[2026] = { sourceURL: "https://2026.sigmod.org/sigmod_papers.shtml",
    rounds: ["round4", "round3", "round2", "round1"] };
  DATABASE_SOURCES.KDD[2026] = { sourceURL: "https://kdd2026.kdd.org/papers/", cycles: ["cycle1", "cycle2"] };
  DATABASE_SOURCES.SIGIR[2026] = { sourceURL: "https://sigir2026.org/en-AU/pages/program/accepted-papers",
    tracks: ["full-papers", "short-papers"],
    warning: "官方初始录用名单：仅 Full / Short Papers；官网说明此名单不再更新标题和作者，不等同于最终出版元数据。" };
  DATABASE_SOURCES.VLDB[2026] = { sourceURL: "https://www.vldb.org/pvldb/volumes/19/", volume: 19,
    issues: [1,2,3,4,5,6,7,8,9,10,11], mappingURL: "https://www.vldb.org/pvldb/vol19/FrontMatterVol19No11.pdf" };
  for (const [conference, slug] of [["FAST", "fast"], ["NSDI", "nsdi"], ["OSDI", "osdi"], ["USENIX Security", "usenixsecurity"]]) {
    SYSTEMS_SOURCES[conference][2026] = { sourceURL: `https://www.usenix.org/conference/${slug}26/technical-sessions`, usenix: true };
  }
  SYSTEMS_SOURCES.CCS[2026] = { sourceURL: "https://www.sigsac.org/ccs/CCS2026/program/accepted-papers.html",
    cycles: ["firstCycle", "secondCycle"] };
  SYSTEMS_SOURCES.NDSS[2026] = { sourceURL: "https://www.ndss-symposium.org/ndss2026/accepted-papers/",
    cycles: ["summer-cycle-2026", "fall-cycle-2026"] };
  SYSTEMS_SOURCES.SIGCOMM[2026] = { sourceURL: "https://conferences.sigcomm.org/sigcomm/2026/program/papers/",
    warning: "采用官方最终日程的 Research / Experience Sessions；排除 Sponsored / Special Sessions。录用页标注 110 篇，但逐条名单及最终日程主会论文均为 109 篇。" };
  SYSTEMS_SOURCES.FSE[2026] = { sourceURL: "https://conf.researchr.org/track/fse-2026/fse-2026-research-papers" };
  CONFERENCE_CATEGORIES["FAST"] = { field: "计算机体系结构/并行与分布计算/存储系统", type: "会议", rank: "A" };
  CONFERENCE_CATEGORIES["NSDI"] = { field: "计算机网络", type: "会议", rank: "A" };
  CONFERENCE_CATEGORIES["OSDI"] = { field: "软件工程/系统软件/程序设计语言", type: "会议", rank: "A" };
  CONFERENCE_CATEGORIES["USENIX Security"] = { field: "网络与信息安全", type: "会议", rank: "A" };
  CONFERENCE_CATEGORIES["CCS"] = { field: "网络与信息安全", type: "会议", rank: "A" };
  CONFERENCE_CATEGORIES["NDSS"] = { field: "网络与信息安全", type: "会议", rank: "A" };
  CONFERENCE_CATEGORIES["SIGCOMM"] = { field: "计算机网络", type: "会议", rank: "A" };
  CONFERENCE_CATEGORIES["FSE"] = { field: "软件工程/系统软件/程序设计语言", type: "会议", rank: "A" };
  for (const conference of ["PLDI", "POPL", "ISSTA"]) {
    CONFERENCE_CATEGORIES[conference] = { field: "软件工程/系统软件/程序设计语言", type: "会议", rank: "A" };
  }
  CONFERENCE_CATEGORIES.STOC = { field: "计算机科学理论", type: "会议", rank: "A" };
  CONFERENCE_CATEGORIES["IEEE VIS"] = { field: "计算机图形学与多媒体", type: "会议", rank: "A" };
  for (const [name, entry] of Object.entries(CONFERENCE_EDITIONS)) {
    CONFERENCE_CATEGORIES[name] = { field: entry.field, type: "会议", rank: "A" };
  }
  CONFERENCE_CATEGORIES["WWW"] = { field: "交叉/综合/新兴", type: "会议", rank: "A" };
  CONFERENCE_CATEGORIES["IJCAI"] = { field: "人工智能", type: "会议", rank: "B" };
  CONFERENCE_CATEGORIES["ACM MM"] = { field: "计算机图形学与多媒体", type: "会议", rank: "A" };
  CONFERENCE_CATEGORIES.IROS = { field: "人工智能", type: "会议", rank: "C" };
  CONFERENCE_CATEGORIES.ICRA = { field: "人工智能", type: "会议", rank: "B" };
  for (const name of Object.keys(JOURNAL_SOURCES)) CONFERENCE_CATEGORIES[name] = {
    field: name === "TKDE" ? "数据库/数据挖掘/内容检索" : "人工智能", type: "期刊", rank: "A"
  };
  function filterConferences({ field = "", type = "", rank = "" } = {}) {
    return VENUES.filter(name => {
      const venue = CONFERENCE_CATEGORIES[name];
      return (!field || venue.field === field) && (!type || venue.type === type) && (!rank || venue.rank === rank);
    });
  }
  const OPENREVIEW_CONFERENCES = ["ICML", "NeurIPS", "ICLR", "WWW"];
  const CONFERENCE_NAMES = {
    "FAST": "USENIX Conference on File and Storage Technologies (FAST)",
    "NSDI": "USENIX Symposium on Networked Systems Design and Implementation (NSDI)",
    "OSDI": "USENIX Symposium on Operating Systems Design and Implementation (OSDI)",
    "USENIX Security": "USENIX Security Symposium",
    "CCS": "ACM Conference on Computer and Communications Security",
    "NDSS": "Network and Distributed System Security Symposium (NDSS)",
    "SIGCOMM": "ACM SIGCOMM Conference",
    "FSE": "ACM International Conference on the Foundations of Software Engineering (FSE)",

    PLDI: "ACM SIGPLAN Conference on Programming Language Design and Implementation",
    POPL: "ACM SIGPLAN Symposium on Principles of Programming Languages",
    ISSTA: "ACM SIGSOFT International Symposium on Software Testing and Analysis",
    STOC: "ACM Symposium on Theory of Computing",
    "IEEE VIS": "IEEE Visualization Conference",
    SIGMOD: "ACM SIGMOD Conference",
    KDD: "ACM SIGKDD Conference on Knowledge Discovery and Data Mining",
    SIGIR: "International ACM SIGIR Conference on Research and Development in Information Retrieval",
    VLDB: "International Conference on Very Large Data Bases",
    ICDE: "IEEE International Conference on Data Engineering",
    ICML: "International Conference on Machine Learning",
    NeurIPS: "Advances in Neural Information Processing Systems",
    ICLR: "International Conference on Learning Representations",
    WWW: "The Web Conference",
    IROS: "IEEE/RSJ International Conference on Intelligent Robots and Systems",
    ICRA: "IEEE International Conference on Robotics and Automation",
    IJCAI: "International Joint Conference on Artificial Intelligence",
    "ACM MM": "ACM International Conference on Multimedia",
    AAAI: "AAAI Conference on Artificial Intelligence",
    ACL: "Annual Meeting of the Association for Computational Linguistics",
    CVPR: "IEEE/CVF Conference on Computer Vision and Pattern Recognition",
    ICCV: "IEEE/CVF International Conference on Computer Vision",
    CRYPTO: "International Cryptology Conference",
    EUROCRYPT: "International Conference on the Theory and Applications of Cryptographic Techniques",
    ASIACRYPT: "International Conference on the Theory and Application of Cryptology and Information Security",
    ECCV: "European Conference on Computer Vision",
    EMNLP: "Conference on Empirical Methods in Natural Language Processing"
  };
  for (const [name, entry] of Object.entries(CONFERENCE_EDITIONS)) CONFERENCE_NAMES[name] = entry.name;
  function sourceName(conference) {
    if (JOURNAL_SOURCES[conference]) return conference === "JMLR" ? "JMLR 官方论文库" : "Crossref（IEEE 登记书目）";
    if (conference === "STOC") return "STOC Official Proceedings";
    if (conference === "IEEE VIS") return "IEEE VIS Official Program";
    if (SYSTEMS_SOURCES[conference]) return `${conference} Official Research Papers`;
    if (DATABASE_SOURCES[conference]) return conference === "VLDB" ? "PVLDB Official Research Papers"
      : conference === "KDD" ? "KDD Research Track (OpenReview / Official List)" : `${conference} Official Research Papers`;
    if (ROBOTICS_SOURCES[conference]) return "PaperPlaza Official Technical Program";
    if (conference === "IJCAI") return "IJCAI Proceedings (Main Track)";
    if (conference === "ACM MM") return "ACM MM Official Regular Papers";
    if (conference === "ICDE") return "ICDE Official Research Papers";
    if (OPENREVIEW_CONFERENCES.includes(conference)) return "OpenReview";
    if (["CRYPTO", "EUROCRYPT", "ASIACRYPT"].includes(conference)) return "IACR CryptoDB";
    if (conference === "ECCV") return "ECVA Open Access";
    if (conference === "AAAI") return "AAAI Proceedings";
    if (["ACL", "EMNLP"].includes(conference)) return "ACL Anthology";
    if (["CVPR", "ICCV"].includes(conference)) return "CVF Open Access";
    throw new Error("请选择受支持的会议或期刊。");
  }

  function sourceSupport(conference) {
    if (!VENUES.includes(conference)) throw new Error("请选择受支持的会议或期刊。");
    if (ROBOTICS_SOURCES[conference]) {
      const years = Object.keys(ROBOTICS_SOURCES[conference]).map(Number);
      return { years, label: years.join("、"), conditional: false,
        scope: "官方技术日程 Regular / Interactive / Award Session 论文；可能含期刊展示；不含 LBR、Workshop、邀请报告；非纯录用名单" };
    }
    if (conference === "IJCAI" || conference === "ACM MM") {
      const years = conference === "IJCAI" ? [2025, 2026] : [2025];
      return { years, label: years.join("、"), conditional: false,
        scope: conference === "IJCAI" ? "官方论文集 Main Track；不含专题轨道、Survey、Journal、Demo 等"
          : "官方 Regular Papers 录用名单；缺摘要、DOI 和 PDF；2026 名单尚未适配" };
    }
    const journal = JOURNAL_SOURCES[conference];
    if (journal) return { years: journal.years, label: journal.years.join("、"),
      scope: `${journal.yearBasis}；${journal.warning}`, conditional: false };
    const configs = DATABASE_SOURCES[conference] || SYSTEMS_SOURCES[conference];
    const scopes = {
      SIGMOD: "四轮 Research Papers", KDD: "两周期 Research Track；不含 ADS、Datasets / Benchmarks 等轨道",
      SIGIR: "Full / Short Papers；2026 为官方初始录用名单",
      VLDB: "2025：PVLDB 18；2026：PVLDB 19；均仅第 1–11 期研究论文",
      FAST: "主会研究论文", NSDI: "主会研究论文", OSDI: "主会研究论文",
      "USENIX Security": "主会研究论文；周期名单会单独标注", CCS: "两周期研究论文",
      NDSS: "Summer / Fall 两周期主会论文", SIGCOMM: "Full papers（Research / Experience）；2026 采用最终日程",
      FSE: "Research Papers；不含 Industry、Journal First 等轨道", ICDE: "Research Papers",
      PLDI: "官方 PLDI Research Papers 录用名单", POPL: "官方 POPL Research Papers 录用名单；排除会务活动",
      ISSTA: "官方 Research Papers 录用名单（含该轨 Experience Papers）",
      STOC: "会议官网正式论文集；保留摘要与 ACM DOI",
      "IEEE VIS": "官方日程 VIS Full Papers；排除受邀 TVCG、短文和附属活动"
    };
    if (configs || conference === "ICDE") {
      const years = configs ? Object.keys(configs).map(Number).sort((a, b) => a - b) : [2025, 2026];
      return { years, label: years.join("、"), scope: (scopes[conference] || Object.values(configs)[0].track) + (SYSTEMS_SOURCES[conference]?.[years[0]]?.fallbackURL
        ? ({ "IEEE VIS": "；主站失败时读取官方镜像", SODA: "；官网失败时回退 Crossref 出版书目", "ACM SIGOPS ATC": "；官网失败时回退 Crossref 出版书目" }[conference]
          || "；官网失败时回退 DBLP 出版书目") : ""), conditional: false };
    }
    const firstYear = { AAAI: 2010, EMNLP: 2007, CVPR: 2013, ICCV: 2013, ECCV: 2018 }[conference] || 2000;
    const parity = conference === "ICCV" ? 1 : conference === "ECCV" ? 0 : null;
    const scope = OPENREVIEW_CONFERENCES.includes(conference) ? "OpenReview 已录用 Conference 记录；须已公开"
      : conference === "AAAI" ? "Technical Tracks"
      : conference === "ACL" ? "2020 起主会 long；更早为 Pyy 第 1 卷；不含 Findings"
      : conference === "EMNLP" ? "2020 起主会 main；更早为 Dyy 第 1 卷；不含 Findings"
      : ["CRYPTO", "EUROCRYPT", "ASIACRYPT"].includes(conference) ? "IACR CryptoDB 年度目录；不含邀请报告"
      : "主会论文；不含 Workshop";
    const label = OPENREVIEW_CONFERENCES.includes(conference) ? "按年份查询（须已公开）"
      : `${firstYear} 起${parity === null ? "" : parity ? "（奇数年）" : "（偶数年）"}`;
    return { firstYear, parity, label,
      scope, conditional: true };
  }

  function sourceYearError(conference, year) {
    const support = sourceSupport(conference);
    if (support.years ? !support.years.includes(year) : year < support.firstYear
        || (support.parity !== null && year % 2 !== support.parity)) {
      return `${conference} ${year} 尚未适配；支持年份：${support.label}。`;
    }
    return "";
  }

  function venueID(conference, year) {
    if (!VENUES.includes(conference)) throw new Error("请选择受支持的会议或期刊。");
    validateYear(year);
    if (JOURNAL_SOURCES[conference]) return `${conference}/${year}/Journal`;
    if (conference === "WWW") return `ACM.org/TheWebConf/${year}/Conference`;
    return OPENREVIEW_CONFERENCES.includes(conference)
      ? `${conference}.cc/${year}/Conference` : `${conference}/${year}/Conference`;
  }
  const value = (content, key) => {
    const field = content[key];
    return (field && typeof field === "object" && "value" in field ? field.value : field) ?? "";
  };
  const words = text => (String(text).normalize("NFKD").toLowerCase()
    .replace(/ß/g, "ss").replace(/\p{M}/gu, "").match(/[a-z0-9]+/g) || []);

  // Keep the existing Python topic search's prefix/inflection semantics.
  function tokenMatches(query, actual) {
    if (actual.startsWith(query)) return true;
    if (actual.length >= 5 && query.startsWith(actual)) return true;
    const length = Math.min(5, query.length, actual.length);
    return length >= 5 && query.slice(0, length) === actual.slice(0, length);
  }

  function phraseMatches(text, term) {
    const tokens = words(text), wanted = words(term);
    return wanted.length > 0 && tokens.some((_, index) =>
      index + wanted.length <= tokens.length &&
      wanted.every((word, offset) => tokenMatches(word, tokens[index + offset])));
  }

  function splitTerms(text) {
    return [...new Set(text.split(/[;；]/).map(s => s.trim()).filter(Boolean))];
  }

  function validateQuery(query) {
    if (!query.terms.length || query.terms.some(term => !words(term).length)) {
      throw new Error("请输入至少一个英文关键词；多个关键词用分号分隔。");
    }
    if (!query.fields.length || query.fields.some(field => !FIELDS.includes(field))) {
      throw new Error("请至少勾选一个查找位置。");
    }
    if (!["AND", "OR"].includes(query.operator)) {
      throw new Error("请选择“全部满足（AND）”或“任意满足（OR）”。");
    }
  }

  function snippet(text, term) {
    text = String(text).replace(/\s+/g, " ").trim();
    if (text.length <= 260) return text;
    const parts = [...text.matchAll(/\S+/g)];
    const startWord = parts.findIndex((part, i) =>
      phraseMatches(parts.slice(i, i + words(term).length + 2).map(p => p[0]).join(" "), term));
    const start = Math.max(0, (parts[Math.max(0, startWord)]?.index || 0) - 85);
    return (start ? "…" : "") + text.slice(start, start + 260) + (start + 260 < text.length ? "…" : "");
  }

  function matchPaper(paper, query) {
    const evidence = [];
    const matchedTerms = new Set();
    for (const field of query.fields) {
      for (const term of query.terms) {
        if (phraseMatches(paper[field] || "", term)) {
          matchedTerms.add(term);
          evidence.push({ field, term, text: snippet(paper[field], term) });
        }
      }
    }
    if (!evidence.length) return null;
    if (query.operator === "AND" && !query.terms.every(term => matchedTerms.has(term))) return null;
    return { ...paper, evidence };
  }

  function normalizeNote(note, year, conference = "ICML") {
    const content = note.content || {};
    const venue = venueID(conference, year);
    if (value(content, "venueid") !== venue) throw new Error(`OpenReview 返回了其他会议或未录用记录：${note.id}`);
    if (!note.id || !String(value(content, "title")).trim()) throw new Error("OpenReview 记录缺少 ID 或标题。");
    const authors = value(content, "authors");
    if (!Array.isArray(authors) || authors.some(author => typeof author !== "string")) {
      throw new Error(`OpenReview 作者格式异常：${note.id}`);
    }
    const keywords = value(content, "keywords");
    const pdf = value(content, "pdf");
    const pdfURL = pdf ? new URL(pdf, "https://openreview.net") : null;
    if (pdfURL && !["http:", "https:"].includes(pdfURL.protocol)) throw new Error(`不支持的 PDF 地址：${note.id}`);
    return {
      id: note.id, year, venueID: venue, number: note.number ?? null,
      title: String(value(content, "title")), authors,
      abstract: String(value(content, "abstract")),
      keywords: Array.isArray(keywords) ? keywords.join("; ") : String(keywords),
      tldr: String(value(content, "TLDR") || value(content, "TL;DR") || value(content, "tldr")),
      doi: String(value(content, "doi")),
      url: `https://openreview.net/forum?id=${encodeURIComponent(note.id)}`,
      pdfURL: pdfURL?.href || "",
      bibtex: String(value(content, "_bibtex"))
    };
  }

  function validateYear(year) {
    if (!Number.isInteger(year) || year < 2000 || year > 2100) throw new Error("请输入有效年份（2000–2100）。");
  }

  // Local files are an input boundary: reject incomplete or mismatched lists.
  function validateMetadata(metadata, year, conference = "ICML") {
    const venue = venueID(conference, year);
    if (metadata?.schemaVersion !== 1) throw new Error("不支持的本地元数据格式版本。");
    if (metadata.year !== year || metadata.venueID !== venue) throw new Error("本地元数据的会议、期刊或年份不一致。");
    if (typeof metadata.fetchedAt !== "string" || !Number.isFinite(Date.parse(metadata.fetchedAt))) {
      throw new Error("本地元数据缺少有效的获取时间。");
    }
    if (!Array.isArray(metadata.papers) || !Number.isInteger(metadata.paperCount)
      || metadata.paperCount < 1 || metadata.papers.length !== metadata.paperCount) {
      throw new Error("本地元数据的论文数量不完整。");
    }
    const ids = new Set();
    const strings = ["id", "title", "abstract", "keywords", "tldr", "doi", "url", "pdfURL", "bibtex"];
    for (const paper of metadata.papers) {
      if (!paper || strings.some(field => typeof paper[field] !== "string")
        || !paper.id.trim() || !paper.title.trim() || paper.year !== year || paper.venueID !== venue
        || !Array.isArray(paper.authors) || paper.authors.some(author => typeof author !== "string")) {
        throw new Error("本地元数据包含格式异常或会议、年份不一致的论文。");
      }
      if (ids.has(paper.id)) throw new Error("本地元数据包含重复的论文 ID。");
      ids.add(paper.id);
      if (JOURNAL_SOURCES[conference]) {
        const config = JOURNAL_SOURCES[conference], jmlr = conference === "JMLR", volume = config.volumes?.[year];
        const sourceURL = jmlr ? `https://jmlr.org/papers/v${volume}/` : `https://api.crossref.org/journals/${config.issn}/works`;
        const fields = ["publicationTitle", "journalAbbreviation", "issn", "volume", "issue", "pages", "date", "onlineDate", "printDate", "yearBasis"];
        if (!config.years.includes(year) || paper.source !== config.source || paper.itemType !== "journalArticle"
          || fields.some(key => typeof paper[key] !== "string") || paper.sourceURL !== sourceURL
          || paper.publicationTitle !== config.title || paper.journalAbbreviation !== conference
          || paper.issn !== config.issn || paper.yearBasis !== config.yearBasis
          || !new RegExp(`^${year}(?:-\\d{2}){0,2}$`).test(paper.date)
          || (jmlr ? paper.volume !== String(volume) || !new RegExp(`^v${volume}/[a-zA-Z0-9_-]+$`).test(paper.id)
              || paper.url !== `https://jmlr.org/papers/${paper.id}.html`
              || (paper.pdfURL && !new RegExp(`^https://jmlr\\.org/papers/volume${volume}/[a-zA-Z0-9_/-]+\\.pdf$`).test(paper.pdfURL))
            : !/^10\.\d{4,9}\/\S+$/.test(paper.doi) || paper.id !== paper.doi
              || paper.url !== `https://doi.org/${paper.doi}` || paper.pdfURL !== "")) {
          throw new Error(`${conference} 期刊缓存的来源、书目或年份归属异常。`);
        }
        continue;
      }
      if (ROBOTICS_SOURCES[conference]) {
        const config = ROBOTICS_SOURCES[conference][year];
        const base = config && `https://ras.papercept.net/conferences/conferences/${config.code}/program/`;
        if (!config || paper.source !== conference.toLowerCase() || !new RegExp(`^${year}:[1-9]\\d*$`).test(paper.id)
          || paper.sourceURL !== base || !config.days.includes(paper.programDay)
          || !/^[a-z0-9]+_\d+$/.test(paper.programAnchor || "")
          || paper.url !== `${base}${config.code}_ContentListWeb_${paper.programDay}.html#${paper.programAnchor}`
          || !["Regular Session", "Interactive Session", "Award Session"].includes(paper.track)
          || !paper.authors.length || paper.authors.some(author => !author.trim())
          || !Array.isArray(paper.sessions) || !paper.sessions.length || paper.sessions.some(session => typeof session !== "string" || !session.trim())
          || paper.doi !== "" || paper.pdfURL !== "") {
          throw new Error(`${conference} 缓存的来源、年份、日程或论文链接异常。`);
        }
        continue;
      }
      if (conference === "IJCAI" || conference === "ACM MM") {
        const ijcai = conference === "IJCAI", id = paper.id.match(new RegExp(`^${year}:([1-9]\\d*)$`))?.[1];
        const sourceURL = ijcai ? `https://ijcai.org/proceedings/${year}/` : `https://acmmm${year}.org/accepted-regular-papers/`;
        if (sourceYearError(conference, year) || !id || !paper.authors.length
          || paper.authors.some(author => !author.trim()) || paper.source !== (ijcai ? "ijcai" : "acmmm")
          || paper.sourceURL !== sourceURL || paper.track !== (ijcai ? "Main Track" : "Regular Papers")
          || paper.url !== (ijcai ? `${sourceURL}${id}` : sourceURL)
          || (ijcai ? paper.doi !== `10.24963/ijcai.${year}/${id}`
            || paper.pdfURL !== `${sourceURL}${id.padStart(4, "0")}.pdf`
            : paper.doi !== "" || paper.pdfURL !== "")) {
          throw new Error(`${conference} 缓存的来源、年份、轨道或论文链接异常。`);
        }
        continue;
      }
      if (SYSTEMS_SOURCES[conference]) {
        const config = SYSTEMS_SOURCES[conference][year], provenance = paper.sourceMetadata;
        if (config?.fallbackURL && paper.sourceURL === config.fallbackURL) {
          const expectedMode = conference === "IEEE VIS" ? "final-program" : ["SODA", "ACM SIGOPS ATC"].includes(conference) ? "crossref-fallback" : "dblp-fallback";
          const sourceURLs = config.fallbackParts || [config.fallbackURL];
          if (paper.source !== conference.toLowerCase().replace(/ /g, "-") || !paper.authors.length
              || !paper.id.startsWith(`${year}:`) || provenance?.mode !== expectedMode
              || !Array.isArray(provenance.urls) || provenance.urls.length !== sourceURLs.length
              || provenance.urls.some((url, index) => url !== sourceURLs[index])
              || typeof provenance.officialError !== "string" || !provenance.officialError || !paper.retrievalWarning) {
            throw new Error(`${conference} 缓存回退来源或年份归属异常。`);
          }
          continue;
        }
        if (!config || paper.source !== conference.toLowerCase().replace(/ /g, "-") || !paper.authors.length
          || paper.sourceURL !== config.sourceURL || !paper.id.startsWith(`${year}:`)
          || !provenance || !["final-program", "accepted-cycles", "accepted-papers", ...(config.proceedingsDOI ? ["proceedings"] : [])].includes(provenance.mode)
          || !Array.isArray(provenance.urls) || !provenance.urls.length
          || provenance.urls.some(url => {
            if (url === config.sourceURL || url === config.dataURL) return false;
            const base = config.sourceURL.replace(/technical-sessions$/, "");
            return conference !== "USENIX Security" || !url.startsWith(base)
              || !/^(cycle\d+|summer|fall|winter)-accepted-papers$/.test(url.slice(base.length));
          })) throw new Error(`${conference} 缓存来源或年份归属异常。`);
        continue;
      }
      if (DATABASE_SOURCES[conference]) {
        const config = DATABASE_SOURCES[conference][year];
        const safeURL = value => typeof value === "string" && (!value || (URL.canParse(value)
          && ["https:", "http:"].includes(new URL(value).protocol) && !new URL(value).username && !new URL(value).password));
        if (!config || paper.source !== conference.toLowerCase() || !paper.authors.length
            || paper.sourceURL !== config.sourceURL || JSON.stringify(paper.sourceMetadata) !== JSON.stringify(config)
            || ![paper.url, paper.pdfURL, paper.detailURL || ""].every(safeURL)
            || !paper.id.startsWith(`${year}:`)) throw new Error(`${conference} 缓存来源或年份归属异常。`);
        if (conference === "KDD" && (!paper.cycles?.length || paper.cycles.some(c => !config.cycles.includes(c)))) {
          throw new Error("KDD 缓存混入了其他周期或赛道。");
        }
        if (conference === "VLDB" && (paper.volume !== config.volume || !config.issues.includes(paper.issue))) {
          throw new Error("VLDB 缓存包含其他会议年度的 PVLDB 论文。");
        }
        continue;
      }
      const source = OPENREVIEW_CONFERENCES.includes(conference) ? "openreview"
        : conference === "ICDE" ? "icde" : conference === "AAAI" ? "aaai" : ["ACL", "EMNLP"].includes(conference) ? "acl" : conference === "ECCV" ? "ecva" : ["CRYPTO", "EUROCRYPT", "ASIACRYPT"].includes(conference) ? "iacr" : "cvf";
      if (source === "icde") {
        const official = `https://ieee-icde.org/${year}/research-papers/`;
        const validURL = value => typeof value === "string" && (!value || (URL.canParse(value)
          && ["https:", "http:"].includes(new URL(value).protocol) && !new URL(value).username && !new URL(value).password));
        if (!new RegExp(`^${year}:\\d+$`).test(paper.id) || !paper.authors.length
          || ![official, ...(year === 2026 ? ["https://icde2026.github.io/accepted-papers.html"] : [])].includes(paper.sourceURL)
          || !validURL(paper.detailURL) || !validURL(paper.ieeeURL)
          || (paper.ieeeURL && new URL(paper.ieeeURL).hostname !== "ieeexplore.ieee.org")) {
          throw new Error("ICDE 本地元数据的来源、年份或论文链接异常。");
        }
      }
      const sourceURL = source === "icde" ? paper.ieeeURL || paper.detailURL || paper.sourceURL : source === "openreview" ? `https://openreview.net/forum?id=${encodeURIComponent(paper.id)}`
        : source === "aaai" ? `https://ojs.aaai.org/index.php/AAAI/article/view/${paper.id}`
        : source === "iacr" ? `https://www.iacr.org/cryptodb/data/paper.php?pubkey=${paper.id}`
        : source === "acl" ? `https://aclanthology.org/${paper.id}/` : source === "ecva" ? `https://www.ecva.net${paper.id}` : `https://openaccess.thecvf.com${paper.id}`;
      if ((source !== "openreview" && paper.source !== source)
        || (paper.source !== undefined && paper.source !== source) || paper.url !== sourceURL
        || (["aaai", "iacr"].includes(source) && !/^\d+$/.test(paper.id))
        || (source === "acl" && !(year < 2020 ? new RegExp(`^${conference === "ACL" ? "P" : "D"}${String(year).slice(-2)}-1\\d{3}$`).test(paper.id) : paper.id.startsWith(`${year}.${conference.toLowerCase()}-`)))
        || (source === "cvf" && !new RegExp(`^/(?:content/${conference}${year}|content_${conference.toLowerCase()}_${year}|content_${conference}_${year})/html/[^/]+_paper\\.html$`).test(paper.id))
        || (source === "ecva" && !new RegExp(`^/papers/eccv_${year}/papers_ECCV/html/[^/]+_paper\\.php$`).test(paper.id))
        || (paper.pdfURL && (!URL.canParse(paper.pdfURL) || !["http:", "https:"].includes(new URL(paper.pdfURL).protocol)))) {
        throw new Error("本地元数据包含无效的论文链接。");
      }
    }
    return metadata;
  }

  async function fetchAccepted(year, { conference = "ICML", request, signal, onProgress = () => {} }) {
    const venue = venueID(conference, year);
    if (!OPENREVIEW_CONFERENCES.includes(conference)) throw new Error("此会议需使用对应的官方论文库。");
    const papers = [], ids = new Set();
    let count;
    do {
      signal?.throwIfAborted();
      const params = new URLSearchParams({ term: venue, content: "venueid", type: "exact",
        venueid: venue, limit: "1000", offset: String(papers.length), count: "true", sort: "tmdate:asc" });
      const payload = await request(`https://api2.openreview.net/notes/search?${params}`, signal);
      signal?.throwIfAborted();
      if (!Array.isArray(payload?.notes) || !Number.isInteger(payload.count) || payload.count < 0) {
        throw new Error("OpenReview 返回格式异常，未得到完整论文列表。");
      }
      if (count !== undefined && count !== payload.count) throw new Error("分页期间录用名单数量发生变化，请重新检索。");
      count = payload.count;
      if (!count) throw new Error(`尚未获得 ${conference} ${year} 的公开录用名单；这不表示没有相关论文。`);
      if (!payload.notes.length) throw new Error("OpenReview 分页提前结束，未得到完整论文列表。");
      for (const note of payload.notes) {
        const paper = normalizeNote(note, year, conference);
        if (ids.has(paper.id)) throw new Error("OpenReview 分页出现重复论文，请重新检索。");
        ids.add(paper.id);
        papers.push(paper);
      }
      if (papers.length > count) throw new Error("OpenReview 分页总数不一致，请重新检索。");
      onProgress(papers.length, count);
    } while (papers.length < count);
    papers.sort((a, b) => (a.number ?? Infinity) - (b.number ?? Infinity) || a.id.localeCompare(b.id));
    return papers;
  }

  function identities(data) {
    const keys = new Set();
    const addDOI = doi => {
      doi = String(doi || "").trim().replace(/^(?:https?:\/\/(?:dx\.)?doi\.org\/|doi:\s*)/i, "").toLowerCase();
      if (doi) keys.add("doi:" + doi);
    };
    addDOI(data.doi);
    if (/^W\d+$/.test(data.openalexID || "")) keys.add("openalex:" + data.openalexID);
    if (data.id) keys.add(data.source && data.source !== "openreview"
      ? `source:${data.source}:${data.id}` : "openreview:" + data.id);
    if (data.url && URL.canParse(data.url)) {
      const url = new URL(data.url);
      if (["openreview.net", "www.openreview.net"].includes(url.hostname) && ["/forum", "/pdf"].includes(url.pathname)) {
        const id = url.searchParams.get("id");
        if (id) keys.add("openreview:" + id);
      }
      const aaai = url.hostname === "ojs.aaai.org" && url.pathname.match(/^\/index\.php\/AAAI\/article\/(?:view|download)\/(\d+)(?:\/\d+)?\/?$/);
      const acl = url.hostname === "aclanthology.org" && url.pathname.match(/^\/(\d{4}\.(?:acl|emnlp)-(?:long|main)\.\d+|[PD]\d{2}-1\d{3})(?:\.pdf|\/)?$/);
      const cvf = url.hostname === "openaccess.thecvf.com" && url.pathname.match(/^\/(?:content\/(?:CVPR|ICCV)\d{4}|content_(?:cvpr|iccv)_\d{4}|content_(?:CVPR|ICCV)_\d{4})\/(?:html|papers)\/[^/]+\.(?:html|pdf)$/);
      if (["www.ecva.net", "ecva.net"].includes(url.hostname) && /^\/papers\/eccv_\d{4}\/papers_ECCV\/html\/[^/]+_paper\.php$/.test(url.pathname)) keys.add(`source:ecva:${url.pathname}`);
      if (["www.iacr.org", "iacr.org"].includes(url.hostname) && url.pathname === "/cryptodb/data/paper.php"
        && /^\d+$/.test(url.searchParams.get("pubkey"))) keys.add(`source:iacr:${url.searchParams.get("pubkey")}`);
      const ijcai = ["ijcai.org", "www.ijcai.org"].includes(url.hostname)
        && url.pathname.match(/^\/proceedings\/(\d{4})\/(\d+)(?:\.pdf)?\/?$/);
      if (ijcai) keys.add(`source:ijcai:${ijcai[1]}:${Number(ijcai[2])}`);
      if (aaai) keys.add(`source:aaai:${aaai[1]}`);
      if (acl) keys.add(`source:acl:${acl[1]}`);
      const jmlr = ["jmlr.org", "www.jmlr.org"].includes(url.hostname) && url.pathname.match(/^\/papers\/(v\d+\/[a-zA-Z0-9_-]+)\.html$/);
      if (jmlr) keys.add(`source:jmlr:${jmlr[1]}`);
      if (cvf) keys.add(`source:cvf:${url.pathname.replace("/papers/", "/html/").replace(/\.pdf$/, ".html")}`);
    }
    for (const line of (data.extra || "").split("\n")) {
      if (line.startsWith("OpenReview ID: ")) keys.add("openreview:" + line.slice(15).trim());
      if (line.startsWith("DOI: ")) addDOI(line.slice(5));
      if (/^OpenAlex ID: W\d+$/.test(line)) keys.add("openalex:" + line.slice(13).trim());
      if (Object.keys(CONFERENCE_EDITIONS).some(name => line.startsWith(`Source ID: ${name.toLowerCase().replace(/ /g, "-")}:`))) {
        keys.add("source:" + line.slice(11).trim());
      }
      if (/^Source ID: (aaai|acl|cvf|ecva|iacr|icde|ijcai|acmmm|icra|iros|sigmod|kdd|sigir|vldb|fast|nsdi|osdi|usenix-security|ccs|ndss|sigcomm|fse|pldi|popl|issta|stoc|ieee-vis|jmlr|crossref-journal):/.test(line)) keys.add("source:" + line.slice(11).trim());
    }
    return keys;
  }

  function uniqueDOI(keys) {
    const dois = new Set();
    for (const key of keys) if (key.startsWith("doi:")) dois.add(key.slice(4));
    if (dois.size > 1) throw new Error(`相同来源标识对应不同 DOI：${[...dois].join("、")}。请核对来源记录。`);
    return dois.values().next().value || "";
  }

  function reconcileItemDOI(item, keys) {
    const savedDOI = item.getField("DOI");
    const stored = identities({ doi: savedDOI, extra: item.getField("extra") });
    const doi = uniqueDOI([...keys, ...stored]);
    if (doi && !savedDOI && keys.has("doi:" + doi)) item.setField("DOI", doi);
  }

  const escapeHTML = text => String(text).replace(/[&<>"']/g, c =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const noteParagraph = line => `<p>${escapeHTML(line)}</p>`;
  const provenanceLine = entry => `${entry.source} | ${entry.fetchedAt} | ${entry.url}`;
  const queryNoteLines = query => [
    `Keywords: ${query.terms.join("; ")}`, `Match: ${query.operator}`, `Fields: ${query.fields.join(", ")}`
  ];

  function additionalSearchEvidence(html, sources, query) {
    const conditions = queryNoteLines(query).map(noteParagraph).join("");
    const previous = html.replace(/>\s+</g, "><").split(/(?=<p>Keywords: )/)
      .filter(section => section.startsWith(conditions));
    const additions = [...new Set(sources.map(entry => noteParagraph(provenanceLine(entry))))]
      .filter(paragraph => !previous.some(section => section.includes(paragraph)));
    return additions.length ? noteParagraph("Additional cross-source retrieval") + conditions + additions.join("") : "";
  }

  function citationNote(citation) {
    if (!citation) return "";
    const count = citation.status === "matched" && Number.isInteger(citation.count) && citation.count >= 0
      ? citation.count : "unknown";
    return noteParagraph(`OpenAlex work citations: ${count} | Status: ${citation.status} | Retrieved: ${citation.retrievedAt} | ${citation.sourceURL} | ${citation.matchMethod} | ${citation.message || ""}`);
  }

  function evidenceNote(paper, query) {
    const lines = [paper.searchProvenance ? "Imported by search4paper cross-source" : "Imported by search4paper", `Source: ${paper.url}`, `Venue: ${paper.venueID}`,
      ...queryNoteLines(query),
      ...(paper.evidence || []).map(hit => `[${hit.field}] ${hit.term}: ${hit.text}`)];
    if (paper.searchProvenance) {
      lines.push("Retrieval: cross-source keyword search; only the returned candidates were checked locally.",
        ...paper.searchProvenance.map(provenanceLine));
      if (paper.duplicateHint) lines.push(paper.duplicateHint);
    }
    if (paper.itemType === "journalArticle") {
      lines.push(`Bibliographic source: ${paper.sourceURL || paper.url}`, `Journal: ${paper.publicationTitle}`, `ISSN: ${paper.issn}`,
        `Year basis: ${paper.yearBasis}`, `Publication date: ${paper.date}`);
      for (const field of ["volume", "issue", "pages", "onlineDate", "printDate"]) if (paper[field]) lines.push(`${field}: ${paper[field]}`);
      if (paper.retrievalWarning) lines.push(paper.retrievalWarning);
    }
    if (paper.source === "icde") {
      lines.push(`Official source: ${paper.sourceURL}`);
      if (paper.detailURL) lines.push(`Paper detail: ${paper.detailURL}`);
      if (paper.ieeeURL) lines.push(`IEEE Xplore: ${paper.ieeeURL}`);
      if (paper.pdfURL) lines.push(`PDF: ${paper.pdfURL}`);
    }
    if (["sigmod", "kdd", "sigir", "vldb", "ijcai", "acmmm", "icra", "iros"].includes(paper.source)) {
      lines.push(`Official source: ${paper.sourceURL}`, `Track: ${paper.track || "Research"}`);
      if (paper.detailURL) lines.push(`Paper detail: ${paper.detailURL}`);
      if (paper.pdfURL) lines.push(`PDF: ${paper.pdfURL}`);
      if (paper.sessions) lines.push(`Sessions: ${paper.sessions.join("; ")}`, "Technical program; may include journal presentations; not an acceptance-only list.");
      if (paper.cycles) lines.push(`Research cycles: ${paper.cycles.join("; ")}`);
      if (paper.rounds) lines.push(`Acceptance rounds: ${paper.rounds.join("; ")}`);
      if (paper.source === "vldb") lines.push(`Conference mapping: ${paper.sourceMetadata.mappingURL}`, `PVLDB: volume ${paper.volume}, issue ${paper.issue}`);
      if (paper.retrievalWarning) lines.push(paper.retrievalWarning);
    }
    if (Object.keys(SYSTEMS_SOURCES).some(c => c.toLowerCase().replace(/ /g, "-") === paper.source)) {
      lines.push(`Official source: ${paper.sourceURL}`, `Track: ${paper.track}`, `List: ${paper.sourceMetadata.mode}`,
        `List sources: ${paper.sourceMetadata.urls.join("; ")}`);
      if (paper.cycles) lines.push(`Acceptance cycles: ${paper.cycles.join("; ")}`);
      if (paper.detailURL) lines.push(`Paper detail: ${paper.detailURL}`);
      if (paper.pdfURL) lines.push(`PDF: ${paper.pdfURL}`);
      if (paper.retrievalWarning) lines.push(paper.retrievalWarning);
    }
    if (paper.bibtex) lines.push("Source BibTeX:", paper.bibtex);
    return lines.map(noteParagraph).join("") + citationNote(paper.citation);
  }

  return { FIELDS, ROBOTICS_SOURCES, SYSTEMS_SOURCES, DATABASE_SOURCES, JOURNAL_SOURCES, VENUES, CONFERENCES, CONFERENCE_CATEGORIES, filterConferences, OPENREVIEW_CONFERENCES, CONFERENCE_NAMES, sourceName, sourceSupport, sourceYearError, venueID, words, phraseMatches, splitTerms, validateQuery, matchPaper, normalizeNote,
    validateYear, validateMetadata, fetchAccepted, identities, uniqueDOI, reconcileItemDOI, evidenceNote, additionalSearchEvidence, citationNote, escapeHTML };
})();
if (typeof module !== "undefined") module.exports = Search4PaperCore;
