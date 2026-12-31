// Synthetic metadata and minimal DOM harness: no browser, image decoding or model execution.
// Run: node --test tests/result-workflow.test.cjs
// Also accepts SORTER_HTML=/absolute/path/to/generated.html.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(process.env.SORTER_HTML || path.join(root, 'src/index.template.html'), 'utf8');
const categoryDefs = JSON.parse(fs.readFileSync(path.join(root, 'data/fixed-label-prototypes.json'))).categories;
function sourceFunction(name) {
  const start = new RegExp(`^\\s*(?:async )?function ${name}\\(`, 'm').exec(html);
  if (!start) return '';
  const lines = html.slice(start.index).trimStart().split('\n');
  let code = '';
  for (const line of lines) {
    code += line + '\n';
    try { new vm.Script(`(${code})`); return code; } catch {}
  }
  throw new Error(`Cannot extract ${name}`);
}
const noop = () => {};
function element(tag = 'div') {
  const classes = new Set();
  return {tagName:tag.toUpperCase(),children:[],dataset:{},style:{},value:'',hidden:false,disabled:false,textContent:'',attributes:{},
    classList:{add:(...xs)=>xs.forEach(x=>classes.add(x)),remove:(...xs)=>xs.forEach(x=>classes.delete(x)),contains:x=>classes.has(x),toggle:(x,flag)=>flag?classes.add(x):classes.delete(x)},
    append(...xs){this.children.push(...xs)},replaceChildren(...xs){this.children=[...xs]},
    setAttribute(key,value){this.attributes[key]=String(value)},getAttribute(key){return this.attributes[key]},
    get options(){return this.children},querySelector(){return null},scrollIntoView:noop,
    removeAttribute(key){delete this.attributes[key];delete this[key]},
    focus(){this.focused=true},addEventListener:noop};
}
function file(extra = {}) { return {name:'photo.png',type:'image/png',size:1024,lastModified:1700000000000,webkitRelativePath:'album/A/photo.png',...extra}; }
function legacyRecord(f, category = 'food', extra = {}) {
  const p = f.webkitRelativePath || f.name;
  return {key:`${p.replaceAll('\\','/').toLowerCase()}|${f.size}|${f.lastModified}`,looseKey:`${f.name.toLowerCase()}|${f.size}|${f.lastModified}`,path:p,name:f.name,size:f.size,lastModified:f.lastModified,
    autoCategoryId:category,manualCategoryId:category,review:false,scores:[{categoryId:category,prob:.9,similarity:.42}],...extra};
}
function entry(f, id = 'one', extra = {}) { return {id,file:f,scores:null,autoCategoryId:null,manualCategoryId:null,review:false,...extra}; }
function harness(extra = {}, names = []) {
  const elements = new Map(), messages = [];
  const $ = key => {if (!elements.has(key)) elements.set(key,element());return elements.get(key)};
  const context = vm.createContext({assetBundle:{},console,Blob,TextEncoder,Uint8Array,DataView,Date,Math,JSON,Number,Set,Map,Array,Object,String,Boolean,
    $,$$:()=>[],document:{createElement:element},CSS:{escape:x=>x},requestAnimationFrame:fn=>fn(),setTimeout:fn=>fn(),clearTimeout:noop,
    images:[],categories:[{id:'food',label:'Food'},{id:'scenery',label:'Scenery'}],filter:'all',resultSearchQuery:'',visibleLimit:60,lastReviewJumpId:null,resultViewGeneration:0,editHistory:[],EDIT_HISTORY_LIMIT:100,selectionAnchorId:null,ZIP_PART_BYTES:750*1024*1024,zipSavedParts:new Set(),zipSavedKey:'',CUSTOM_CATEGORY_LIMIT:10,MAX_WORKERS:4,LARGE_IMAGE_BYTES:16*1024*1024,
    selectedImageIds:new Set(),mobileExpandedImageIds:new Set(),classificationDirty:false,classificationGeneration:0,classificationRunning:false,classificationCancelRequested:false,zipBuilding:false,textEmbeddingCache:null,textEmbeddingCacheKey:'',
    workSessionPending:null,workSessionRestoredIds:new Set(),workSessionRestoredRecordIndexes:new Set(),workSessionAmbiguousCount:0,workSessionAutosaveSuppressed:false,workSessionSaveFailed:false,workSessionSaveTimer:null,workSessionKnownRaw:null,workSessionAutosaveOwned:false,workSessionSaveConflict:false,WORK_SESSION_MAX_RECORDS:5000,WORK_SESSION_STORAGE_KEY:'session',WORK_SESSION_BACKUP_KEY:'backup',localStorage:{getItem:()=>null,setItem:noop,removeItem:noop},
    WORK_SESSION_SCHEMA_VERSION:1,APP_CONFIG:{version:'1.0.0'},URL:{createObjectURL:()=>`blob:${Math.random()}`,revokeObjectURL:noop},
    FIXED_CATEGORY_CATALOG:categoryDefs,findCategoryDef:k=>categoryDefs.find(c=>c.key===k)||null,reviewStateForRanking:()=>({review:false,reason:''}),categoryLabel:k=>k,catalogLabel:c=>c.en,currentModelLabel:()=> 'TinyCLIP ViT-8M/16 · vision-only INT8',activeCategoryDefs:()=>categoryDefs.filter(c=>['food','scenery'].includes(c.key)),
    renderImagePreview:noop,renderResults:noop,updateClassifyButton:noop,scheduleWorkSessionSave:noop,updateWorkSessionUi:noop,updateWorkflowUi:noop,
    updateResultEmptyState:noop,renderResultState:noop,updateBulkSelect:noop,updateReclassifyNote:noop,applyWorkSessionSettings:noop,deleteLocalWorkSession:noop,
    confirmBox:async()=>true,toast:m=>messages.push(m),tr:(key,values={})=>key+JSON.stringify(values),
    renderImageCard:x=>({id:x.id}),renderFailedCard:x=>({id:x.id}),processingErrorText:x=>x.processingError,
    ...extra});
  const helpers = ['workFilePath','workFileRelativePath','workFileKey','workFileLooseKey','workRecordFile','categoryKeysMatch','isValidWorkSession','parseWorkSession','restoreScoreList','markWorkSessionConflict','workSessionStorageIsCurrent','storeWorkSession','clearWorkSessionTracking','restoreMatchingWorkRecords','addFiles','effectiveCategory','matchesResultSearch','matchesResultView','resultViewItems','resetResultSearch','setResultSearch','clearResultSearch','selectionSummary','customCategoryDefs','customCategoryToDef','customCategoryRecord','isValidCustomCategory','isManualDestination','manualCountForCategory','toggleSelection','recordEdits','formatBytes','zipName','reserveUniqueZipPath','zipPlan','updateZipUi','applyRanking','createEta','remainingTimeText'];
  vm.runInContext(`const accepted=/\\.(jpe?g|png|webp|avif)$/i;\n${[...new Set([...helpers,...names])].map(sourceFunction).join('\n')}`,context);
  return {ctx:context,$,messages,elements};
}
function restore(records, files) {
  const h = harness({images:files.map((f,i)=>entry(f,`i${i}`)),workSessionPending:{schemaVersion:1,categoryKeys:['food','scenery'],records}});
  assert.equal(h.ctx.isValidWorkSession(h.ctx.workSessionPending),true);
  h.restored=h.ctx.restoreMatchingWorkRecords();return h;
}
function ids(xs) {return Array.from(xs,x=>x.id)}
const a = file(), b = file({webkitRelativePath:'album/B/photo.png'}), plain = file({webkitRelativePath:''});

test('intake retains separate original Files with identical metadata in different folders', () => {
  const {ctx}=harness();ctx.addFiles([a,b]);assert.equal(ctx.images.length,2);assert.equal(ctx.images[0].file,a);assert.equal(ctx.images[1].file,b);assert.notEqual(ctx.images[0].id,ctx.images[1].id);
});
test('successive folder intake retains distinct paths and rejects exact duplicates', () => {
  const {ctx}=harness();ctx.addFiles([a]);ctx.addFiles([b,a]);assert.equal(ctx.images.length,2);
});
test('case-only paths and filenames are not destructively folded during intake', () => {
  const {ctx}=harness();ctx.addFiles([a,file({webkitRelativePath:'album/a/photo.png'}),file({name:'PHOTO.png',webkitRelativePath:'album/A/PHOTO.png'})]);assert.equal(ctx.images.length,3);
});
test('normalized backslashes dedupe the same path; pathless and known files remain distinct', () => {
  const {ctx}=harness();ctx.addFiles([a,file({webkitRelativePath:'album\\A\\photo.png'}),plain,plain]);assert.equal(ctx.images.length,2);
});
test('metadata and extension controls remain intact', () => {
  const {ctx}=harness();ctx.addFiles([a,file({size:1025}),file({lastModified:1}),file({name:'other.png'}),file({name:'photo.txt',type:'text/plain'})]);assert.equal(ctx.images.length,4);
});
test('legacy raw paths restore their own scores and manual categories', () => {
  const h=restore([legacyRecord(a,'food'),legacyRecord(b,'scenery')],[b,a]);assert.equal(h.restored,2);assert.deepEqual(Array.from(h.ctx.images,x=>x.manualCategoryId),['scenery','food']);assert.equal(h.ctx.images[0].scores[0].similarity,.42);
});
test('known different paths never inherit a loose record', () => {
  const h=restore([legacyRecord(a)],[b]);assert.equal(h.restored,0);assert.equal(h.ctx.images[0].scores,null);
});
test('unique pathless reselection still restores schema-v1 records', () => {
  const h=restore([legacyRecord(a)],[plain]);assert.equal(h.restored,1);assert.equal(h.ctx.images[0].manualCategoryId,'food');
});
test('ambiguous pathless fallback restores nothing and explains folder reselection', () => {
  const h=restore([legacyRecord(a),legacyRecord(b,'scenery')],[plain]);assert.equal(h.restored,0);assert.equal(h.ctx.images[0].scores,null);assert.equal(h.ctx.workSessionAmbiguousCount,1);assert.ok(h.messages.some(m=>m.startsWith('workSessionAmbiguous')));
});
test('one pathless saved record is not assigned arbitrarily among known files', () => {
  const h=restore([legacyRecord(plain)],[a,b]);assert.equal(h.restored,0);assert.equal(h.ctx.workSessionAmbiguousCount,2);
});
test('exact matches take priority over fallback regardless of image order', () => {
  for(const files of [[plain,a],[a,plain]]) {const h=restore([legacyRecord(a)],[...files]);assert.equal(h.restored,1);assert.equal(h.ctx.images.find(x=>x.file===a).manualCategoryId,'food');assert.equal(h.ctx.images.find(x=>x.file===plain).scores,null);}
});
test('duplicate saved identity stays ambiguous instead of last-write-wins', () => {
  const h=restore([legacyRecord(a),legacyRecord(a,'scenery')],[a]);assert.equal(h.restored,0);
});
test('a consumed record cannot restore a later file while other records are pending', () => {
  const other=file({name:'other.png',webkitRelativePath:'album/other.png'});
  const h=restore([legacyRecord(a),legacyRecord(other,'scenery')],[a]);assert.equal(h.restored,1);h.ctx.images.push(entry(plain,'later'));assert.equal(h.ctx.restoreMatchingWorkRecords(),0);assert.equal(h.ctx.images[1].scores,null);
});
test('known case-only paths use raw schema-v1 metadata even though old keys collide', () => {
  const lower=file({webkitRelativePath:'album/a/photo.png'});const h=restore([legacyRecord(a),legacyRecord(lower,'scenery')],[a,lower]);assert.equal(h.restored,2);assert.deepEqual(Array.from(h.ctx.images,x=>x.manualCategoryId),['food','scenery']);
});
test('Unicode, spaces, backslashes and pipe characters retain separate identities', () => {
  const f=file({name:'写真 | 1.png',webkitRelativePath:'旅行 A\\写真 | 1.png'}),g=file({name:'写真 | 1.png',webkitRelativePath:'旅行 B/写真 | 1.png'});
  const h=restore([legacyRecord(f),legacyRecord(g,'scenery')],[f,g]);assert.equal(h.restored,2);assert.deepEqual(Array.from(h.ctx.images,x=>x.manualCategoryId),['food','scenery']);
});
test('structured identity cannot collide on pipe-separated fields', () => {
  const {ctx}=harness();const left=file({name:'a|1',webkitRelativePath:'root/a|1',size:2,lastModified:3}),right=file({name:'a',webkitRelativePath:'root/a',size:1,lastModified:2});
  assert.notEqual(ctx.workFileKey(left),ctx.workFileKey(right));assert.notEqual(ctx.workFileLooseKey(left),ctx.workFileLooseKey(right));
  assert.notEqual(ctx.workFileKey(file({webkitRelativePath:'same',name:'one.png'})),ctx.workFileKey(file({webkitRelativePath:'same',name:'two.png'})));
});
test('different file metadata does not restore', () => {
  assert.equal(restore([legacyRecord(a)],[file({size:1025})]).restored,0);assert.equal(restore([legacyRecord(a)],[file({lastModified:1})]).restored,0);
});

