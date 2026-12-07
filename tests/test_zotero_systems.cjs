const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const vm=require('node:vm');
const core=require('../zotero-plugin/content/core.js');
const scope={Search4PaperCore:core,URL};
vm.runInNewContext(readFileSync(require.resolve('../zotero-plugin/content/systems-sources.js'),'utf8'),scope);
const sources=scope.Search4PaperSystemsSources;
test('official sources reject unverified years before requesting data',async()=>{
 for(const conference of Object.keys(core.SYSTEMS_SOURCES)){
  await assert.rejects(sources.fetchAccepted(conference,2027,{request(){throw Error('must not fetch');}}),/尚未适配.*2026/);
 }
});
test('new source caches and identities are isolated by source/year and retain provenance',()=>{
 for(const c of Object.keys(core.SYSTEMS_SOURCES)){
  const [year] = core.sourceSupport(c).years;
  const config=core.SYSTEMS_SOURCES[c][year];
  const p={id:`${year}:one`,title:'Example',authors:['Ada Example'],source:c.toLowerCase().replace(/ /g,'-'),year,
   venueID:core.venueID(c,year),abstract:'',keywords:'',tldr:'',doi:'',url:config.sourceURL,pdfURL:'',bibtex:'',
   sourceURL:config.sourceURL,sourceMetadata:{mode:c==='STOC'?'proceedings':'accepted-papers',urls:[config.sourceURL]}};
  const m={schemaVersion:1,year,venueID:p.venueID,fetchedAt:new Date().toISOString(),paperCount:1,papers:[p]};
  assert.equal(core.validateMetadata(m,year,c),m);
  assert.throws(()=>core.validateMetadata(m,year-1,c),/年份/);
  assert.throws(()=>core.validateMetadata(m,year,'ICDE'),/会议/);
  assert.ok(core.identities({extra:`Source ID: ${p.source}:${p.id}`}).has(`source:${p.source}:${p.id}`));
  p.sourceMetadata.urls=['https://example.org'];assert.throws(()=>core.validateMetadata(m,year,c),/来源/);
 }
});
test('duplicate accepted papers merge cycles in source order without losing provenance',()=>{
 const papers=sources.merge([{id:'1',title:'Example',authors:['Ada'],cycles:['first']},
  {id:'2',title:'Second',authors:['Bob'],cycles:['second']},{id:'1',title:'Example',authors:['Ada'],cycles:['second']}]);
 assert.deepEqual(Array.from(papers,p=>p.id),['1','2']);assert.deepEqual(Array.from(papers[0].cycles),['first','second']);
 assert.throws(()=>sources.merge([]),/为空/);
 assert.throws(()=>sources.merge([{id:'1',title:'X',authors:['Ada']},{id:'1',title:'Y',authors:['Ada']}]),/不一致/);
});

test('IEEE VIS tries the primary program before the official mirror and records the failure', async () => {
  const conference = 'IEEE VIS', year = 2025, config = core.SYSTEMS_SOURCES[conference][year];
  const raw = JSON.stringify([{ id: 'abc-123', title: 'Full paper', time_stamp: '2025-11-05',
    authors: [{ name: 'Alice Example' }], paper_type: 'full', event_id: 'v-full' }]);
  const calls = [];
  const papers = await sources.fetchAccepted(conference, year, {
    request: async url => {
      calls.push(url);
      if (url === config.sourceURL) throw new Error('primary unavailable');
      return raw;
    },
  });
  assert.deepEqual(calls, [config.sourceURL, config.fallbackURL]);
  assert.equal(papers[0].sourceURL, config.fallbackURL);
  assert.equal(papers[0].sourceMetadata.officialError, 'primary unavailable');
  assert.match(papers[0].retrievalWarning, /官方镜像/);
  core.validateMetadata({ schemaVersion: 1, year, venueID: core.venueID(conference, year),
    fetchedAt: new Date().toISOString(), paperCount: papers.length, papers }, year, conference);
});