function classified(f, id, extra={}) {return entry(f,id,{scores:[{categoryId:'food',label:'Food',prob:.9,similarity:.42}],autoCategoryId:'food',...extra})}
function viewHarness(extra={}) {return harness(extra,['renderResults','visibleClassified','selectVisible','jumpToReview','jumpToNextReview','jumpToPreviousReview','afterReviewDecision'])}
const mixed = () => [
  classified(file({name:'Dinner [1].PNG',webkitRelativePath:'Trip Tokyo/Dinner [1].PNG'}),'food'),
  classified(file({name:'写真.png',webkitRelativePath:'旅行 京都/写真.png'}),'review',{review:true}),
  classified(file({name:'other.png',webkitRelativePath:'Trip Tokyo/other.png'}),'scenery',{autoCategoryId:'scenery'}),
  entry(file({name:'bad.png',webkitRelativePath:'Trip Tokyo/bad.png'}),'failed',{processingError:'decode'}),
  entry(file({name:'pending.png',webkitRelativePath:'Trip Tokyo/pending.png'}),'pending')
];
test('search filters actual rendered results by basename, folder, case, literal punctuation and Japanese',()=>{
  for(const [query,expected] of [[' DINNER [1] ',['food']],['trip tokyo',['food','scenery','failed']],['旅行',['review']],['.*',[]],['   ',['food','review','scenery','failed']]]) {
    const h=viewHarness({images:mixed(),resultSearchQuery:query});h.ctx.renderResults();assert.deepEqual(ids(h.$('#imageGrid').children),expected);
  }
});
test('search intersects all/category/review/failed without exposing pending files or mutating decisions',()=>{
  const images=mixed(),before=JSON.stringify(images);const h=viewHarness({images,resultSearchQuery:'Trip'});
  for(const [filter,expected] of [['all',['food','scenery','failed']],['food',['food']],['scenery',['scenery']],['__review__',[]],['__failed__',['failed']]]) {h.ctx.filter=filter;h.ctx.renderResults();assert.deepEqual(ids(h.$('#imageGrid').children),expected)}
  assert.equal(JSON.stringify(images),before);assert.equal(h.$('#sortingReviewCount').textContent,1);
});
test('zero matches retain query and filter, display count/clear state and keep global review counts',()=>{
  const h=viewHarness({images:mixed(),filter:'__review__',resultSearchQuery:'absent'});h.ctx.renderResults();assert.equal(h.ctx.filter,'__review__');assert.equal(h.ctx.resultSearchQuery,'absent');assert.equal(h.$('#resultSearchEmpty').hidden,false);assert.equal(h.$('#resultSearchCount').textContent,'resultSearchCount{"count":0}');assert.equal(h.$('#sortingReviewCount').textContent,1);
  for(const id of ['previousReviewButton','nextReviewButton','reviewFocusButton'])assert.equal(h.$(`#${id}`).disabled,true);
});
test('paging keeps order and selection adds only classified cards actually on the rendered page',()=>{
  const images=Array.from({length:75},(_,i)=>classified(file({name:`match-${i}.png`}),`m${i}`));images.splice(5,0,entry(file({name:'match-fail.png'}),'failed',{processingError:'decode'}));images.unshift(classified(file({name:'hidden.png'}),'hidden'));
  const h=viewHarness({images,resultSearchQuery:'match',selectedImageIds:new Set(['hidden'])});h.ctx.renderResults();const first=ids(h.$('#imageGrid').children);assert.equal(first.length,60);assert.equal(first.at(-1),'m58');h.ctx.selectVisible();assert.equal(h.ctx.selectedImageIds.size,60);assert.equal(h.ctx.selectedImageIds.has('hidden'),true);assert.equal(h.ctx.selectedImageIds.has('m59'),false);assert.equal(h.ctx.selectedImageIds.has('failed'),false);
  h.ctx.visibleLimit+=60;h.ctx.renderResults();assert.equal(h.$('#imageGrid').children.length,76);assert.deepEqual(ids(h.$('#imageGrid').children).slice(0,60),first);assert.equal(h.$('#loadMoreButton').hidden,true);
});
test('review previous/next stays search-scoped and labels position against matching reviews',()=>{
  const images=[classified(file({name:'yes-1.png'}),'r1',{review:true}),classified(file({name:'no.png'}),'hidden',{review:true}),classified(file({name:'yes-2.png'}),'r2',{review:true})];
  const h=viewHarness({images,resultSearchQuery:'yes'});h.ctx.jumpToNextReview();assert.equal(h.ctx.lastReviewJumpId,'r1');h.ctx.jumpToNextReview();assert.equal(h.ctx.lastReviewJumpId,'r2');assert.equal(h.$('#reviewPositionLabel').textContent,'reviewPosition{"current":2,"total":2}');h.ctx.jumpToPreviousReview();assert.equal(h.ctx.lastReviewJumpId,'r1');assert.equal(h.$('#sortingReviewCount').textContent,3);
});
test('resolving last matching review never advances to a hidden review or claims all review is done',()=>{
  const shown=classified(file({name:'yes.png'}),'shown',{review:true}),hidden=classified(file({name:'no.png'}),'hidden',{review:true});
  const h=viewHarness({images:[shown,hidden],resultSearchQuery:'yes',filter:'__review__',lastReviewJumpId:'shown'});shown.manualCategoryId='food';h.ctx.afterReviewDecision(true);assert.notEqual(h.ctx.lastReviewJumpId,'hidden');assert.equal(h.ctx.filter,'__review__');assert.equal(h.$('#imageGrid').children.length,0);assert.equal(h.$('#nextReviewButton').disabled,true);h.ctx.jumpToNextReview();assert.equal(h.ctx.filter,'__review__');assert.ok(!h.messages.some(m=>m.startsWith('noReviewLeft')));
});
test('query change and Clear reset paging/cursor, retain hidden selection and return keyboard focus',()=>{
  const h=viewHarness({images:mixed(),selectedImageIds:new Set(['scenery']),visibleLimit:120,lastReviewJumpId:'review'});
  assert.equal(typeof h.ctx.setResultSearch,'function');h.ctx.setResultSearch('旅行');assert.equal(h.ctx.visibleLimit,60);assert.equal(h.ctx.lastReviewJumpId,null);assert.equal(h.ctx.resultSearchQuery,'旅行');assert.equal(h.ctx.selectedImageIds.has('scenery'),true);
  h.ctx.clearResultSearch();assert.equal(h.ctx.resultSearchQuery,'');assert.equal(h.$('#resultSearchInput').value,'');assert.equal(h.$('#resultSearchInput').focused,true);assert.deepEqual(ids(h.$('#imageGrid').children),['food','review','scenery','failed']);
});
test('clearing the batch and beginning a valid restore reset ephemeral search state',async()=>{
  const h=harness({images:mixed(),resultSearchQuery:'trip',visibleLimit:120,lastReviewJumpId:'review'},['clearImages','beginWorkSessionRestore']);
  await h.ctx.clearImages();assert.equal(h.ctx.resultSearchQuery,'');assert.equal(h.ctx.visibleLimit,60);
  h.ctx.resultSearchQuery='again';h.ctx.visibleLimit=120;h.ctx.lastReviewJumpId='old';h.ctx.beginWorkSessionRestore({schemaVersion:1,categoryKeys:['food','scenery'],records:[]});assert.equal(h.ctx.resultSearchQuery,'');assert.equal(h.ctx.lastReviewJumpId,null);assert.equal(h.ctx.visibleLimit,60);
});
test('search is absent from work-session exports and leaves CSV/JSON rows unchanged',()=>{
  const images=mixed();const h=harness({images},['scoreForSession','makeWorkSession','exportRows']);const before=JSON.stringify(h.ctx.exportRows());h.ctx.resultSearchQuery='absent';assert.equal(JSON.stringify(h.ctx.exportRows()),before);const session=h.ctx.makeWorkSession();assert.equal(session.schemaVersion,1);assert.equal(session.records.length,images.length);assert.equal(Object.hasOwn(session,'resultSearchQuery'),false);assert.equal(Object.hasOwn(session,'search'),false);assert.equal(session.records[0].hasRelativePath,true);
});
test('search controls are labeled, localizable and wired without filename HTML interpolation',()=>{
  assert.match(html,/<label[^>]+for="resultSearchInput"/);assert.match(html,/<input[^>]+id="resultSearchInput"[^>]+type="search"/);assert.match(html,/id="resultSearchClearButton"[^>]+type="button"/);assert.match(html,/id="resultSearchCount"[^>]+(?:role="status"|aria-live="polite")/);assert.match(html,/\$\('#resultSearchInput'\)\.oninput=/);assert.match(html,/\$\('#resultSearchClearButton'\)\.onclick=clearResultSearch/);assert.match(html,/\$\('#resultSearchEmptyClearButton'\)\.onclick=clearResultSearch/);
  assert.match(sourceFunction('renderImageCard'),/name\.textContent=x\.file\.name/);assert.match(sourceFunction('renderFailedCard'),/name\.textContent=x\.file\.name/);
});

test('ZIP preserves whole-batch original bytes and collision names regardless of search',async()=>{
  const firstBytes=Uint8Array.from([1,2,3,4]),secondBytes=Uint8Array.from([9,8,7]);
  const images=[classified(file({size:4,arrayBuffer:async()=>firstBytes.buffer}),'a'),classified(file({webkitRelativePath:'other/photo.png',size:3,arrayBuffer:async()=>secondBytes.buffer}),'b'),entry(file({arrayBuffer:()=>{throw new Error('failed bytes must not be read')}}),'fail',{processingError:'decode'}),entry(file({arrayBuffer:()=>{throw new Error('pending bytes must not be read')}}),'pending')];
  const downloads=[];const h=harness({images,downloadBlob:(blob,name)=>downloads.push({blob,name})});
  const start=html.indexOf('const crcTable='),end=html.indexOf('const ACCURACY_TEST_CATEGORIES=',start);assert.ok(start>=0&&end>start);vm.runInContext(html.slice(start,end),h.ctx);
  await h.ctx.saveZip();h.ctx.resultSearchQuery='does not match';await h.ctx.saveZip();assert.equal(downloads.length,2);
  const before=Buffer.from(await downloads[0].blob.arrayBuffer()),after=Buffer.from(await downloads[1].blob.arrayBuffer());assert.deepEqual(after,before);
  let offset=0;const entries=[];while(before.readUInt32LE(offset)===0x04034b50){const bytes=before.readUInt32LE(offset+18),nameLength=before.readUInt16LE(offset+26),extraLength=before.readUInt16LE(offset+28),from=offset+30+nameLength+extraLength;entries.push({name:before.subarray(offset+30,offset+30+nameLength).toString(),bytes:before.subarray(from,from+bytes)});offset=from+bytes}
  assert.deepEqual(entries.map(x=>x.name),['food/photo.png','food/photo_2.png']);assert.deepEqual(entries[0].bytes,Buffer.from(firstBytes));assert.deepEqual(entries[1].bytes,Buffer.from(secondBytes));
  images[0].file.size=750*1024*1024+1;await h.ctx.saveZip();assert.equal(downloads.length,2);assert.ok(h.messages.some(m=>m.startsWith('zipTooLarge')));
});
test('CSV and JSON downloads keep all statuses even when no result matches search',async()=>{
  const downloads=[];const h=harness({images:mixed(),downloadBlob:(blob,name)=>downloads.push({blob,name})},['exportRows','csvEscape','saveCsv','saveJson']);
  h.ctx.saveCsv();h.ctx.saveJson();h.ctx.resultSearchQuery='absent';h.ctx.saveCsv();h.ctx.saveJson();assert.equal(downloads.length,4);assert.equal(await downloads[0].blob.text(),await downloads[2].blob.text());assert.equal(await downloads[1].blob.text(),await downloads[3].blob.text());
});
test('late review auto-advance does not override a changed query or category view',()=>{
  const callbacks=[];const images=[classified(file({name:'yes.png'}),'one',{review:true}),classified(file({name:'yes-two.png'}),'two',{review:true})];
  const h=viewHarness({images,filter:'__review__',resultSearchQuery:'yes',lastReviewJumpId:'one',requestAnimationFrame:fn=>callbacks.push(fn)});h.ctx.afterReviewDecision(true);h.ctx.setResultSearch('two');callbacks.shift()();assert.equal(h.ctx.lastReviewJumpId,null);
  h.ctx.afterReviewDecision(true);h.ctx.filter='food';callbacks.shift()();assert.equal(h.ctx.filter,'food');assert.equal(h.ctx.lastReviewJumpId,null);
});
test('restoring the original folders resolves previously ambiguous pathless records safely',()=>{
  const h=restore([legacyRecord(a),legacyRecord(b,'scenery')],[plain]);assert.equal(h.restored,0);h.ctx.images.push(entry(a,'a'),entry(b,'b'));assert.equal(h.ctx.restoreMatchingWorkRecords(),2);assert.equal(h.ctx.images[0].scores,null);assert.deepEqual(Array.from(h.ctx.images.slice(1),x=>x.manualCategoryId),['food','scenery']);assert.equal(h.ctx.workSessionPending,null);assert.equal(h.ctx.workSessionAmbiguousCount,0);
});
test('translation keys, static IDs, CSP and application JavaScript stay valid',()=>{
  const start=html.indexOf('const translations='),end=html.indexOf('let language=',start);assert.ok(start>=0&&end>start);
  const ctx=vm.createContext({});vm.runInContext(html.slice(start,end)+';globalThis.i18n=translations;',ctx);assert.deepEqual(Object.keys(ctx.i18n.ja).sort(),Object.keys(ctx.i18n.en).sort());
  for(const lang of ['ja','en'])for(const key of ['resultSearchLabel','resultSearchPlaceholder','resultSearchClear','resultSearchHelp','resultSearchCount','resultSearchNoMatches','workSessionAmbiguous'])assert.ok(ctx.i18n[lang][key]);
  const markup=html.slice(0,html.indexOf('<script>'));const ids=[...markup.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);assert.equal(new Set(ids).size,ids.length);
  const csp=/<meta[^>]+http-equiv="Content-Security-Policy"[^>]+content="([^"]+)"/.exec(markup)?.[1];assert.ok(csp);assert.match(csp,/connect-src blob:/);assert.match(csp,/'wasm-unsafe-eval'/);assert.doesNotMatch(csp,/connect-src[^;]*(?:https?:|\*)/);
  const placeholders=['__APP_CONFIG_JSON__','__BUILD_MANIFEST_JSON__','__EMBEDDED_ASSET_BUNDLE_JSON__','__FIXED_CATEGORY_CATALOG_JSON__','__ACCURACY_REGRESSION_CONFIG_JSON__'];
  let script=html.slice(html.indexOf('<script>')+8,html.indexOf('</script>',html.indexOf('<script>')));
  for(const placeholder of placeholders) {if(process.env.SORTER_HTML)assert.ok(!html.includes(placeholder),placeholder);script=script.replaceAll(placeholder,'{}')}
  new vm.Script(script);
});

// Native focus transfer/blur and click bubbling are modeled here; layout and real
// download navigation remain browser QA. Production handlers run unchanged.
function bootApp({retainInvalidFocus=false,retainClosedDetailsRects=false,saved=new Map()}={}) {
  const nodes=new Map(),staticNodes=[],documentListeners=new Map(),downloads=[],nativeFocusUpdates=[];
  const document={documentElement:{lang:'en'},activeElement:null,
    addEventListener(type,fn){if(!documentListeners.has(type))documentListeners.set(type,[]);documentListeners.get(type).push(fn)},
    dispatch(type,event){for(const fn of documentListeners.get(type)||[])fn(event)}};
  function createElement(tag) {
    const node=element(tag),listeners=new Map();node.isConnected=true;node.parentElement=null;
    node.contains=other=>{for(let at=other;at;at=at.parentElement)if(at===node)return true;return false};
    node.getClientRects=()=>{
      if(!node.isConnected)return[];
      for(let at=node;at;at=at.parentElement){
        if(at.hidden||at.tagName==='DIALOG'&&!at.open)return[];
        if(!retainClosedDetailsRects&&at.tagName==='DETAILS'&&!at.open&&at!==node&&node!==at.children.find(x=>x.tagName==='SUMMARY'))return[];
      }
      return[{}];
    };
    node.focus=()=>{if(!node.disabled&&node.getClientRects().length){node.focused=true;document.activeElement=node}};
    for(const key of ['disabled','hidden','open']) {
      let value=false;Object.defineProperty(node,key,{get:()=>value,set(next){value=next;
        if(key==='open'&&!next&&node.tagName==='DETAILS'&&retainClosedDetailsRects&&!retainInvalidFocus){
          const previous=document.activeElement;
          if(node.contains(previous)&&previous!==node.querySelector('summary'))nativeFocusUpdates.push(()=>{if(document.activeElement===previous)document.activeElement=document.body});
        }
        if(!retainInvalidFocus&&node.contains(document.activeElement)&&
          (node.disabled||!document.activeElement.getClientRects().length))document.activeElement=document.body;
      }});
    }
    node.append=(...children)=>{for(const child of children){child.parentElement=node;child.isConnected=true;node.children.push(child)}};
    node.replaceChildren=(...children)=>{for(const child of node.children){if(child.contains?.(document.activeElement)&&!retainInvalidFocus)document.activeElement=document.body;child.parentElement=null;child.isConnected=false}node.children=[];node.append(...children)};
    node.addEventListener=(type,fn)=>{if(!listeners.has(type))listeners.set(type,[]);listeners.get(type).push(fn)};
    node.dispatch=(type,event={})=>{for(const fn of listeners.get(type)||[])fn(event)};
    node.showModal=()=>{node.returnFocus=document.activeElement;node.open=true;(node.children.flatMap(x=>x.children).find(x=>x.tagName==='BUTTON')||node).focus()};
    node.close=()=>{node.open=false;node.returnFocus?.focus();node.dispatch('close')};
    node.querySelector=selector=>selector==='summary'?node.children.find(x=>x.tagName==='SUMMARY')||null:null;
    node.click=()=>{const result=node.onclick?.({target:node,stopPropagation:noop});if(node.tagName==='A')downloads.push(node);document.dispatch('click',{target:node});return result};
    node.remove=()=>{node.isConnected=false;if(document.activeElement===node)document.activeElement=document.body};
    return node;
  }
  document.createElement=createElement;
  const markup=html.slice(0,html.indexOf('<script>')),stack=[];
  for(const match of markup.matchAll(/<(\/?)([a-z][a-z0-9-]*)\b([^>]*)>/gi)) {
    const [,closing,tag,attributes]=match;
    if(closing){while(stack.length&&stack.pop().tagName!==tag.toUpperCase()){}continue}
    const node=createElement(tag);for(const attribute of attributes.matchAll(/([\w-]+)="([^"]*)"/g)) {const [,name,value]=attribute;node.attributes[name]=value;if(name==='id')nodes.set('#'+value,node);if(name.startsWith('data-'))node.dataset[name.slice(5).replace(/-([a-z])/g,(_,x)=>x.toUpperCase())]=value}
    if(tag==='body'){document.body=node;document.activeElement=node}
    if(stack.length)stack.at(-1).append(node);
    staticNodes.push(node);
    if(!/\/$/.test(attributes)&&!['area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr'].includes(tag))stack.push(node);
  }
  const $=selector=>{
    if(selector==='dialog[open]')return staticNodes.find(x=>x.tagName==='DIALOG'&&x.open)||null;
    if(selector==='.export-more')return staticNodes.find(x=>x.tagName==='DETAILS'&&x.attributes.class==='export-more')||null;
    if(selector==='.export-more>summary')return $('.export-more').querySelector('summary');
    if(!nodes.has(selector))nodes.set(selector,createElement('div'));return nodes.get(selector);
  };
  const $$=selector=>{const attr=/^\[([\w-]+)\]$/.exec(selector)?.[1];return attr?staticNodes.filter(x=>Object.hasOwn(x.attributes,attr)):[]};
  document.querySelector=$;document.querySelectorAll=$$;
  let requestedAssets=0;
  const context=vm.createContext({console,Blob,TextEncoder,TextDecoder,URL,Uint8Array,Uint32Array,DataView,Date,Math,JSON,Number,Set,Map,Array,Object,String,Boolean,URLSearchParams,
    document,
    window:{addEventListener(type,fn){if(type==='storage')this.onstorage=fn},scrollTo:noop,fetch:()=>{requestedAssets++;throw new Error('No runtime network in test')}},
    localStorage:{getItem:key=>saved.get(key)??null,setItem:(key,value)=>saved.set(key,value),removeItem:key=>saved.delete(key)},
    navigator:{language:'en'},location:{hash:'',search:''},requestAnimationFrame:fn=>fn(),setTimeout:()=>1,clearTimeout:noop,CSS:{escape:x=>x},innerWidth:375});
  let script=html.slice(html.indexOf('<script>')+8,html.indexOf('</script>',html.indexOf('<script>')));
  const replacements={__APP_CONFIG_JSON__:JSON.stringify(JSON.parse(fs.readFileSync(path.join(root,'app.config.json')))),__BUILD_MANIFEST_JSON__:'{}',__EMBEDDED_ASSET_BUNDLE_JSON__:'{}',__FIXED_CATEGORY_CATALOG_JSON__:JSON.stringify({categories:categoryDefs}),__ACCURACY_REGRESSION_CONFIG_JSON__:fs.readFileSync(path.join(root,'tests/accuracy/regression-config.json'),'utf8')};
  for(const [key,value] of Object.entries(replacements))script=script.replaceAll(key,value);
  const close=script.lastIndexOf('})();');assert.ok(close>0);
  script=script.slice(0,close)+`globalThis.testApi={setImages(value){images=value},getQuery(){return resultSearchQuery},getFilter(){return filter},getImages(){return images},renderResults,beginWorkSessionRestore,makeWorkSession};`+script.slice(close);
  vm.runInContext(script,context);return{ctx:context,api:context.testApi,$,document,downloads,finishNativeFocusUpdates(){for(const update of nativeFocusUpdates.splice(0))update()},requestedAssets:()=>requestedAssets};
}
function intakeApp(saved){
  const h=bootApp({saved}),previews=[];
  h.ctx.URL={createObjectURL:f=>{previews.push(f);return 'blob:'+f.name},revokeObjectURL:noop};
  const pick=(files,input='#imageInput')=>h.$(input).onchange({target:{files}});
  const flush=()=>{h.document.visibilityState='hidden';h.document.dispatch('visibilitychange')};
  return {...h,previews,pick,flush};
}
const emptyJpg=file({name:'empty.jpg',type:'image/jpeg',size:0,webkitRelativePath:''});
test('empty images never reach previews or autosave, including in a mixed selection',()=>{
  const h=intakeApp();
  const key='smart-image-sorter.work-session.v1';
  h.pick([emptyJpg]);h.flush();
  assert.equal(h.api.getImages().length,0);
  assert.equal(h.$('#thumbStrip').children.length,0);
  assert.match(h.$('#toast').textContent,/Skipped empty images/);
  assert.equal(h.ctx.localStorage.getItem(key),null);
  h.pick([emptyJpg,a]);h.flush();
  assert.deepEqual(h.previews,[a]);
  assert.equal(h.$('#thumbStrip').children.length,1);
  assert.deepEqual(JSON.parse(h.ctx.localStorage.getItem(key)).records.map(r=>r.name),[a.name]);
});
test('switching languages updates image count and size without replacing thumbnails',()=>{
  const h=intakeApp();
  h.pick([a]);
  const strip=h.$('#thumbStrip'),thumb=strip.children[0];
  assert.ok(thumb);
  assert.equal(h.$('#imageMeta').textContent,'1 image · 1.0 KB');
  h.$('#languageButton').click();
  assert.equal(h.$('#imageMeta').textContent,'1 枚 · 1.0 KB');
  assert.equal(strip.children[0],thumb);
  h.$('#languageButton').click();
  assert.equal(h.$('#imageMeta').textContent,'1 image · 1.0 KB');
  assert.equal(strip.children[0],thumb);
});
test('empty example images take no preview slots and cannot enable category creation',()=>{
  const h=intakeApp();
  h.$('#createCategoryButton').click();
  h.pick([emptyJpg,a],'#customInput');
  assert.deepEqual(h.previews,[a]);
  assert.match(h.$('#customStatus').textContent,/Skipped empty images/);
  assert.equal(h.$('#customExamples').children.length,1);
  assert.equal(h.$('#customCreate').disabled,true);
  h.pick([b],'#customInput');
  assert.equal(h.$('#customStatus').textContent,'');
  assert.equal(h.$('#customCreate').disabled,false);
});
test('full app event wiring preserves typed search through EN/JA switching and Clear',()=>{
  const h=bootApp();h.api.setImages(mixed());h.api.renderResults();const input=h.$('#resultSearchInput');input.value='旅行';input.oninput({target:input});assert.equal(h.api.getQuery(),'旅行');assert.equal(h.$('#imageGrid').children.length,1);assert.equal(h.$('#resultSearchCount').textContent,'1 matching results');
  h.$('#languageButton').onclick();assert.equal(h.api.getQuery(),'旅行');assert.equal(input.value,'旅行');assert.equal(h.$('#resultSearchCount').textContent,'一致する結果: 1枚');assert.equal(h.$('#resultSearchClearButton').textContent,'検索をクリア');
  h.$('#resultSearchClearButton').onclick();assert.equal(h.api.getQuery(),'');assert.equal(input.focused,true);assert.equal(h.$('#imageGrid').children.length,4);assert.equal(h.requestedAssets(),0);
});
test('full app keeps a localized ambiguity notice while waiting for the original folder',()=>{
  const h=bootApp();h.api.setImages([entry(plain)]);h.api.beginWorkSessionRestore({schemaVersion:1,categoryKeys:['food','scenery'],records:[legacyRecord(a),legacyRecord(b,'scenery')]});assert.match(h.$('#workSessionRestoreCopy').textContent,/Reselect the original folder/);assert.equal(h.$('#restoreChooseFolderButton').hidden,false);
  h.$('#languageButton').onclick();assert.match(h.$('#workSessionRestoreCopy').textContent,/元のフォルダを選び直して/);assert.equal(h.api.getImages()[0].scores,null);assert.equal(h.requestedAssets(),0);
});

test('an older review callback cannot skip past a newer manual navigation',()=>{
  const callbacks=[];const images=['one','two','three'].map(id=>classified(file({name:`yes-${id}.png`}),id,{review:true}));
  const h=viewHarness({images,filter:'__review__',resultSearchQuery:'yes',lastReviewJumpId:'one',requestAnimationFrame:fn=>callbacks.push(fn)});images[0].manualCategoryId='food';h.ctx.afterReviewDecision(true);h.ctx.jumpToNextReview();assert.equal(h.ctx.lastReviewJumpId,'two');callbacks.shift()();assert.equal(h.ctx.lastReviewJumpId,'two');
});
test('an older review callback cannot undo a query reset even if the query returns to the same value',()=>{
  const callbacks=[];const images=['one','two'].map(id=>classified(file({name:`yes-${id}.png`}),id,{review:true}));
  const h=viewHarness({images,filter:'__review__',resultSearchQuery:'yes',requestAnimationFrame:fn=>callbacks.push(fn)});h.ctx.afterReviewDecision(true);h.ctx.setResultSearch('absent');h.ctx.setResultSearch('yes');callbacks.shift()();assert.equal(h.ctx.lastReviewJumpId,null);
});


function assertFocus(h,expected,message='focus target') {assert.ok(h.document.activeElement===expected,`${message}: expected ${expected?.attributes.id||expected?.tagName}, got ${h.document.activeElement?.attributes.id||h.document.activeElement?.tagName}`)}
function selectedBulkApp(options) {
  const h=bootApp(options);h.api.setImages(mixed().slice(0,2));h.api.renderResults();
  h.$('#selectVisibleButton').click();const select=h.$('#bulkCategorySelect');select.value='document';select.onchange();
  h.$('#bulkApplyButton').focus();return h;
}
test('actual bulk-confirm completion leaves focus on Select visible after Apply becomes disabled',async()=>{
  for(const retainInvalidFocus of [false,true]) {
    const h=selectedBulkApp({retainInvalidFocus}),pending=h.$('#bulkApplyButton').click();
    assert.equal(h.$('#confirmDialog').open,true);h.$('#confirmOk').focus();h.$('#confirmOk').click();await pending;
    assertFocus(h,h.$('#selectVisibleButton'));
    assert.equal(h.$('#bulkApplyButton').disabled,true);assert.equal(h.$('#bulkCategorySelect').value,'document');
    assert.deepEqual(Array.from(h.api.getImages(),x=>x.manualCategoryId),['document','document']);
    assert.equal(h.api.getQuery(),'');assert.equal(h.api.getFilter(),'all');assert.equal(h.requestedAssets(),0);
  }
});
test('bulk cancellation and native Escape keep selection, values, and opener focus',async()=>{
  for(const cancel of ['#confirmCancel','#confirmClose','escape']) {
    const h=selectedBulkApp(),before=JSON.stringify(h.api.getImages()),pending=h.$('#bulkApplyButton').click();
    if(cancel==='escape')h.$('#confirmDialog').dispatch('cancel',{preventDefault:noop});else h.$(cancel).click();await pending;
    assertFocus(h,h.$('#bulkApplyButton'));assert.equal(h.$('#bulkApplyButton').disabled,false);
    assert.equal(h.$('#selectionCount').textContent,'2 selected');assert.equal(h.$('#bulkCategorySelect').value,'document');assert.equal(JSON.stringify(h.api.getImages()),before);
  }
});
test('bulk completion preserves newer modal focus, valid input focus, and unavailable fallback controls',async()=>{
  for(const next of ['modal','modal with body focus','input','disabled fallback','hidden fallback','hidden results panel','removed fallback']) {
    const h=selectedBulkApp(),pending=h.$('#bulkApplyButton').click();h.$('#confirmOk').click();
    let expected=h.document.body;
    if(next.startsWith('modal')){h.$('#helpButton').click();h.$('#closeHelpButton').focus();expected=h.$('#closeHelpButton');if(next==='modal with body focus'){h.document.activeElement=h.document.body;expected=h.document.body}}
    if(next==='input'){h.$('#resultSearchInput').value='keep this';h.$('#resultSearchInput').focus();expected=h.$('#resultSearchInput')}
    if(next==='disabled fallback')h.$('#selectVisibleButton').disabled=true;
    if(next==='hidden fallback')h.$('#selectVisibleButton').hidden=true;
    if(next==='hidden results panel')h.$('#resultContent').parentElement.hidden=true;
    if(next==='removed fallback')h.$('#selectVisibleButton').isConnected=false;
    await pending;assertFocus(h,expected,next);
    if(next==='input')assert.equal(h.$('#resultSearchInput').value,'keep this');
    if(next.startsWith('modal'))assert.equal(h.$('#helpDialog').open,true);
    assert.equal(h.$('#bulkApplyButton').disabled,true);
  }
});
for(const id of ['csvButton','jsonButton']) {
  test(`actual ${id} download closes More and focuses its visible summary`,()=>{
    for(const retainInvalidFocus of [false,true]) {
      const h=selectedBulkApp({retainInvalidFocus}),more=h.$('.export-more');more.open=true;h.$('#'+id).focus();
      h.$('#'+id).click();assert.equal(more.open,false);assertFocus(h,more.querySelector('summary'));
      assert.equal(h.downloads.length,1);assert.equal(h.downloads[0].download,`smart-image-sorter.${id==='csvButton'?'csv':'json'}`);assert.equal(h.requestedAssets(),0);
    }
  });
  test(`actual ${id} download does not steal newer modal or unrelated focus`,()=>{
    for(const retainClosedDetailsRects of [false,true])for(const next of ['modal','modal with body focus','input','disabled fallback','hidden fallback','removed fallback']) {
      const h=selectedBulkApp({retainClosedDetailsRects}),more=h.$('.export-more');more.open=true;h.$('#'+id).focus();let expected=h.document.body;
      h.document.addEventListener('click',event=>{
        if(event.target.tagName!=='A')return;
        if(next.startsWith('modal')){h.$('#helpButton').onclick();h.$('#closeHelpButton').focus();expected=h.$('#closeHelpButton');if(next==='modal with body focus'){h.document.activeElement=h.document.body;expected=h.document.body}}
        if(next==='input'){h.$('#resultSearchInput').focus();expected=h.$('#resultSearchInput')}
        if(next==='disabled fallback')more.querySelector('summary').disabled=true;
        if(next==='hidden fallback')more.hidden=true;
        if(next==='removed fallback')more.querySelector('summary').isConnected=false;
      });
      h.$('#'+id).click();h.finishNativeFocusUpdates();assertFocus(h,expected,next);assert.equal(h.downloads.length,1);
    }
  });
}
test('actual EN/JA language switching localizes the bulk destination accessible name without changing its selection',()=>{
  const h=selectedBulkApp(),select=h.$('#bulkCategorySelect');
  for(const expected of ['Bulk destination','一括変更先','Bulk destination','一括変更先']) {
    assert.equal(select.getAttribute('aria-label'),expected);assert.equal(select.value,'document');assert.equal(h.$('#selectionCount').textContent.startsWith('2'),true);
    h.$('#languageButton').click();
  }
});

test('bulk completion recovers dialog-owned or detached-opener focus after the native close',async()=>{
  for(const next of ['dialog','removed opener']) {
    const h=selectedBulkApp({retainInvalidFocus:true}),pending=h.$('#bulkApplyButton').click();h.$('#confirmOk').click();
    if(next==='dialog')h.document.activeElement=h.$('#confirmOk');else h.$('#bulkApplyButton').isConnected=false;
    await pending;assertFocus(h,h.$('#selectVisibleButton'),next);
  }
});
test('repeated exports and bulk confirmations keep keyboard continuation available',async()=>{
  const h=selectedBulkApp();
  for(let i=0;i<2;i++) {
    h.$('#selectVisibleButton').click();h.$('#bulkApplyButton').focus();const pending=h.$('#bulkApplyButton').click();h.$('#confirmOk').click();await pending;
    assertFocus(h,h.$('#selectVisibleButton'));
    for(const id of ['csvButton','jsonButton']){h.$('.export-more').open=true;h.$('#'+id).focus();h.$('#'+id).click();assertFocus(h,h.$('.export-more').querySelector('summary'))}
  }
  assert.equal(h.downloads.length,4);assert.equal(h.$('#selectionCount').textContent,'0 selected');
});

test('all publishing workflows run Results regressions against the generated standalone HTML',()=>{
  for(const name of ['build-standalone.yml','deploy-pages.yml','preview.yml']) {
    const original=fs.readFileSync(path.join(root,'.github/workflows',name),'utf8');
    for(const newline of ['\n','\r\n']) {
    const yaml=original.replace(/\r?\n/g,newline);
    assert.match(yaml.replace(/\r\n/g,'\n'),/node \.\/tests\/help-dialog\.test\.cjs[^\n]*\n\s+if \(\$LASTEXITCODE -ne 0\)[^\n]*\n\s+\$env:SORTER_HTML = '\.\/dist\/index\.html'\n\s+node --test \.\/tests\/result-workflow\.test\.cjs\n\s+if \(\$LASTEXITCODE -ne 0\) \{ throw "Results workflow regression failed\." \}\n\s+Remove-Item Env:SORTER_HTML/,`${name}: ${JSON.stringify(newline)}`);
    }
  }
});

// Native Chromium QA showed closed More children keep nonzero layout rects;
// focus cleanup can follow the download click rather than the open=false write.
for(const id of ['csvButton','jsonButton']) {
  test(`actual ${id} restores closed-More ownership even while its hidden button retains layout rects`,()=>{
    for(const retainInvalidFocus of [false,true]) {
      const h=selectedBulkApp({retainInvalidFocus,retainClosedDetailsRects:true}),more=h.$('.export-more'),opener=h.$('#'+id);
      more.open=true;opener.focus();opener.click();
      assert.equal(more.open,false);assert.equal(opener.getClientRects().length,1);
      h.finishNativeFocusUpdates();assertFocus(h,more.querySelector('summary'));
      assert.equal(h.downloads.length,1);assert.equal(more.open,false);
    }
  });
}


test('failed images keep their status when retry cannot start',async()=>{
  for(const count of [0,1,2]){
    for(const mode of ['single','all']){
      const img=entry(file(),'failed',{processingError:'decode',processingErrorDetail:'bad image'});
      let attempts=0;
      const {ctx}=harness({
        images:[img],activeCategoryDefs:()=>categoryDefs.slice(0,count),
        runClassification:async()=>{attempts++}
      },['canSortImages','clearProcessingFailure','retryFailedImage','retryFailedImages']);
      if(mode==='single')await ctx.retryFailedImage(img);
      else await ctx.retryFailedImages();
      assert.equal(img.processingError,count<2?'decode':null,mode+' '+count);
      assert.equal(img.processingErrorDetail,count<2?'bad image':'');
      assert.equal(attempts,count<2?0:1);
    }
  }
});

test('restored manual destinations survive a sorting failure, autosave and successful retry',async()=>{
  const files=[a,b,file({name:'skip.jpg',webkitRelativePath:''})],manual=['scenery','__review__','__excluded__'];
  const records=files.map((f,i)=>legacyRecord(f,'food',{manualCategoryId:manual[i]}));
  const storage=new Map();
  const {ctx}=harness({
    workSessionPending:{schemaVersion:1,categoryKeys:['food','scenery'],records},
    localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)},
    innerWidth:1200,loadModels:async()=>({}),getTextTermEmbeddings:async()=>({}),
    getImageEmbedding:async()=>{throw Error('decode failed')},
    rankFromEmbedding:()=>[{categoryId:'food',prob:.9}],language:'en',
    updateRuntime:noop,console:{warn:noop,error:console.error}
  },['invalidateText','activeCategoryEntries','setClassificationControlsBusy','assertClassificationActive','runClassification',
    'processingErrorFromException','clearProcessingFailure','canSortImages','retryFailedImages','makeWorkSession','scoreForSession',
    'scheduleWorkSessionSave','writeLocalWorkSession','readLocalWorkSession','beginWorkSessionRestore']);
  ctx.addFiles(files);
  assert.ok(ctx.images.every(x=>x.scores&&x.restoredFromSession));
  ctx.invalidateText(); // A category change invalidates scores restored without image features.
  await ctx.runClassification();
  assert.ok(ctx.images.every(x=>x.processingError==='decode'&&!x.scores&&!x.autoCategoryId&&!x.embedding));
  assert.deepEqual(ctx.images.map(x=>x.manualCategoryId),manual);
  assert.equal(ctx.zipPlan().length,0);
  const saved=ctx.readLocalWorkSession();
  assert.ok(saved.records.every(r=>r.processingError==='decode'));
  assert.deepEqual(saved.records.map(r=>r.manualCategoryId),manual);
  ctx.images=[];
  ctx.beginWorkSessionRestore(saved);ctx.addFiles(files);
  ctx.getImageEmbedding=async()=>({vector:[1]});
  await ctx.retryFailedImages();
  assert.ok(ctx.images.every(x=>!x.processingError&&x.autoCategoryId==='food'));
  assert.deepEqual(ctx.images.map(ctx.effectiveCategory),manual);
  assert.deepEqual(ctx.readLocalWorkSession().records.map(r=>r.manualCategoryId),manual);
  assert.deepEqual(Array.from(ctx.zipPlan().flat(),x=>x.path),['scenery/photo.png','__review__/photo.png']);
});

test('cancelling the final image prevents classification commit and a second run',async()=>{
  let resolveEmbedding,loads=0,rankingCalls=0;
  const waiting=new Promise(resolve=>{resolveEmbedding=resolve});
  const img=entry(file(),'last');
  const h=harness({
    images:[img],DOMException,innerWidth:1200,
    loadModels:async()=>{loads++;return{}},
    getTextTermEmbeddings:async()=>({}),
    getImageEmbedding:()=>waiting,
    rankFromEmbedding:()=>{rankingCalls++;return[{categoryId:'food',prob:.9}]},
    activeCategoryEntries:()=>[{id:'food',label:'Food'},{id:'scenery',label:'Scenery'}],
    reviewStateForRanking:()=>({review:false,reason:''}),
    clearProcessingFailure:noop,updateRuntime:noop,switchMobile:noop,
  },['setClassificationControlsBusy','assertClassificationActive','runClassification']);
  const processing=h.ctx.runClassification();
  await Promise.resolve();await Promise.resolve();await Promise.resolve();
  assert.equal(h.ctx.classificationRunning,true);
  assert.equal(h.$('#fileFallbackButton').disabled,true);
  assert.equal(h.$('#fileFallbackInput').disabled,true);
  await h.ctx.runClassification();
  assert.equal(loads,1,'a second run must not load or classify concurrently');
  assert.equal(h.ctx.addFiles([file({name:'new.png'})]),undefined);
  assert.equal(h.ctx.images.length,1,'intake must be blocked during a run');
  h.ctx.classificationCancelRequested=true;
  resolveEmbedding({vector:[1,0],cached:false});
  await processing;
  assert.equal(img.scores,null,'the final image must not be committed after cancel');
  assert.equal(rankingCalls,0);
  assert.equal(h.ctx.classificationRunning,false);
  assert.equal(h.$('#strictnessSelect').disabled,false);
  assert.equal(h.$('#fileFallbackButton').disabled,false);
  assert.equal(h.$('#fileFallbackInput').disabled,false);
  assert.ok(h.messages.some(m=>m.startsWith('cancelled')));
});

test('category checkboxes cannot change while classification is active',()=>{
  const h=harness({classificationRunning:true},['renderCategoryChip']);
  const category={key:'food',ja:'食べ物',en:'Food',descriptionJa:'',descriptionEn:'',selected:true};
  const target=element();
  h.ctx.catalogLabel=()=> 'Food';h.ctx.catalogDescription=()=> '';
  h.ctx.renderCategoryChip(category,target);
  const cb=target.children[0].children[0];
  assert.equal(cb.disabled,true);
  cb.checked=false;cb.onchange();
  assert.equal(category.selected,true);
  assert.equal(cb.checked,true);
});

test('partial restoration includes unmatched records in work saves and autosave',()=>{
  const saved=new Map();
  const first=classified(a,'restored'),pending=legacyRecord(b,'scenery');
  const session={schemaVersion:1,categoryKeys:['food','scenery'],records:[legacyRecord(a),pending]};
  const h=harness({
    images:[first],workSessionPending:session,workSessionRestoredRecordIndexes:new Set([0]),
    localStorage:{getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)},
    WORK_SESSION_STORAGE_KEY:'work-data',
  },['scoreForSession','makeWorkSession','writeLocalWorkSession']);
  const work=h.ctx.makeWorkSession();
  assert.equal(work.records.length,2);
  assert.equal(work.records[0].name,first.file.name);
  assert.equal(work.records[1].path,pending.path);
  h.ctx.writeLocalWorkSession();
  const persisted=JSON.parse(saved.get('work-data'));
  assert.equal(persisted.records.length,2);
  assert.equal(persisted.records[1].path,pending.path);
});

test('work JSON replacement can be cancelled, and accepted replacement backs up prior work',async()=>{
  const saved=new Map(),current=classified(a,'current');
  const incoming={schemaVersion:1,categoryKeys:['food','scenery'],records:[legacyRecord(b)]};
  let allowed=false,restored=null;
  const h=harness({
    images:[current],classificationRunning:false,
    localStorage:{getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)},
    WORK_SESSION_BACKUP_KEY:'backup',WORK_SESSION_STORAGE_KEY:'current',
    confirmBox:async()=>allowed,beginWorkSessionRestore:session=>{restored=session},
  },['scoreForSession','makeWorkSession','readLocalWorkSession','readWorkSessionBackup','requestWorkSessionRestore']);
  assert.equal(await h.ctx.requestWorkSessionRestore(incoming),false);
  assert.equal(saved.size,0);
  allowed=true;
  assert.equal(await h.ctx.requestWorkSessionRestore(incoming),true);
  assert.equal(restored,incoming);
  const backup=JSON.parse(saved.get('backup'));
  assert.equal(backup.records[0].name,current.file.name);
  assert.equal(JSON.parse(saved.get('current')).records[0].path,b.webkitRelativePath);
  assert.equal(h.ctx.readWorkSessionBackup().records.length,1);
});

test('ZIP freezes category destinations and ignores repeated save clicks',async()=>{
  let resume;
  const gate=new Promise(resolve=>{resume=resolve});
  const bytes=Uint8Array.from([1,2,3]);
  const first=classified(file({name:'one.png',size:3,arrayBuffer:async()=>{await gate;return bytes.buffer}}),'one');
  const second=classified(file({name:'two.png',size:3,arrayBuffer:async()=>bytes.buffer}),'two');
  const downloads=[];
  const h=harness({
    images:[first,second],categoryLabel:id=>id==='food'?'Food':'Other',
    downloadBlob:(blob,name)=>downloads.push({blob,name}),
  });
  const start=html.indexOf('const crcTable='),end=html.indexOf('const ACCURACY_TEST_CATEGORIES=',start);
  assert.ok(start>=0&&end>start);
  vm.runInContext(html.slice(start,end),h.ctx);
  const running=h.ctx.saveZip();
  assert.equal(h.ctx.zipBuilding,false,'lexical zipBuilding is scoped to the app');
  await h.ctx.saveZip();
  second.manualCategoryId='scenery';
  h.ctx.categoryLabel=()=> 'After language switch';
  resume();await running;
  assert.equal(downloads.length,1);
  const buf=Buffer.from(await downloads[0].blob.arrayBuffer()),paths=[];
  let offset=0;
  while(buf.readUInt32LE(offset)===0x04034b50){
    const len=buf.readUInt32LE(offset+18),nameLen=buf.readUInt16LE(offset+26),extra=buf.readUInt16LE(offset+28);
    paths.push(buf.subarray(offset+30,offset+30+nameLen).toString());
    offset+=30+nameLen+extra+len;
  }
  assert.deepEqual(paths,['Food/one.png','Food/two.png']);
  assert.equal(h.$('#zipButton').disabled,false);
});


test('a decoder rejection after cancellation is not recorded as a failed image',async()=>{
  let rejectEmbedding;
  const waiting=new Promise((resolve,reject)=>{rejectEmbedding=reject});
  let markStarted;const started=new Promise(resolve=>{markStarted=resolve});
  const img=entry(file(),'last');
  const h=harness({
    images:[img],DOMException,innerWidth:1200,
    loadModels:async()=>({}),getTextTermEmbeddings:async()=>({}),
    getImageEmbedding:()=>{markStarted();return waiting}, 
    activeCategoryEntries:()=>[{id:'food',label:'Food'},{id:'scenery',label:'Scenery'}],
    updateRuntime:noop,switchMobile:noop,
  },['setClassificationControlsBusy','assertClassificationActive','runClassification']);
  const processing=h.ctx.runClassification();
  await started;
  h.ctx.classificationCancelRequested=true;
  rejectEmbedding(new Error('decode failed'));
  await processing;
  assert.equal(img.scores,null);
  assert.equal(img.processingError,undefined);
  assert.equal(h.ctx.classificationRunning,false);
  assert.ok(h.messages.some(m=>m.startsWith('cancelled')));
});


test('malformed work JSON is rejected before replacement or partial mutation',async()=>{
  const stored=new Map(),current=classified(a,'original');
  const h=harness({images:[current],localStorage:{getItem:key=>stored.get(key)||null,setItem:(key,val)=>stored.set(key,val)},
    WORK_SESSION_STORAGE_KEY:'live',WORK_SESSION_BACKUP_KEY:'backup',beginWorkSessionRestore:()=>{throw Error('unexpected restore')}},
    ['scoreForSession','makeWorkSession','readLocalWorkSession','readWorkSessionBackup','requestWorkSessionRestore']);
  for(const broken of [
    {...legacyRecord(a),scores:[null]},
    {...legacyRecord(a),scores:[{categoryId:'food',prob:Infinity}]},
    {...legacyRecord(a),scores:[{categoryId:'food',prob:2,similarity:0}]},
    {...legacyRecord(a),scores:[{categoryId:'food',prob:.5,similarity:'bad'}]},
    {...legacyRecord(a),size:'1024'}
  ]){
    const data={schemaVersion:1,categoryKeys:['food','scenery'],records:[broken]};
    assert.equal(h.ctx.isValidWorkSession(data),false);
    assert.equal(await h.ctx.requestWorkSessionRestore(data),false);
    assert.equal(stored.size,0);
    assert.equal(current.manualCategoryId,null);
  }
});

test('partial restore never revives a disabled category or overwrites the currently selected category set',()=>{
  const defs=categoryDefs.map(c=>({...c,selected:['food','scenery'].includes(c.key)}));
  const active=()=>defs.filter(d=>d.selected);
  const stale=legacyRecord(a,'animal',{manualCategoryId:'animal'});
  const image=entry(a,'i');
  const h=harness({FIXED_CATEGORY_CATALOG:defs,images:[image],workSessionPending:{schemaVersion:1,categoryKeys:['food','animal'],records:[stale]},
    findCategoryDef:key=>defs.find(c=>c.key===key)||null,activeCategoryDefs:active,
    reviewStateForRanking:()=>({review:false,reason:''})});
  assert.equal(h.ctx.categoryKeysMatch(['food','animal']),false);
  assert.equal(h.ctx.restoreMatchingWorkRecords(),1);
  assert.equal(image.scores,null);
  assert.equal(image.autoCategoryId,null);
  assert.equal(image.manualCategoryId,null);
  assert.deepEqual(defs.filter(d=>d.selected).map(d=>d.key),['food','scenery']);
});

test('partial restore autosave does not reintroduce stale score labels after changing categories',()=>{
  const saved=new Map();
  const defs=categoryDefs.map(c=>({...c,selected:['food','scenery'].includes(c.key)}));
  const pending=legacyRecord(b,'animal',{autoCategoryId:'animal',manualCategoryId:'animal'});
  const h=harness({images:[entry(a,'current')],workSessionPending:{schemaVersion:1,categoryKeys:['food','animal'],records:[pending]},
    FIXED_CATEGORY_CATALOG:defs,findCategoryDef:key=>defs.find(c=>c.key===key)||null,activeCategoryDefs:()=>defs.filter(d=>d.selected),
    localStorage:{getItem:key=>saved.get(key)||null,setItem:(key,val)=>saved.set(key,val)},WORK_SESSION_STORAGE_KEY:'session'},
    ['scoreForSession','makeWorkSession','writeLocalWorkSession']);
  h.ctx.writeLocalWorkSession();
  const work=JSON.parse(saved.get('session'));
  assert.deepEqual(work.categoryKeys,['food','scenery']);
  assert.equal(work.records.length,2);
  assert.equal(work.records[1].scores,null);
  assert.equal(work.records[1].autoCategoryId,null);
  assert.equal(work.records[1].manualCategoryId,null);
});

test('partial restore recalculates Needs Review from current strictness rather than saved flags',()=>{
  const image=entry(a,'i');
  const saved=legacyRecord(a,'food',{manualCategoryId:null,review:false,scores:[{categoryId:'food',prob:.55,similarity:.45},{categoryId:'scenery',prob:.25,similarity:.3}]});
  const h=harness({images:[image],workSessionPending:{schemaVersion:1,categoryKeys:['food','scenery'],records:[saved]},
    reviewStateForRanking:scores=>({review:scores[0].prob<.64,reason:'reviewLow'})});
  assert.equal(h.ctx.restoreMatchingWorkRecords(),1);
  assert.equal(image.review,true);
  assert.equal(image.reviewReason,'reviewLow');
});

test('autosave quota failure reports an error and later success clears it',()=>{
  let fail=true,updates=0;const saved=new Map();
  const h=harness({images:[classified(a,'a')],updateWorkSessionUi:()=>{updates++},
    localStorage:{getItem:key=>saved.get(key)||null,setItem:(key,val)=>{if(fail)throw Error('QuotaExceededError');saved.set(key,val)}},
    WORK_SESSION_STORAGE_KEY:'session'},['scoreForSession','makeWorkSession','writeLocalWorkSession']);
  h.ctx.writeLocalWorkSession();
  assert.equal(h.ctx.workSessionSaveFailed,true);
  assert.ok(h.messages.some(m=>m.startsWith('workSessionSaveFailed')));
  fail=false;h.ctx.writeLocalWorkSession();
  assert.equal(h.ctx.workSessionSaveFailed,false);
  assert.equal(updates,2);
  assert.ok(saved.has('session'));
});

test('deleting all work data removes both autosave and the recovery backup after confirmation',async()=>{
  const stored=new Map([['main','current'],['backup','old']]);let allow=false;
  const h=harness({images:[],WORK_SESSION_STORAGE_KEY:'main',WORK_SESSION_BACKUP_KEY:'backup',workSessionKnownRaw:'current',
    localStorage:{getItem:k=>stored.get(k)??null,removeItem:k=>stored.delete(k)},confirmBox:async()=>allow,
    updateWorkSessionUi:()=>{}},['deleteLocalWorkSession','confirmWorkSessionDeletion','deleteAllWorkSessions']);
  await h.ctx.deleteAllWorkSessions();
  assert.equal(stored.size,2);
  allow=true;await h.ctx.deleteAllWorkSessions();
  assert.equal(stored.size,0);
  assert.ok(h.messages.some(m=>m.startsWith('workSessionDeletedAll')));
});

test('ZIP sanitization preserves extensions and complete Unicode characters',()=>{
  const h=harness();const start=html.indexOf('const crcTable='),end=html.indexOf('const ACCURACY_TEST_CATEGORIES=',start);vm.runInContext(html.slice(start,end),h.ctx);
  const long='a'.repeat(98)+'.jpg',emoji='🏞️'.repeat(45)+'.webp',used=new Set();
  assert.equal(h.ctx.zipName(long,true).endsWith('.jpg'),true);
  assert.equal(h.ctx.zipName(emoji,true).endsWith('.webp'),true);
  assert.equal(h.ctx.zipName(emoji,true).includes('\uFFFD'),false);
  const p1=h.ctx.reserveUniqueZipPath('Album',long,used),p2=h.ctx.reserveUniqueZipPath('Album',long,used);
  assert.notEqual(p1,p2);
  assert.equal(p1.endsWith('.jpg'),true);
  assert.equal(p2.endsWith('.jpg'),true);
  assert.ok(Array.from(p2.split('/')[1]).length<=100);
});

test('ZIP escapes Windows device names before extensions and resolves resulting collisions',async()=>{
  const cases=[
    ['CON.jpg','CON_.jpg'],['con_.JPG','con__2.JPG'],['nul.webp','nul_.webp'],
    ['COM1.jpg','COM1_.jpg'],['LPT9.jpeg','LPT9_.jpeg'],['Aux.backup.png','Aux_.backup.png'],
    ['prn .png','prn_.png'],['COM¹.png','COM¹_.png'],['conifer.jpg','conifer.jpg'],['com10.png','com10.png']
  ];
  const images=cases.map(([name])=>classified(new File(['x'],name),name));
  let zip;
  const h=loadZip(harness({images,categoryLabel:()=> 'NUL.photos',downloadBlob:blob=>{zip=blob}}));
  assert.equal(h.ctx.zipName('CON'),'CON_');
  await h.ctx.saveZip();
  assert.deepEqual(await zipPaths(zip),cases.map(([,name])=>'NUL_.photos/'+name));
});

test('ZIP uses streamed Blob bytes instead of whole-file arrayBuffer copies',async()=>{
  const bytes=Uint8Array.from([11,22,33,44,55]);
  const f=new Blob([bytes]);Object.assign(f,{name:'raw.webp',lastModified:1700000000000});
  f.arrayBuffer=()=>{throw new Error('whole-file arrayBuffer should not be called')};
  const downloads=[];
  const h=harness({images:[classified(f,'stream')],downloadBlob:(blob,name)=>downloads.push({blob,name})});
  const start=html.indexOf('const crcTable='),end=html.indexOf('const ACCURACY_TEST_CATEGORIES=',start);
  vm.runInContext(html.slice(start,end),h.ctx);
  await h.ctx.saveZip();
  assert.equal(downloads.length,1);
  const data=Buffer.from(await downloads[0].blob.arrayBuffer());
  const n=data.readUInt16LE(26),offset=30+n;
  assert.deepEqual(data.subarray(offset,offset+bytes.length),Buffer.from(bytes));
  assert.equal(data.readUInt32LE(14),h.ctx.crc32(bytes));
});

test('exportRows translates both category and ranked suggestions on every language render',()=>{
  const src=classified(a,'a',{scores:[{categoryId:'food',label:'食べ物',prob:.9,similarity:.4}]});
  const h=harness({images:[src],categoryLabel:key=>key==='food'?'Food':'Other'},['exportRows']);
  const row=h.ctx.exportRows()[0];
  assert.equal(row.category,'Food');
  assert.equal(row.top_matches[0].category,'Food');
  assert.match(sourceFunction('renderImageCard'),/categoryLabel\(top\?\.categoryId\|\|x\.autoCategoryId\)/);
  assert.match(sourceFunction('renderImageCard'),/label\.textContent=categoryLabel\(score\.categoryId\)/);
});

test('bfcache pagehide keeps object URLs for restored pages',()=>{
  assert.match(html,/addEventListener\('pagehide',event=>\{if\(event\.persisted\)return;/);
  assert.match(html,/\$\('#deleteAllWorkSessionsButton'\)\.onclick=deleteAllWorkSessions/);
});

test('embedded asset decoding retains retry source until successful runtime load',()=>{
  assert.match(html,/const stored=b64Bytes\(asset\.base64\);/);
  assert.doesNotMatch(sourceFunction('inflate'),/asset\.base64=''/);
  const model=sourceFunction('loadModelInThread');
  assert.ok(model.indexOf("StandaloneAssets.release('runtime','transformers')")>model.indexOf("modelRuntime={mode:'vision-split'"));
});


test('embedded asset decoding can be retried after a transient inflate failure',async()=>{
  const first=html.indexOf('const blobUrls=new Set()'),last=html.indexOf('const FIXED_CATEGORY_DEFS=',first);
  assert.ok(first>0&&last>first);
  const bundle={dependencies:{runtime:{assets:{model:{base64:'SGk=',compression:'gzip',originalBytes:2}}}}};
  const window={addEventListener:()=>{}};
  const context=vm.createContext({assetBundle:bundle,window,atob:x=>Buffer.from(x,'base64').toString('binary'),Blob,Uint8Array,TextDecoder,
    URL:{createObjectURL:()=>{},revokeObjectURL:noop},images:[],clearAccuracyReviewUrls:noop});
  vm.runInContext(html.slice(first,last),context);
  const assets=window.StandaloneAssets;
  await assert.rejects(assets.bytes('runtime','model'),/cannot expand the embedded gzip assets/);
  assert.equal(bundle.dependencies.runtime.assets.model.base64,'SGk=');
  bundle.dependencies.runtime.assets.model.compression='none';
  const recovered=await assets.bytes('runtime','model');
  assert.deepEqual(Array.from(recovered),[72,105]);
  assets.release('runtime','model');
  assert.equal(bundle.dependencies.runtime.assets.model.base64,'');
});

test('pagehide does not revoke image object URLs when the document enters bfcache',()=>{
  const first=html.indexOf('const blobUrls=new Set()'),last=html.indexOf('const FIXED_CATEGORY_DEFS=',first);
  const handlers=[],revoked=[],window={addEventListener:(name,fn)=>handlers.push({name,fn})};
  const context=vm.createContext({assetBundle:{dependencies:{}},window,atob:()=>'',Blob,Uint8Array,TextDecoder,
    URL:{createObjectURL:()=>{},revokeObjectURL:url=>revoked.push(url)},images:[{url:'blob:photo'}],clearAccuracyReviewUrls:noop});
  vm.runInContext(html.slice(first,last),context);
  const pagehide=handlers.find(h=>h.name==='pagehide').fn;
  pagehide({persisted:true});assert.deepEqual(revoked,[]);
  pagehide({persisted:false});assert.deepEqual(revoked,['blob:photo']);
});


test('a new batch saves a recoverable copy of an existing session before overwriting autosave',()=>{
  const previous={schemaVersion:1,categoryKeys:['food','scenery'],records:[legacyRecord(file({name:'previous.png'}))]};
  const oldRaw=JSON.stringify(previous),stored=new Map([['main',oldRaw]]);
  const h=harness({images:[entry(file({name:'fresh.png'}))],workSessionKnownRaw:oldRaw,
    WORK_SESSION_STORAGE_KEY:'main',WORK_SESSION_BACKUP_KEY:'backup',
    localStorage:{getItem:k=>stored.get(k)??null,setItem:(k,v)=>stored.set(k,v)}},
    ['scoreForSession','makeWorkSession','writeLocalWorkSession']);
  h.ctx.writeLocalWorkSession();
  assert.equal(stored.get('backup'),oldRaw);
  assert.equal(JSON.parse(stored.get('main')).records[0].name,'fresh.png');
  assert.equal(h.ctx.workSessionAutosaveOwned,true);
  h.ctx.images[0].manualCategoryId='food';
  h.ctx.writeLocalWorkSession();
  assert.equal(stored.get('backup'),oldRaw);
});

test('a corrupt autosave does not block a new batch or replace a valid recovery backup',()=>{
  const main='smart-image-sorter.work-session.v1',backup='smart-image-sorter.work-session.backup.v1';
  const previous=JSON.stringify({schemaVersion:1,categoryKeys:['food','scenery'],records:[legacyRecord(b)]});
  for(const raw of ['{not-json','{"schemaVersion":1,"records":[]}','']){
    const saved=new Map([[main,raw],[backup,previous]]),h=intakeApp(saved);
    assert.equal(h.$('#workSessionRestoreBanner').hidden,true);
    assert.equal(h.$('#clearWorkSessionButton').hidden,false);
    h.pick([a]);h.flush();
    assert.equal(h.$('#workSessionStatus').classList.contains('is-error'),false);
    assert.deepEqual(JSON.parse(saved.get(main)).records.map(r=>r.path),[a.webkitRelativePath]);
    assert.equal(saved.get(backup),previous);
  }
});

test('failure to back up a previous session prevents destructive overwrite',()=>{
  const previous={schemaVersion:1,categoryKeys:['food','scenery'],records:[legacyRecord(a)]};
  const oldRaw=JSON.stringify(previous),stored=new Map([['main',oldRaw]]);
  const h=harness({images:[entry(file({name:'fresh.png'}))],workSessionKnownRaw:oldRaw,
    WORK_SESSION_STORAGE_KEY:'main',WORK_SESSION_BACKUP_KEY:'backup',
    localStorage:{getItem:k=>stored.get(k)??null,setItem:(k,v)=>{if(k==='backup')throw Error('quota');stored.set(k,v)}}},
    ['scoreForSession','makeWorkSession','writeLocalWorkSession']);
  h.ctx.writeLocalWorkSession();
  assert.equal(stored.get('main'),oldRaw);
  assert.equal(h.ctx.workSessionSaveFailed,true);
  assert.ok(h.messages.some(x=>x.startsWith('workSessionSaveFailed')));
});

test('stale tab cannot overwrite a different tab saved work',()=>{
  const original={schemaVersion:1,categoryKeys:['food','scenery'],records:[legacyRecord(a)]};
  const newer={schemaVersion:1,categoryKeys:['food','scenery'],records:[legacyRecord(b)]};
  const oldRaw=JSON.stringify(original),newRaw=JSON.stringify(newer),stored=new Map([['main',newRaw]]);
  const h=harness({images:[entry(file({name:'fresh.png'}))],workSessionKnownRaw:oldRaw,
    WORK_SESSION_STORAGE_KEY:'main',WORK_SESSION_BACKUP_KEY:'backup',
    localStorage:{getItem:k=>stored.get(k)??null,setItem:(k,v)=>stored.set(k,v)}},
    ['scoreForSession','makeWorkSession','writeLocalWorkSession']);
  h.ctx.writeLocalWorkSession();
  assert.equal(stored.get('main'),newRaw);
  assert.equal(stored.has('backup'),false);
  assert.equal(h.ctx.workSessionSaveConflict,true);
  assert.ok(h.messages.some(x=>x.startsWith('workSessionConflict')));
  assert.match(html,/addEventListener\('storage',event=>/);
});

test('a partially restored 1000-record session plus new intake stays valid on reload',()=>{
  const pending=Array.from({length:1000},(_,i)=>legacyRecord(file({name:'saved-'+i+'.png',size:i+1})));
  const h=harness({images:[entry(a)],workSessionPending:{schemaVersion:1,categoryKeys:['food','scenery'],records:pending}},
    ['scoreForSession','makeWorkSession']);
  const session=h.ctx.makeWorkSession();
  assert.equal(session.records.length,1001);
  assert.equal(h.ctx.isValidWorkSession(session),true);
});

test('a too-large autosave is rejected before persisting an un-restorable session',()=>{
  const pending=Array.from({length:5000},(_,i)=>legacyRecord(file({name:'saved-'+i+'.png',size:i+1})));
  const stored=new Map([['main','previous']]);
  const h=harness({images:[entry(a)],workSessionPending:{schemaVersion:1,categoryKeys:['food','scenery'],records:pending},
    workSessionKnownRaw:'previous',workSessionAutosaveOwned:true,WORK_SESSION_STORAGE_KEY:'main',
    localStorage:{getItem:k=>stored.get(k)??null,setItem:(k,v)=>stored.set(k,v)}},
    ['scoreForSession','makeWorkSession','writeLocalWorkSession']);
  h.ctx.writeLocalWorkSession();
  assert.equal(stored.get('main'),'previous');
  assert.equal(h.ctx.workSessionSaveFailed,true);
  assert.ok(h.messages.some(x=>x.startsWith('workSessionSaveFailed')));
});

test('CSV export treats formula-looking filenames and error text as data',()=>{
  const h=harness({},['csvEscape']);
  for(const x of ['=HYPERLINK("https://example.com","x").png','+SUM(1,1).png','-1+1.png','@CMD.png','\t=2+2.png','  =2+2.png']){
    const escaped=h.ctx.csvEscape(x);
    assert.ok(escaped.startsWith("'")||escaped.startsWith('"\''),escaped);
  }
  assert.equal(h.ctx.csvEscape('normal.png'),'normal.png');
  assert.equal(h.ctx.csvEscape('photo,one.png'),'"photo,one.png"');
  assert.equal(h.ctx.csvEscape('a"b.png'),'"a""b.png"');
});

test('failed session deletion does not claim success and preserves recovery tracking',()=>{
  const h=harness({workSessionKnownRaw:'original',WORK_SESSION_STORAGE_KEY:'main',
    localStorage:{getItem:()=> 'original',removeItem:()=>{throw Error('denied')}},
    workSessionPending:{records:[]}},['deleteLocalWorkSession']);
  assert.equal(h.ctx.deleteLocalWorkSession(),false);
  assert.equal(h.ctx.workSessionKnownRaw,'original');
  assert.ok(!h.messages.some(x=>x.startsWith('workSessionDeleted')));
  assert.ok(h.messages.some(x=>x.startsWith('workSessionDeleteFailed')));
});

test('model load retry revokes newly allocated WASM and MJS object URLs after failure',async()=>{
  let next=0;
  const active=new Set(),freed=[];
  const hf={env:{backends:{onnx:{wasm:{}}}},AutoProcessor:{from_pretrained:async()=>({})},CLIPVisionModelWithProjection:{from_pretrained:async()=>{throw Error('Temporary ONNX init failure')}},RawImage:{}};
  const ctx=vm.createContext({modelRuntime:null,modelPromise:null,runtimeMode:'none',modelLoadMs:0,
    StandaloneAssets:{has:()=>true,importModule:async()=>hf,blobUrl:async()=>{const url='blob:model-'+(++next);active.add(url);return url},
      revokeBlobUrl:url=>{active.delete(url);freed.push(url)},release:noop},
    BUILD_MANIFEST:{runtimeMode:'vision-split',dtype:'q8'},tr:x=>x,updateRuntime:noop,installEmbeddedFetch:async()=>{},performance:{now:()=>0},
    $:()=>({}),currentModelLabel:()=>'',console});
  vm.runInContext(sourceFunction('loadModelInThread'),ctx);
  for(let i=0;i<3;i++)await assert.rejects(ctx.loadModelInThread(),/Temporary ONNX init failure/);
  assert.equal(next,6);
  assert.deepEqual(Array.from(active),[]);
  assert.equal(freed.length,6);
});

test('accuracy dataset cannot switch during an asynchronous run and updates can resume after it finishes',async()=>{
  const oldFile=file({name:'old.png'}),newFile=file({name:'new.png'}),messages=[];
  const elements=new Map(),$=key=>{if(!elements.has(key))elements.set(key,{disabled:false,hidden:true,style:{},textContent:'',replaceChildren:noop});return elements.get(key)};
  let startInference,finishInference,report=null;
  const started=new Promise(r=>startInference=r),inference=new Promise(r=>finishInference=r);
  const ctx=vm.createContext({assetBundle:{},$,$$:()=>[],accuracyFiles:[oldFile],accuracyRunning:false,benchmarkRunning:false,
    accuracyCancelRequested:false,accuracyLastReport:null,accuracyReportStale:false,accuracyPredictionCache:new Map(),
    accepted:/\.png$/i,accuracyDatasetInfo:()=>({valid:1,total:1,complete:true}),loadModels:async()=>({}),accuracyTextBundle:async()=>({}),
    computeImageEmbedding:async()=>{startInference();await inference;return[1,0]},
    accuracyReviewKey:f=>f.name,accuracyOriginalExpectedForFile:()=> 'food',accuracyExpectedForFile:()=> 'food',accuracyFilePath:f=>f.name,
    accuracyDecisionForFile:()=>null,accuracyRanking:()=>[{key:'food',score:.9}],accuracyReviewState:()=>({review:false,reason:''}),
    buildAccuracyReport:rows=>({rows}),renderAccuracyReport:r=>{report=r},updateAccuracyDatasetSummary:noop,renderAccuracyReview:noop,
    toast:m=>messages.push(m),tr:x=>x,performance:{now:()=>0},URL:{createObjectURL:f=>'blob:'+f.name,revokeObjectURL:noop},console});
  $('#accuracyReviewPanel').hidden=true;
  vm.runInContext([sourceFunction('setAccuracyInputsBusy'),sourceFunction('setAccuracyFiles'),sourceFunction('runAccuracyTest')].join('\n'),ctx);
  const running=ctx.runAccuracyTest();await started;
  ctx.setAccuracyFiles([newFile]);
  assert.equal(ctx.accuracyFiles[0].name,'old.png');
  assert.equal($('#accuracyChooseButton').disabled,true);
  assert.ok(messages.includes('accuracyBusy'));
  finishInference();await running;
  assert.equal(report.rows[0].file,'old.png');
  assert.equal(ctx.accuracyRunning,false);
  assert.equal($('#accuracyChooseButton').disabled,false);
  ctx.setAccuracyFiles([newFile]);
  assert.equal(ctx.accuracyFiles[0].name,'new.png');
});

function typeSearch(h,value) {
  const input=h.$('#resultSearchInput');input.value=value;input.oninput({target:input});
}
function summaryCounts(h) {
  return Object.fromEntries(h.$('#summaryRow').children.map(b=>[b.children[0].textContent,Number(b.children[1].textContent)]));
}
test('folder counts and category filters never double-count automatic or manual Needs Review',()=>{
  const images=[...mixed(),classified(file({name:'more.png'}),'manual',{manualCategoryId:'__review__'})];
  const h=viewHarness({images});h.ctx.renderResults();
  const counts=summaryCounts(h);
  assert.equal(counts.Food,1);assert.equal(counts.Scenery,1);assert.equal(counts['review{}'],2);
  assert.deepEqual(ids(h.ctx.resultViewItems('food')),['food']);
  assert.deepEqual(ids(h.ctx.resultViewItems('__review__')),['review','manual']);
  assert.deepEqual(ids(h.ctx.resultViewItems('__failed__')),['failed']);
  assert.equal(h.$('#zipScope').textContent,'zipScopeReview{"count":4,"review":2}');
  images[1].manualCategoryId='scenery';h.ctx.renderResults();
  assert.equal(summaryCounts(h).Scenery,2);assert.deepEqual(ids(h.ctx.resultViewItems('scenery')),['review','scenery']);
});
test('hidden selection includes results beyond the current page and survives language changes',()=>{
  const images=Array.from({length:63},(_,i)=>classified(file({name:'item-'+i+'.png'}),'i'+i));
  const h=bootApp();h.api.setImages(images);h.api.renderResults();h.$('#loadMoreButton').click();
  h.$('#selectVisibleButton').click();typeSearch(h,'item-');
  assert.equal(h.$('#selectionCount').textContent,'63 selected (3 hidden)');
  h.$('#languageButton').click();assert.equal(h.$('#selectionCount').textContent,'63枚選択（うち3枚は非表示）');
});
for(const id of ['bulkApplyButton','bulkAcceptButton']) {
  test(id+' discloses hidden and overwritten manual choices before editing; cancel is inert, undo restores every choice',async()=>{
    const h=selectedBulkApp(),images=h.api.getImages();
    images[0].manualCategoryId='scenery';images[1].manualCategoryId='__review__';typeSearch(h,'旅行');
    const original=JSON.stringify(h.api.makeWorkSession().records);
    assert.equal(h.$('#selectionCount').textContent,'2 selected (1 hidden)');
    const action=h.$('#'+id);action.focus();
    const cancelled=action.click();assert.equal(h.$('#confirmDialog').open,true);
    assert.match(h.$('#confirmMessage').textContent,/1 hidden/);assert.match(h.$('#confirmMessage').textContent,/2 manual/);
    h.$('#confirmCancel').click();await cancelled;
    assert.equal(JSON.stringify(h.api.makeWorkSession().records),original);
    assert.equal(h.$('#undoBulkButton').hidden,true);assertFocus(h,action);
    const pending=action.click();h.$('#confirmOk').click();await pending;
    assert.equal(h.$('#selectionCount').textContent,'0 selected');
    const target=id==='bulkAcceptButton'?'food':'document';
    assert.deepEqual(images.map(x=>x.manualCategoryId),[target,target]);
    assert.equal(h.$('#undoBulkButton').hidden,false);
    typeSearch(h,'Dinner');h.$('#languageButton').click();h.$('#undoBulkButton').click();
    assert.equal(h.api.getQuery(),'Dinner');assert.equal(h.$('#selectionCount').textContent,'2枚選択（うち1枚は非表示）');
    assert.equal(JSON.stringify(h.api.makeWorkSession().records),original);assert.equal(h.$('#undoBulkButton').hidden,true);
  });
}
test('undo restores a bulk edit with its review view, then steps back through individual edits before it',async()=>{
  const h=bootApp(),images=mixed().slice(0,2);h.api.setImages(images);h.api.renderResults();h.$('#reviewFocusButton').click();
  h.$('#selectVisibleButton').click();const pending=h.$('#bulkAcceptButton').click();h.$('#confirmOk').click();await pending;
  assert.equal(h.api.getFilter(),'all');h.$('#undoBulkButton').click();
  assert.equal(h.api.getFilter(),'__review__');assert.equal(h.$('#reviewPositionLabel').textContent,'1 / 1');
  assert.equal(h.$('#selectionCount').textContent,'1 selected');
  const again=h.$('#bulkAcceptButton').click();h.$('#confirmOk').click();await again;
  const card=h.$('#imageGrid').children[1];
  const descendants=x=>[x,...x.children.flatMap(descendants)];
  const select=descendants(card).find(x=>x.tagName==='SELECT');select.value='animal';select.onchange();
  assert.equal(images[1].manualCategoryId,'animal');
  h.$('#undoBulkButton').click();assert.equal(images[1].manualCategoryId,'food','the individual edit is undone first');
  assert.equal(h.$('#undoBulkButton').hidden,false);
  h.$('#undoBulkButton').click();assert.equal(images[1].manualCategoryId,null);
  assert.equal(h.$('#undoBulkButton').hidden,true);
});
test('one-at-a-time review follows search, moves forward, restores prior flags and keeps hidden reviews intact',()=>{
  const images=['yes-a','hidden','yes-b'].map(id=>classified(file({name:id+'.png',webkitRelativePath:''}),id,{
    review:true,url:'blob:'+id,scores:[{categoryId:'food',prob:.49},{categoryId:'animal',prob:.42}]
  }));
  images[0].manualCategoryId='__review__';
  const h=bootApp();h.api.setImages(images);h.api.renderResults();typeSearch(h,'yes-');
  const open=h.$('#singleReviewButton');open.focus();open.click();
  assert.equal(h.$('#singleReviewDialog').open,true);assert.equal(h.$('#singleReviewImage').src,'blob:yes-a');
  h.$('#singleNext').click();assert.equal(h.$('#singleReviewImage').src,'blob:yes-b');
  h.$('#singlePrevious').click();assert.equal(h.$('#singleReviewImage').src,'blob:yes-a');
  h.$('#singleChoices').children[1].click();assert.equal(images[0].manualCategoryId,'animal');
  assert.equal(h.$('#singleReviewImage').src,'blob:yes-b');
  h.$('#singleUndo').click();assert.equal(images[0].manualCategoryId,'__review__');assert.equal(h.$('#singleReviewImage').src,'blob:yes-a');
  h.$('#singleChoices').children[0].click();
  h.$('#singleCategory').value='document';h.$('#singleCategory').onchange();h.$('#singleApply').click();
  assert.equal(h.$('#singleComplete').hidden,false);assert.equal(images[1].manualCategoryId,null);
  assert.deepEqual(Array.from(h.api.makeWorkSession().records,r=>r.manualCategoryId),['food',null,'document']);
  assert.match(h.$('#singleComplete').textContent,/matching/i);
  h.$('#singleClose').click();assert.equal(h.$('#singleReviewDialog').open,false);assert.equal(h.api.getFilter(),'all');
  assert.equal(h.$('#singleReviewButton').disabled,true);assert.equal(h.$('#imageGrid').children.length,2);
  assert.equal(h.$('#sortingReviewCount').textContent,1);assert.equal(h.requestedAssets(),0);
});
test('one-at-a-time review can undo the final decision and returns focus to the grid entry on close',()=>{
  const h=bootApp(),images=[mixed()[1]];h.api.setImages(images);h.api.renderResults();
  h.$('#singleReviewButton').focus();h.$('#singleReviewButton').click();
  assert.equal(h.$('#singleNext').disabled,true);
  h.$('#singleChoices').children[0].click();assert.equal(h.$('#singleComplete').hidden,false);
  h.$('#singleUndo').click();assert.equal(images[0].manualCategoryId,null);assert.equal(h.$('#singleComplete').hidden,true);
  h.$('#singleClose').click();assertFocus(h,h.$('#singleReviewButton'));assert.equal(h.$('#sortingReviewCount').textContent,1);
});
test('restored rankings keep only active destinations, leaving an all-inactive ranking pending without losing a valid override',()=>{
  const inactive=legacyRecord(a,'animal',{manualCategoryId:'scenery'});
  const mixed=legacyRecord(b,'animal',{manualCategoryId:null,scores:[{categoryId:'animal',prob:.8},{categoryId:'food',prob:.2}]});
  const {ctx}=restore([inactive,mixed],[a,b]);
  assert.equal(ctx.images[0].scores,null);assert.equal(ctx.images[0].autoCategoryId,null);
  assert.equal(ctx.images[0].manualCategoryId,'scenery');
  assert.deepEqual(Array.from(ctx.images[1].scores,x=>x.categoryId),['food']);
  assert.equal(ctx.images[1].autoCategoryId,'food');
  assert.equal(ctx.effectiveCategory(ctx.images[1]),'food');
  assert.equal(ctx.isValidWorkSession({schemaVersion:1,categoryKeys:['food','scenery'],records:[legacyRecord(a,'unknown')]}),false);
});
test('leaving the review filter explicitly is not reversed by a later undo of the last bulk edit',async()=>{
  const h=bootApp(),images=mixed().slice(0,2);images[0].review=true;
  h.api.setImages(images);h.api.renderResults();h.$('#reviewFocusButton').click();
  const checkbox=h.$('#imageGrid').children[0].children[0].children[1].children[0];
  checkbox.checked=true;checkbox.onchange();
  const pending=h.$('#bulkAcceptButton').click();h.$('#confirmOk').click();await pending;
  assert.equal(h.api.getFilter(),'__review__');h.$('#reviewFocusButton').click();assert.equal(h.api.getFilter(),'all');
  h.$('#undoBulkButton').click();assert.equal(h.api.getFilter(),'all');
});

for (const categoryKeys of [[],['food']]) {
  test('autosave and work JSON restore a draft without enabling inference (categories: '+categoryKeys.length+')',async()=>{
    const saved=new Map(),defs=categoryDefs.map(c=>({...c,selected:categoryKeys.includes(c.key)}));
    const manual=categoryKeys[0]||'__review__';
    let exported;
    const {ctx,$}=harness({
      FIXED_CATEGORY_CATALOG:defs,activeCategoryDefs:()=>defs.filter(c=>c.selected),
      images:[entry(a,'current',{manualCategoryId:manual}),entry(b,'bad',{processingError:'decode'})],
      language:'en',renderCategories:noop,downloadBlob:blob=>{exported=blob},
      localStorage:{getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)}
    },['scoreForSession','makeWorkSession','writeLocalWorkSession','readLocalWorkSession','exportWorkSession',
       'applyWorkSessionSettings','activeCategoryEntries','beginWorkSessionRestore','canSortImages','updateClassifyButton']);
    ctx.writeLocalWorkSession();
    const draft=ctx.readLocalWorkSession();
    assert.ok(draft,'autosave must be readable');
    ctx.exportWorkSession();
    const work=JSON.parse(await exported.text());
    assert.equal(ctx.isValidWorkSession(work),true);
    assert.deepEqual(work.categoryKeys,categoryKeys);
    for(const c of defs)c.selected=true;
    ctx.images=[];
    ctx.beginWorkSessionRestore(work);
    ctx.addFiles([a,b]);
    assert.deepEqual(ctx.activeCategoryDefs().map(c=>c.key),categoryKeys);
    assert.equal(ctx.images[0].manualCategoryId,manual);
    assert.equal(ctx.images[1].processingError,'decode');
    assert.equal($('#classifyButton').disabled,true);
    for(const c of defs)c.selected=['food','scenery'].includes(c.key);
    ctx.updateClassifyButton();
    assert.equal($('#classifyButton').disabled,false);
    ctx.workSessionAutosaveOwned=false; // A fresh batch can back up the recovered draft.
    ctx.writeLocalWorkSession();
    assert.equal(ctx.workSessionSaveFailed,false);
    assert.deepEqual(JSON.parse(saved.get('backup')).categoryKeys,categoryKeys);
    assert.deepEqual(ctx.readLocalWorkSession().categoryKeys,['food','scenery']);
  });
}
test('draft validation still rejects unknown or duplicate keys and rankings without two categories',()=>{
  const {ctx}=harness(),record=legacyRecord(a);
  const draft={schemaVersion:1,categoryKeys:['food'],records:[{...record,autoCategoryId:null,scores:null}]};
  for(const categoryKeys of [['unknown'],['food','unknown'],['food','food']]){
    assert.equal(ctx.isValidWorkSession({...draft,categoryKeys}),false);
  }
  assert.equal(ctx.isValidWorkSession({...draft,records:[record]}),false);
  assert.equal(ctx.isValidWorkSession({...draft,categoryKeys:[],records:[record]}),false);
});
test('an explicit review flag survives category edits during a partial restore, including after reload',()=>{
  const pending=legacyRecord(b,'animal',{manualCategoryId:'__review__'});
  const {ctx}=harness({images:[entry(a)],workSessionPending:{schemaVersion:1,categoryKeys:['food','animal'],records:[pending]}},
    ['scoreForSession','makeWorkSession']);
  const work=ctx.makeWorkSession();
  assert.equal(work.records[1].scores,null);
  assert.equal(work.records[1].autoCategoryId,null);
  assert.equal(work.records[1].manualCategoryId,'__review__');
  const resumed=restore(work.records,[a,b]);
  assert.equal(resumed.ctx.images[1].manualCategoryId,'__review__');
});
test('resuming the current autosave keeps a distinct backup; switching and import still back up current work',async()=>{
  const session=f=>({schemaVersion:1,categoryKeys:['food','scenery'],records:[legacyRecord(f)]});
  const current=JSON.stringify(session(a)),other=JSON.stringify(session(b)),saved=new Map([['session',current],['backup',other]]);
  let restored=null;
  const {ctx}=harness({workSessionKnownRaw:current,beginWorkSessionRestore:s=>{restored=s},
    localStorage:{getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)}
  },['readLocalWorkSession','readWorkSessionBackup','requestWorkSessionRestore','writeLocalWorkSession','makeWorkSession','scoreForSession']);
  assert.equal(await ctx.requestWorkSessionRestore(ctx.readLocalWorkSession()),true);
  assert.equal(JSON.stringify(restored),current);
  assert.equal(saved.get('backup'),other);
  ctx.images=[entry(a)];ctx.writeLocalWorkSession();
  assert.equal(saved.get('backup'),other,'the first autosave after resume must not replace the backup either');
  ctx.images=[];
  const active=saved.get('session');
  assert.equal(await ctx.requestWorkSessionRestore(ctx.readWorkSessionBackup()),true);
  assert.equal(saved.get('backup'),active);
  assert.equal(saved.get('session'),other);
  assert.equal(await ctx.requestWorkSessionRestore(session(plain)),true);
  assert.equal(saved.get('backup'),other);
  assert.equal(saved.get('session'),JSON.stringify(session(plain)));
  saved.set('session',current); // Another tab advanced this session.
  assert.equal(await ctx.requestWorkSessionRestore(ctx.readLocalWorkSession()),false);
  assert.equal(ctx.workSessionSaveConflict,true);
  assert.equal(saved.get('backup'),other);
  assert.equal(saved.get('session'),current);
});

test('deletion never clears a session or backup replaced while the dialog is open',async()=>{
  for(const [all,changed] of [[false,'session'],[true,'session'],[true,'backup']]){
    const h=bootApp(),storage=h.ctx.localStorage;
    const mainKey='smart-image-sorter.work-session.v1',backupKey='smart-image-sorter.work-session.backup.v1';
    const value=name=>JSON.stringify({schemaVersion:1,categoryKeys:['food','scenery'],records:[legacyRecord(file({name,webkitRelativePath:''}))]});
    const original=value('current.png'),older=value('previous.png'),next=value('new.png');
    storage.setItem(mainKey,original);storage.setItem(backupKey,older);
    h.ctx.window.onstorage({key:mainKey,newValue:original});
    const request=h.$(all?'#deleteAllWorkSessionsButton':'#clearWorkSessionButton').onclick();
    assert.ok(h.$('#confirmDialog').open);
    storage.setItem(changed==='session'?mainKey:backupKey,next);
    // With an empty page, storage events refresh the known session before the user answers.
    h.ctx.window.onstorage({key:changed==='session'?mainKey:backupKey,newValue:next});
    h.$('#confirmOk').click();await request;
    assert.equal(storage.getItem(mainKey),changed==='session'?next:original);
    assert.equal(storage.getItem(backupKey),changed==='backup'?next:older);
  }
});

test('removing the only loaded failure keeps unmatched decisions during a partial restore and after reload',()=>{
  const saved=JSON.stringify({schemaVersion:1,categoryKeys:['food','scenery'],records:[
    legacyRecord(a,null,{processingError:'decode',scores:null}),legacyRecord(b,'scenery')
  ]});
  const backup=JSON.stringify({schemaVersion:1,categoryKeys:['food','scenery'],records:[legacyRecord(plain)]});
  const storage=new Map([['session',saved],['backup',backup]]);
  const {ctx}=harness({
    workSessionPending:JSON.parse(saved),workSessionKnownRaw:saved,workSessionAutosaveOwned:true,
    localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)}
  },['removeFailedImage','deleteLocalWorkSession','writeLocalWorkSession','makeWorkSession','scoreForSession','readLocalWorkSession']);
  ctx.addFiles([a]);
  assert.equal(ctx.images[0].processingError,'decode');
  ctx.removeFailedImage(ctx.images[0]);
  assert.equal(ctx.images.length,0);
  const remaining=ctx.readLocalWorkSession();
  assert.ok(remaining,'removing a single failed file must not delete the pending session');
  assert.deepEqual(remaining.records.map(r=>r.path),['album/B/photo.png']);
  assert.equal(storage.get('backup'),backup);
  assert.equal(restore(remaining.records,[b]).ctx.images[0].manualCategoryId,'scenery');
  ctx.addFiles([b]);
  assert.equal(ctx.images[0].manualCategoryId,'scenery');
});

test('discarding an unsaved batch never deletes the previous autosave, including after a backup failure',async()=>{
  const saved=JSON.stringify({schemaVersion:1,categoryKeys:['food','scenery'],records:[legacyRecord(b,'scenery')]});
  for(const discard of ['clear','remove'])for(const failedWrite of [false,true]){
    const storage=new Map([['session',saved]]);
    const {ctx}=harness({
      images:[entry(a,'broken',{processingError:'decode'})],workSessionKnownRaw:saved,
      localStorage:{getItem:k=>storage.get(k)??null,setItem:()=>{throw Error('quota')},removeItem:k=>storage.delete(k)}
    },['clearImages','removeFailedImage','deleteLocalWorkSession','writeLocalWorkSession','makeWorkSession','scoreForSession']);
    if(failedWrite){ctx.writeLocalWorkSession();assert.equal(ctx.workSessionSaveFailed,true)}
    if(discard==='clear')await ctx.clearImages();else ctx.removeFailedImage(ctx.images[0]);
    assert.equal(ctx.images.length,0);
    assert.equal(storage.get('session'),saved,discard+' must preserve the unrelated autosave');
  }
});

// localStorage is atomic for a single key, not for the session and backup together.
for(const action of ['import','autosave']){
  for(const failure of ['quota','quota without a backup','session changed','backup changed','backup changed during quota failure']){
    test(action+' preserves recoverable work on a failed replacement: '+failure,async()=>{
      const session=f=>JSON.stringify({schemaVersion:1,categoryKeys:['food','scenery'],records:[legacyRecord(f)]});
      const current=session(a),previous=session(b),other=session(file({name:'other.png',webkitRelativePath:''}));
      const saved=new Map([['session',current]]);
      if(failure!=='quota without a backup')saved.set('backup',previous);
      const originalBackup=saved.get('backup');
      let restored=false,attempted=false;
      const localStorage={
        getItem:k=>saved.get(k)??null,
        removeItem:k=>saved.delete(k),
        setItem(k,v){
          if(k==='session'&&failure.includes('quota')){
            if(failure==='backup changed during quota failure')saved.set('backup',other);
            throw Error('QuotaExceededError');
          }
          saved.set(k,v);
          if(k==='backup'&&!attempted){
            attempted=true;
            if(failure==='session changed')saved.set('session',other);
            if(failure==='backup changed')saved.set('backup',other);
          }
        }
      };
      const {ctx,messages}=harness({localStorage,workSessionKnownRaw:current,console:{warn:noop},
        images:action==='autosave'?[entry(plain)]:[],beginWorkSessionRestore:()=>{restored=true}
      },['readLocalWorkSession','requestWorkSessionRestore','writeLocalWorkSession','makeWorkSession','scoreForSession']);
      if(action==='import')assert.equal(await ctx.requestWorkSessionRestore(JSON.parse(session(plain))),false);
      else ctx.writeLocalWorkSession();
      assert.equal(attempted,true);
      assert.equal(restored,false);
      assert.equal(ctx.workSessionKnownRaw,current);
      assert.equal(ctx.workSessionAutosaveOwned,false);
      assert.equal(saved.get('session'),failure==='session changed'?other:current);
      assert.equal(saved.get('backup'),failure.startsWith('backup changed')?other:originalBackup);
      if(!failure.includes('quota'))assert.equal(ctx.workSessionSaveConflict,true);
      assert.ok(messages.some(m=>/^workSession(BackupFailed|SaveFailed|Conflict)/.test(m)));
    });
  }
}

const descendants=x=>[x,...x.children.flatMap(descendants)];
const cardOf=(h,i)=>h.$('#imageGrid').children[i];
function loadZip(h) {
  const start=html.indexOf('const crcTable='),end=html.indexOf('const ACCURACY_TEST_CATEGORIES=',start);
  vm.runInContext(html.slice(start,end),h.ctx);return h;
}
async function zipPaths(blob) {
  const buf=Buffer.from(await blob.arrayBuffer()),paths=[];let offset=0;
  while(buf.readUInt32LE(offset)===0x04034b50){
    const size=buf.readUInt32LE(offset+18),name=buf.readUInt16LE(offset+26),extra=buf.readUInt16LE(offset+28);
    paths.push(buf.subarray(offset+30,offset+30+name).toString());offset+=30+name+extra+size;
  }
  return paths;
}
test('a batch over the limit is split into mergeable parts, and edits invalidate downloaded parts',async()=>{
  const image=id=>classified(file({name:'same.png',size:3,arrayBuffer:async()=>Uint8Array.from([1,2,3]).buffer}),id);
  const images=[...'abcd'].map(image),downloads=[];images[1].manualCategoryId='__excluded__';
  const h=loadZip(harness({images,ZIP_PART_BYTES:6,downloadBlob:(blob,name)=>downloads.push({blob,name})}));
  h.$('#saveComplete').hidden=true;h.ctx.updateZipUi();
  const parts=()=>h.$('#zipParts').children.slice(1);
  assert.equal(h.$('#zipButton').hidden,true);assert.equal(parts().length,2);
  assert.match(h.$('#zipScope').textContent,/"count":3.*zipExcluded\{"count":1\}/);
  await parts()[0].onclick();
  assert.equal(h.$('#saveComplete').hidden,true,'clearing the batch must not be offered after the first part');
  await parts()[1].onclick();
  assert.equal(h.$('#saveComplete').hidden,false);
  assert.deepEqual(downloads.map(d=>d.name),['smart-image-sorter-1of2.zip','smart-image-sorter-2of2.zip']);
  assert.deepEqual([...await zipPaths(downloads[0].blob),...await zipPaths(downloads[1].blob)],['food/same.png','food/same_2.png','food/same_3.png']);
  assert.match(parts()[0].textContent,/zipPartDone/);
  images[3].manualCategoryId='scenery';h.ctx.updateZipUi();
  assert.ok(parts().every(b=>!b.textContent.includes('zipPartDone')));
});
test('individual edits can be undone one by one and bring back the image in the review view',()=>{
  const h=bootApp(),images=['one','two'].map(id=>classified(file({name:id+'.png'}),id,{review:true}));
  h.api.setImages(images);h.api.renderResults();h.$('#reviewFocusButton').click();
  const accept=()=>descendants(cardOf(h,0)).find(x=>x.className==='button primary').click();
  accept();accept();
  assert.deepEqual(images.map(x=>x.manualCategoryId),['food','food']);assert.equal(h.api.getFilter(),'all');
  h.$('#undoBulkButton').click();
  assert.deepEqual(images.map(x=>x.manualCategoryId),['food',null]);assert.equal(h.api.getFilter(),'__review__');
  const undo=h.$('#toast').children.at(-1);assert.equal(undo.tagName,'BUTTON');undo.click();
  assert.deepEqual(images.map(x=>x.manualCategoryId),[null,null]);assert.equal(h.$('#undoBulkButton').hidden,true);
});
test('removing a category discloses manual decisions, including records waiting for their files',async()=>{
  const def={key:'food',selected:true},target=element(),asked=[];let answer=false,redrawn=0;
  const image=classified(a,'a',{manualCategoryId:'food'});
  const h=harness({images:[image],workSessionPending:{records:[legacyRecord(a),legacyRecord(b)]},workSessionRestoredRecordIndexes:new Set([0]),
    catalogDescription:()=>'',activeCategoryEntries:noop,applyCategoryChange:async()=>{redrawn++},renderSelectedCategories:noop,
    confirmBox:async message=>{asked.push(message);return answer}},['renderCategoryChip']);
  h.ctx.renderCategoryChip(def,target);const box=target.children[0].children[0];
  box.checked=false;await box.onchange();
  assert.match(asked[0],/"count":2/);assert.equal(def.selected,true);assert.equal(box.checked,true);assert.equal(image.manualCategoryId,'food');assert.equal(redrawn,0);
  answer=true;box.checked=false;await box.onchange();
  assert.equal(def.selected,false);assert.equal(image.manualCategoryId,null);
  box.checked=true;await box.onchange();assert.equal(asked.length,2,'nothing to confirm when adding a category');
});
test('dropped folders keep nested picker paths through both directory APIs and report unreadable files',async()=>{
  const handleFile=name=>({kind:'file',name,getFile:async()=>file({name,webkitRelativePath:''})});
  const handleFolder=(name,children)=>({kind:'directory',name,async *values(){yield* children}});
  const entryFile=name=>({name,file:done=>done(file({name,webkitRelativePath:''}))});
  const entryFolder=(name,batches)=>({name,isDirectory:true,createReader:()=>({readEntries:done=>done(batches.shift()||[])})});
  const broken={kind:'file',name:'broken.png',getFile:async()=>{throw new Error('denied')}};
  for(const [folder,handle,failed] of [
    [entryFolder('album',[]),handleFolder('album',[handleFile('1.png'),handleFolder('sub',[handleFile('2.png'),handleFile('Thumbs.db'),broken])]),true],
    [entryFolder('album',[[entryFile('1.png')],[entryFolder('sub',[[entryFile('2.png'),entryFile('Thumbs.db')]])]]),undefined,false]
  ]){
    const h=harness({},['readDroppedFolder','addDropped']);
    await h.ctx.addDropped({items:[
      {kind:'file',webkitGetAsEntry:()=>folder,getAsFileSystemHandle:handle&&(async()=>handle)},
      {kind:'file',webkitGetAsEntry:()=>({isFile:true}),getAsFile:()=>plain},{kind:'string'}
    ]});
    assert.deepEqual(Array.from(h.ctx.images,x=>h.ctx.workFilePath(x.file)),['photo.png','album/1.png','album/sub/2.png']);
    assert.equal(h.messages.some(m=>m.startsWith('dropFolderFailed')),failed);
    assert.ok(h.messages.some(m=>m.startsWith('unsupportedImages')));
  }
});
test('Shift+click extends the selection over the visible cards only',()=>{
  const h=bootApp(),images=Array.from({length:6},(_,i)=>classified(file({name:(i===2?'other':'pick')+i+'.png'}),'i'+i));
  h.api.setImages(images);h.api.renderResults();typeSearch(h,'pick');
  const click=(i,shiftKey,checked=true)=>{const box=descendants(cardOf(h,i)).find(x=>x.type==='checkbox');box.checked=checked;box.onclick({shiftKey});box.onchange()};
  click(0,false);click(3,true);
  assert.equal(h.$('#selectionCount').textContent,'4 selected');
  h.$('#resultSearchClearButton').click();
  assert.equal(descendants(cardOf(h,2)).find(x=>x.type==='checkbox').checked,false);
  click(1,true,false);assert.equal(h.$('#selectionCount').textContent,'1 selected','Shift also clears a range');
});
test('review shortcuts choose, move and undo without acting on a select or a held key',()=>{
  const h=bootApp(),images=['one','two','three'].map(id=>classified(file({name:id+'.png'}),id,{review:true,url:id,scores:[{categoryId:'food',prob:.5},{categoryId:'animal',prob:.4}]}));
  h.api.setImages(images);h.api.renderResults();
  const press=(key,extra={})=>h.document.dispatch('keydown',{key,target:h.document.body,preventDefault:noop,...extra});
  const manual=()=>images.map(x=>x.manualCategoryId);
  press('1');assert.deepEqual(manual(),[null,null,null],'closed dialog');
  h.$('#singleReviewButton').click();
  press('ArrowRight');assert.equal(h.$('#singleReviewImage').src,'two');press('ArrowLeft');
  press('1',{repeat:true});press('1',{ctrlKey:true});press('3');press('1',{target:h.$('#singleCategory')});
  assert.deepEqual(manual(),[null,null,null]);
  press('2');press('1');assert.deepEqual(manual(),['animal','food',null]);
  press('z');press('z',{repeat:true});assert.deepEqual(manual(),['animal',null,null]);
  press('z');assert.deepEqual(manual(),[null,null,null]);assert.equal(h.$('#singleReviewImage').src,'one');
  assert.equal(h.$('#singleUndo').disabled,true);
});
test('viewer undo cannot overwrite a destination that changed after the recorded edit',()=>{
  const h=bootApp(),image=classified(a,'one',{review:true});
  h.api.setImages([image]);h.api.renderResults();h.$('#singleReviewButton').click();
  h.$('#singleChoices').children[0].click();
  assert.equal(image.manualCategoryId,'food');
  image.manualCategoryId='__excluded__';
  h.$('#singleUndo').click();
  assert.equal(image.manualCategoryId,'__excluded__');
  assert.equal(h.$('#singleUndo').disabled,true);
  h.$('#singleClose').click();
  assert.equal(h.$('#undoBulkButton').hidden,true);
});
test('any image opens in the viewer, stays open after a change, and can be excluded and restored',()=>{
  const h=bootApp(),images=['one','two'].map(id=>classified(file({name:id+'.png'}),id,{url:id,scores:[{categoryId:'food',prob:.9},{categoryId:'animal',prob:.05}]}));
  images.splice(1,0,entry(file({name:'bad.png'}),'bad',{processingError:'decode'}));
  h.api.setImages(images);h.api.renderResults();
  descendants(cardOf(h,2)).find(x=>x.className==='image-open').click();
  assert.equal(h.$('#singleReviewImage').src,'two');assert.equal(h.$('#singlePosition').textContent,'2 / 2');
  assert.equal(h.$('#singleChoices').children[0].attributes['aria-pressed'],'true');
  h.$('#singleChoices').children[0].click();assert.equal(images[2].manualCategoryId,null,'choosing the current folder is not an edit');
  h.$('#singleCategory').value='__excluded__';h.$('#singleApply').disabled=false;h.$('#singleApply').click();
  assert.equal(h.$('#singleReviewImage').src,'two');assert.equal(images[2].manualCategoryId,'__excluded__');
  h.$('#singleClose').click();
  assert.equal(summaryCounts(h).Excluded,1);assert.equal(summaryCounts(h).Food,1);assert.equal(h.$('#sortingReadyCount').textContent,1);
  assert.equal(h.$('#zipScope').textContent,'ZIP: all sorted images (1) · 1 excluded');
  const work=h.api.makeWorkSession();
  assert.equal(restore(work.records,[images[2].file]).ctx.images[0].manualCategoryId,'__excluded__');
  h.$('#undoBulkButton').click();assert.equal(images[2].manualCategoryId,null);assert.equal(summaryCounts(h).Excluded,undefined);
});

const unit=(...pairs)=>{const v=Array(512).fill(0);for(const [i,x] of pairs)v[i]=x;const d=Math.hypot(...v);return v.map(x=>x/d)};
const customNames=['normalizeVector','dot','softmax','meanVector','exampleAgreement','makeCustomCategory','rankFromEmbedding'];
test('an example-based category wins only past its threshold, although images always resemble each other more than text',()=>{
  const {ctx}=harness({CUSTOM_CATEGORY_GAIN:20,activeCategoryEntries:()=>[]},customNames);
  const dog=ctx.customCategoryToDef(ctx.makeCustomCategory('My dog',[unit([0,1],[1,.3]),unit([0,1],[2,.3]),unit([0,1],[3,.3])]));
  assert.ok(dog.threshold>.63&&dog.threshold<.96);
  const text=[unit([0,.38],[9,1]),unit([0,.2],[10,1])];
  const bundle={vectors:text,owners:['animal','food'],custom:[dog]},list=['animal','food',dog.key].map(id=>({id,label:id}));
  const top=v=>ctx.rankFromEmbedding(v,bundle,list);
  assert.equal(top(unit([0,1],[4,.3]))[0].categoryId,dog.key);
  // Cosine .55 to the examples is far above every text similarity here, but is ordinary for two unrelated photos.
  const unrelated=unit([0,.55],[20,.83]);
  assert.ok(ctx.dot(unrelated,dog.vector)>ctx.dot(unrelated,text[0]));
  assert.equal(top(unrelated)[0].categoryId,'animal');
  assert.ok(Math.abs(top(unrelated).reduce((sum,x)=>sum+x.prob,0)-1)<1e-9);
  const only=ctx.rankFromEmbedding(unrelated,{vectors:[],owners:[],custom:[dog,{...dog,key:'custom-b',threshold:.9}]},[{id:dog.key,label:''},{id:'custom-b',label:''}]);
  assert.ok(only[0].prob<.52,'a weak match must still need review without built-in categories');
});
test('work data carries example-based categories, replaces older ones and rejects missing or malformed definitions',()=>{
  const defs=categoryDefs.map(c=>({...c,selected:c.key==='food'})),h=harness({FIXED_CATEGORY_CATALOG:defs,CUSTOM_CATEGORY_GAIN:20,
    findCategoryDef:k=>defs.find(c=>c.key===k)||null,activeCategoryDefs:()=>defs.filter(c=>c.selected),activeCategoryEntries:noop,renderCategories:noop},
    [...customNames,'scoreForSession','makeWorkSession','applyWorkSessionSettings']);
  const {ctx}=h,mine=ctx.customCategoryToDef(ctx.makeCustomCategory('うちの犬',[unit([0,1]),unit([0,1],[1,.2])]));
  defs.push(mine);
  ctx.images=[classified(a,'a',{autoCategoryId:mine.key,manualCategoryId:mine.key,scores:[{categoryId:mine.key,prob:.8,similarity:.9},{categoryId:'food',prob:.2,similarity:.3}]})];
  const saved=JSON.parse(JSON.stringify(ctx.makeWorkSession()));
  assert.equal(ctx.isValidWorkSession(saved),true);
  assert.equal(JSON.stringify(saved).includes('blob:'),false);
  // A category that exists only in this page must not make an incomplete file look valid.
  const {customCategories,...incomplete}=saved;assert.equal(ctx.isValidWorkSession(incomplete),false);
  for(const bad of [{vector:[1]},{threshold:'x'},{name:' '},{key:'food'},{vector:Array(512).fill(1e9)}])
    assert.equal(ctx.isValidWorkSession({...saved,customCategories:[{...customCategories[0],...bad}]}),false,JSON.stringify(bad).slice(0,40));
  defs.splice(defs.indexOf(mine),1,ctx.customCategoryToDef({...customCategories[0],key:'custom-old'}));
  ctx.applyWorkSessionSettings(saved);
  assert.deepEqual(Array.from(ctx.customCategoryDefs(),c=>c.name),['うちの犬']);
  assert.deepEqual(Array.from(ctx.activeCategoryDefs(),c=>c.key),['food',mine.key]);
  // Deleting it while files are still missing must keep the remaining autosave readable.
  ctx.images=[];ctx.workSessionPending=saved;ctx.workSessionRestoredRecordIndexes.clear();
  defs.splice(defs.findIndex(c=>c.custom),1);
  const rest=ctx.makeWorkSession();
  assert.equal(rest.records[0].scores,null);assert.equal(rest.records[0].manualCategoryId,null);assert.equal(ctx.isValidWorkSession(rest),true);
});

function categoryChangeHarness(selected,extra={}) {
  const defs=categoryDefs.map(c=>({...c,selected:selected.includes(c.key)}));
  // One text vector per category, on its own axis.
  const labels={categories:defs.map((c,i)=>({key:c.key,prototypes:[{text:c.key,vector:unit([i,1])}]}))};
  let load=async()=>JSON.stringify(labels);
  const h=harness({FIXED_CATEGORY_CATALOG:defs,findCategoryDef:k=>defs.find(c=>c.key===k)||null,activeCategoryDefs:()=>defs.filter(c=>c.selected),language:'en',
    CUSTOM_CATEGORY_GAIN:20,StandaloneAssets:{text:()=>load()},...extra},
    [...customNames,'activeCategoryEntries','categoryKey','invalidateText','clearProcessingFailure','getTextTermEmbeddings','applyCategoryChange']);
  vm.runInContext('let categoryChangeId=0;',h.ctx);
  const axis=key=>defs.findIndex(c=>c.key===key);
  return {...h,defs,like:(first,second)=>unit([axis(first),1],[axis(second),.9]),setLoad:fn=>{load=fn},
    set:(...keys)=>{for(const c of defs)c.selected=keys.includes(c.key);return h.ctx.applyCategoryChange()}};
}
test('changing categories re-sorts analyzed images at once and keeps manual decisions, the view and failures',async()=>{
  const h=categoryChangeHarness(['food','scenery']),{ctx}=h;
  const cat=classified(file({name:'cat.png'}),'cat',{embedding:h.like('animal','food')});
  const manual=classified(file({name:'manual.png'}),'manual',{embedding:h.like('animal','food'),manualCategoryId:'scenery'});
  const failed=entry(file({name:'bad.png'}),'bad',{processingError:'decode'});
  ctx.images=[cat,manual,failed];ctx.filter='food';ctx.editHistory=[{}];
  assert.equal(await h.set('food','scenery','animal'),0);
  assert.equal(cat.autoCategoryId,'animal');assert.equal(ctx.classificationDirty,false);
  assert.equal(manual.manualCategoryId,'scenery');assert.equal(failed.processingError,'decode');
  assert.equal(ctx.filter,'food','a view that still exists is kept');assert.equal(ctx.editHistory.length,0);
  assert.ok(h.messages.at(-1).startsWith('resultsUpdated{'));
  await h.set('scenery','animal');assert.equal(ctx.filter,'all');
  await h.set('animal');assert.equal(cat.scores,null);assert.equal(ctx.classificationDirty,true);
  await h.set('animal','food');assert.equal(cat.autoCategoryId,'animal');assert.equal(ctx.classificationDirty,false);
});
test('results without features in memory are reported instead of being kept with outdated scores',async()=>{
  const h=categoryChangeHarness(['food','scenery']),{ctx}=h;
  const restored=classified(a,'restored'),fresh=classified(b,'fresh',{embedding:h.like('scenery','food')});
  ctx.images=[restored,fresh,entry(plain,'pending')];
  assert.equal(await h.set('food','scenery','animal'),1);
  assert.equal(restored.scores,null);assert.equal(fresh.autoCategoryId,'scenery');
  assert.match(h.messages.at(-1),/^resultsUpdateLost\{"count":1\}/);
});
test('only the latest category change is shown, and a run or a failed load is left alone',async()=>{
  const h=categoryChangeHarness(['food','scenery']),{ctx}=h,image=classified(a,'a',{embedding:h.like('animal','vehicle')});ctx.images=[image];
  const data=await ctx.StandaloneAssets.text(),waiting=[];h.setLoad(()=>new Promise(done=>waiting.push(()=>done(data))));
  const first=h.set('food','animal'),second=h.set('food','vehicle');
  waiting[1]();await second;waiting[0]();await first;
  assert.deepEqual(Array.from(image.scores,x=>x.categoryId).sort(),['food','vehicle']);
  const third=h.set('food','animal');ctx.classificationRunning=true;waiting[2]();await third;
  assert.equal(image.scores,null);assert.equal(ctx.classificationDirty,true);ctx.classificationRunning=false;
  h.setLoad(async()=>{throw new Error('broken')});ctx.console={warn:noop};
  await h.set('food','scenery');assert.equal(ctx.classificationDirty,true,'the re-sort button stays available');
});

function workerHarness({refuse=false,brokenLoad=false}={}) {
  const workers=[],revoked=[],states=[];let inPage=0;
  class FakeWorker {
    constructor(){if(refuse)throw new Error('blocked');workers.push(this);this.sent=[];this.alive=true}
    postMessage(message){this.sent.push(message);if(message.type==='load')this.reply(message.id,brokenLoad?{error:{name:'Error',message:'no wasm'}}:{})}
    reply(id,data){queueMicrotask(()=>this.onmessage({data:{id,...data}}))}
    terminate(){this.alive=false}
  }
  const {ctx}=harness({Worker:FakeWorker,performance:{now:()=>1},runtimeMode:'none',modelLoadMs:0,console:{warn:noop},modelWorkerSource:()=>'',
    URL:{createObjectURL:()=>'blob:worker',revokeObjectURL:u=>revoked.push(u)},updateRuntime:s=>states.push(s),
    loadModelInThread:async()=>{inPage++;return{mode:'vision-split'}},embedImage:async()=>['page']},
    ['loadModels','startRuntime','startWorkerRuntime','computeImageEmbedding']);
  vm.runInContext('let aiRuntime=null,runtimePromise=null;',ctx);
  return {ctx,workers,revoked,states,inPage:()=>inPage};
}
test('analysis runs in one shared worker and an unreadable image does not affect the next',async()=>{
  const h=workerHarness(),[first,second]=await Promise.all([h.ctx.loadModels(),h.ctx.loadModels()]);
  assert.equal(first,second);assert.equal(h.workers.length,1);assert.equal(h.inPage(),0);
  assert.deepEqual(h.revoked,['blob:worker']);assert.equal(h.states.at(-1),'ready');
  const [worker]=h.workers,bad=h.ctx.computeImageEmbedding(first,'bad'),good=h.ctx.computeImageEmbedding(first,'good');
  await Promise.resolve();
  const [,b,g]=worker.sent;assert.deepEqual([b.payload,g.payload],['bad','good']);
  worker.reply(g.id,{result:[1,0]});worker.reply(b.id,{error:{name:'InvalidStateError',message:'The source image could not be decoded.'}});
  assert.deepEqual(await good,[1,0]);
  await assert.rejects(bad,e=>e.name==='InvalidStateError'&&/decoded/.test(e.message));
  assert.equal(worker.alive,true);
});
test('a worker that stops fails only its current image and is replaced for the next one',async()=>{
  const h=workerHarness(),runtime=await h.ctx.loadModels();
  const current=h.ctx.computeImageEmbedding(runtime,'one');h.workers[0].onerror({message:'out of memory'});
  await assert.rejects(current,/out of memory/);assert.equal(h.workers[0].alive,false);
  const next=h.ctx.computeImageEmbedding(runtime,'two');
  while(h.workers[1]?.sent.length!==2)await new Promise(setImmediate);
  h.workers[1].reply(h.workers[1].sent[1].id,{result:['new']});
  assert.deepEqual(await next,['new']);assert.equal(h.inPage(),0);
});
test('the page analyzes images itself when a worker cannot start or load the model',async()=>{
  for(const options of [{refuse:true},{brokenLoad:true}]){
    const h=workerHarness(options),runtime=await h.ctx.loadModels();
    assert.equal(h.inPage(),1);assert.deepEqual(await h.ctx.computeImageEmbedding(runtime,'one'),['page']);
    assert.ok(h.workers.every(w=>!w.alive));assert.equal(await h.ctx.loadModels(),runtime);
    assert.deepEqual(h.revoked,['blob:worker']);
  }
});
test('the remaining time follows the recent pace, waits for a few images and avoids rapid changes',()=>{
  let now=0;class Clock extends Date{static now(){return now}}
  const {ctx}=harness({Date:Clock}),step=ctx.createEta(200),run=(count,ms)=>{let text;for(let i=0;i<count;i++){now+=ms;text=step()}return text};
  assert.equal(run(2,1000),'');
  assert.equal(run(1,1000),'etaMinutes{"count":3}');
  assert.equal(run(1,10),'etaMinutes{"count":3}','no change within a second');
  assert.equal(run(96,4000),'etaMinutes{"count":7}','large photos later in the batch raise the estimate');
  assert.equal(run(91,1000),'etaSoon{}');assert.equal(run(9,1000),'');
  assert.equal(ctx.remainingTimeText(31000),'etaSeconds{"count":40}');assert.equal(ctx.remainingTimeText(56000),'etaMinutes{"count":1}');
});

test('the number of workers follows the processor, memory and kind of device',()=>{
  const limit=(hardwareConcurrency,deviceMemory,touch=false)=>harness({navigator:{hardwareConcurrency,deviceMemory},matchMedia:()=>({matches:touch})},['workerLimit']).ctx.workerLimit();
  assert.deepEqual([limit(16,8),limit(8,8),limit(6,8),limit(4,8),limit(2,8),limit(1,8)],[4,4,3,2,1,1]);
  assert.deepEqual([limit(8,4),limit(8,2),limit(8,8,true),limit(8,4,true)],[2,1,2,1]);
  assert.deepEqual([limit(undefined,undefined),limit(8,undefined),limit(8,undefined,true)],[1,4,1],'browsers that report less');
});
function parallelHarness(count,{limit=3,startHelper=async()=>{},size=()=>1024}={}) {
  const jobs=[],helpers=[];let active=0,peak=0;
  const h=harness({images:Array.from({length:count},(_,i)=>entry(file({name:i+'.png',size:size(i)}),'i'+i)),DOMException,innerWidth:1200,
    loadModels:async()=>({mode:'worker',id:0}),workerLimit:()=>limit,
    startWorkerRuntime:async()=>{await startHelper(helpers.length);const helper={mode:'worker',id:helpers.length+1,stopped:0,stop(){this.stopped++}};helpers.push(helper);return helper},
    getTextTermEmbeddings:async()=>({}),activeCategoryEntries:()=>[{id:'food',label:'Food'}],
    getImageEmbedding:(worker,img)=>new Promise((resolve,reject)=>{
      peak=Math.max(peak,++active);
      jobs.push({worker:worker.id,name:img.file.name,finish(error){active--;error?reject(error):resolve({vector:[1]})}})
    }),
    rankFromEmbedding:()=>[{categoryId:'food',prob:.9}],processingErrorFromException:()=>({code:'decode',detail:''}),
    clearProcessingFailure:noop,updateRuntime:noop,switchMobile:noop,console:{warn:noop}
  },['setClassificationControlsBusy','assertClassificationActive','runClassification']);
  const tick=()=>new Promise(setImmediate);
  const drain=async()=>{for(let idle=0;idle<3;){await tick();if(jobs.length){idle=0;jobs.shift().finish()}else idle++}};
  return {...h,jobs,helpers,tick,drain,peak:()=>peak};
}
test('images are shared between workers, each analyzed once, and only the first worker is kept',async()=>{
  const h=parallelHarness(12),run=h.ctx.runClassification(),seen=[];
  for(let i=0;i<6;i++)await h.tick();
  assert.deepEqual(h.jobs.map(j=>j.worker),[0,1,2],'the first worker starts alone and the others join it');
  // A slow image holds up only its own worker.
  const slow=h.jobs.shift();
  while(h.jobs.length){seen.push(h.jobs[0].name);h.jobs.shift().finish();await h.tick();await h.tick()}
  assert.equal(seen.length,11);assert.equal(h.$('#progressText').textContent,'11 / 12');assert.equal(h.ctx.classificationRunning,true);
  slow.finish();await run;
  assert.equal(new Set([slow.name,...seen]).size,12);assert.ok(h.ctx.images.every(x=>x.scores));
  assert.deepEqual(h.helpers.map(x=>x.stopped),[1,1]);assert.equal(h.ctx.classificationRunning,false);
});
test('cancelling waits for every worker and stores nothing afterwards',async()=>{
  const h=parallelHarness(12),run=h.ctx.runClassification();
  for(let i=0;i<6;i++)await h.tick();
  h.ctx.classificationCancelRequested=true;
  h.jobs[0].finish();h.jobs[1].finish(new Error('late decode error'));await h.tick();
  assert.equal(h.ctx.classificationRunning,true,'one worker is still busy');
  h.jobs[2].finish();await run;
  assert.equal(h.jobs.length,3,'no further image was started');
  assert.ok(h.ctx.images.every(x=>!x.scores&&!x.processingError));
  assert.deepEqual(h.helpers.map(x=>x.stopped),[1,1]);assert.ok(h.messages.some(m=>m.startsWith('cancelled')));
});
test('small batches use fewer workers, and a helper that is late or cannot start changes nothing else',async()=>{
  const few=parallelHarness(4),small=few.ctx.runClassification();await few.drain();await small;
  assert.equal(few.helpers.length,0);
  const refused=parallelHarness(12,{startHelper:async()=>{throw new RangeError('out of memory')}}),alone=refused.ctx.runClassification();
  await refused.drain();await alone;assert.equal(refused.peak(),1);assert.ok(refused.ctx.images.every(x=>x.scores));
  let release;const late=parallelHarness(12,{startHelper:()=>new Promise(done=>{release=done})}),run=late.ctx.runClassification();
  await late.drain();await run;release();await late.tick();
  assert.deepEqual(late.helpers.map(x=>x.stopped),[1],'a helper that arrives after the run is stopped');assert.equal(late.peak(),1);
});
test('very large images are decoded one at a time while others continue',async()=>{
  const h=parallelHarness(12,{size:i=>i<6?20*1024*1024:1024}),run=h.ctx.runClassification(),large=n=>Number(n.split('.')[0])<6;let together=0;
  for(let idle=0;idle<4;){
    await h.tick();
    together=Math.max(together,h.jobs.filter(j=>large(j.name)).length);
    // Finish the newest first, so a waiting large image would show up next to the running one.
    if(h.jobs.length){idle=0;h.jobs.pop().finish()}else idle++
  }
  await run;assert.equal(together,1);assert.ok(h.ctx.images.every(x=>x.scores));
});
