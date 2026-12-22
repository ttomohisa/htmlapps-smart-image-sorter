// Run with Playwright after building dist/index.html. All image bytes are synthetic.
// Covers folder drops on a file:// page, immediate category updates, the image viewer, range selection, exclusion, example-based categories and split ZIPs.
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');

const dist=path.resolve(__dirname,'../dist/index.html');
const session='smart-image-sorter.work-session.v1';
function zipNames(bytes) {
  const names=[];
  for(let p=0;bytes.readUInt32LE(p)===0x04034b50;){
    const size=bytes.readUInt32LE(p+18),name=bytes.readUInt16LE(p+26);
    names.push(bytes.subarray(p+30,p+30+name).toString());p+=30+name+bytes.readUInt16LE(p+28)+size;
  }
  return names;
}
async function open(browser,url,language,width) {
  const phone=width<=700,page=await browser.newPage({locale:language,viewport:{width,height:phone?844:910},hasTouch:phone,isMobile:phone,reducedMotion:'reduce'});
  page.setDefaultTimeout(10000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
  await page.goto(url);
  const el=q=>page.locator(q),hit=q=>phone?el(q).tap():el(q).click();
  const shot=async name=>{if(process.env.SORTER_EVIDENCE)await page.screenshot({path:path.join(process.env.SORTER_EVIDENCE,['tools',language,width,name].join('-')+'.png')})};
  const download=async q=>{const [d]=await Promise.all([page.waitForEvent('download'),hit(q)]);return{name:d.suggestedFilename(),names:zipNames(await fs.readFile(await d.path()))}};
  const fits=async label=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&[...document.querySelectorAll('dialog[open]')].every(d=>d.scrollWidth<=d.clientWidth)),label+' fits');
  return{page,errors,el,hit,shot,download,fits};
}
async function pictures(page) {
  return page.evaluate(()=>{
    // Three clearly different drawings, each with small variations.
    const draw={
      target:(x,i)=>{for(let r=110;r>0;r-=22){x.fillStyle=r/22%2?'#d22':'#fff';x.beginPath();x.arc(128+i*5,128-i*4,r,0,7);x.fill()}},
      text:(x,i)=>{x.fillStyle='#111';x.font='15px serif';for(let y=20;y<250;y+=20)x.fillText('Invoice no. '+(i*37+y)+' total amount due',8,y)},
      hills:(x,i)=>{x.fillStyle='#7bb8ea';x.fillRect(0,0,256,130);x.fillStyle='#2f7d3b';x.beginPath();x.moveTo(0,150);x.quadraticCurveTo(70+i*9,60,140,150);x.quadraticCurveTo(200,90,256,150);x.lineTo(256,256);x.lineTo(0,256);x.fill()}
    };
    return Object.fromEntries(Object.entries(draw).map(([name,paint])=>[name,[0,1,2,3,4].map(i=>{
      const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');x.fillStyle='#f4f4f4';x.fillRect(0,0,256,256);paint(x,i);return c.toDataURL().split(',')[1];
    })]));
  });
}
async function drop(page,files,x,y) {
  const cdp=await page.context().newCDPSession(page),data={items:[],files,dragOperationsMask:1};
  for(const type of ['dragEnter','dragOver'])await cdp.send('Input.dispatchDragEvent',{type,x,y,data});
  assert.ok(await page.locator('.drop-overlay').isVisible());
  await cdp.send('Input.dispatchDragEvent',{type:'drop',x,y,data});
  await page.locator('.drop-overlay').waitFor({state:'hidden'});
}
async function run(browser,language,width,dir) {
  const url=pathToFileURL(dist).href,{page,errors,el,hit,shot,download,fits}=await open(browser,url,language,width),phone=width<=700;
  const ja=language==='ja';
  try{
    const art=await pictures(page),buffer=b=>Buffer.from(b,'base64');
    const album=path.join(dir,'album');
    await fs.mkdir(path.join(album,'sub'),{recursive:true});
    for(const [i,b] of art.target.entries())await fs.writeFile(path.join(album,`target-${i}.png`),buffer(b));
    for(const [i,b] of art.hills.entries())await fs.writeFile(path.join(album,'sub',`hills-${i}.png`),buffer(b));
    await fs.writeFile(path.join(album,'notes.txt'),'skip');
    // Outside the picker card: the page must accept it and must not navigate to the file.
    if(phone)await el('#folderInput').setInputFiles(album);
    else{
      await drop(page,[album],600,880);
      await page.waitForFunction(()=>document.querySelector('#imageCount').textContent==='10');
      assert.equal(page.url(),url);
      await drop(page,[album],300,300);
    }
    await page.waitForFunction(()=>document.querySelector('#imageCount').textContent==='10');
    await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k))?.records.some(r=>r.path==='album/sub/hills-0.png'&&r.hasRelativePath),session);
    await hit('#classifyButton');await el('#zipButton:enabled').waitFor({timeout:60000});

    // Category changes update the results without another run, and come back unchanged.
    if(phone)await hit('[data-mobile-nav="categories"]');
    const summary=()=>el('#summaryRow button').evaluateAll(b=>b.map(x=>x.textContent));
    const toggle=q=>el(q).locator('input').press('Space'),before=await summary(),scroll=()=>page.evaluate(()=>scrollY);
    await hit('#categoryMoreSummary');
    const extra='#moreCategoryList .fixed-chip >> nth=-2';await el(extra).scrollIntoViewIfNeeded();const y=await scroll();
    await toggle(extra);
    assert.equal((await summary()).length,before.length+1);assert.notDeepEqual(await summary(),before);
    assert.ok(await el('#classifyButton').isDisabled(),'nothing is left to run');assert.ok(await el('#reclassifyNote').isHidden());
    assert.equal(await scroll(),y,'the page does not jump');await shot('category-change');
    await toggle(extra);assert.deepEqual(await summary(),before);
    for(let i=1;i<8;i++)await toggle('#categoryList .fixed-chip >> nth='+i);
    assert.equal(await el('#resultEmptyTitle').textContent(),ja?'カテゴリを2つ以上選んでください':'Choose at least two categories');
    assert.equal(await el('#resultContent').getAttribute('hidden'),'');
    for(let i=1;i<8;i++)await toggle('#categoryList .fixed-chip >> nth='+i);
    assert.deepEqual(await summary(),before);
    await hit('#categoryMoreSummary');
    if(phone)await hit('[data-mobile-nav="results"]');

    // Viewer: any image, whole picture, keyboard, focus back on the card last shown.
    const card=name=>el('.image-card').filter({hasText:name});
    const first=await el('.image-name').first().innerText(),second=await el('.image-name').nth(1).innerText();
    await hit('.image-card .image-open >> nth=0');
    await page.waitForFunction(()=>document.querySelector('#singleReviewImage').naturalWidth>0);
    assert.match(await el('#singleName').innerText(),new RegExp(first));
    await fits('viewer');await shot('viewer');
    assert.equal(await el('.single-keys').isVisible(),!phone);
    await page.keyboard.press('ArrowRight');
    assert.match(await el('#singleName').innerText(),new RegExp(second));
    const target=await el('#singleChoices button span').nth(2).innerText();
    await page.keyboard.press('2');
    assert.equal(await el('#singleChoices button').nth(1).getAttribute('aria-pressed'),'true');
    await page.keyboard.press('z');assert.ok(await el('#singleUndo').isDisabled());
    await page.keyboard.press('2');await page.keyboard.press('Escape');
    // The browser first returns focus to the opener; the close event then moves it to the image shown last.
    await page.waitForFunction(name=>document.activeElement.matches('.image-open')&&document.activeElement.closest('.image-card').querySelector('.image-name').textContent===name,second);
    assert.equal(await card(second).locator('.prediction-label').innerText(),target);

    // A category holding a manual decision asks before discarding it.
    if(phone)await hit('[data-mobile-nav="categories"]');
    const chip=el('.fixed-chip').filter({hasText:target}).locator('input');
    await chip.press('Space');await el('#confirmDialog').waitFor();await shot('category-confirm');
    await page.keyboard.press('Escape');assert.ok(await chip.isChecked());
    if(phone)await hit('[data-mobile-nav="results"]');

    // Exclude through the card, then take it back from the notification.
    if(phone)await card(first).locator('.mobile-card-toggle').tap();
    await card(first).locator('.mobile-card-details .select').selectOption('__excluded__');
    await shot('excluded');
    assert.match(await el('#zipScope').innerText(),ja?/除外1枚/:/1 excluded/);
    await el('.toast-action').click();
    assert.doesNotMatch(await el('#zipScope').innerText(),ja?/除外/:/excluded/);
    await card(first).locator('.mobile-card-details .select').selectOption('__excluded__');
    assert.equal((await download('#zipButton')).names.length,9);

    if(!phone){
      const box=i=>el('.image-select input').nth(i);
      await box(1).click();await box(4).click({modifiers:['Shift']});
      assert.match(await el('#selectionCount').innerText(),/^4/);
      await el('.image-select').nth(6).click({modifiers:['Shift'],position:{x:2,y:2}});
      assert.match(await el('#selectionCount').innerText(),/^6/);
      await hit('#clearSelectionButton');
    }

    // Create a category from the grid selection on desktop and from files on a phone.
    const name=ja?'的':'Targets';
    if(phone){
      await hit('[data-mobile-nav="categories"]');await hit('#createCategoryButton');
      await el('#customInput').setInputFiles([0,1,2].map(i=>({name:`example-${i}.png`,mimeType:'image/png',buffer:buffer(art.target[i])})));
    }else{
      for(const i of [0,1,2])await card(`target-${i}.png`).locator('.image-select input').click();
      await el('#bulkCategorySelect').selectOption('__new__');await hit('#bulkApplyButton');
    }
    assert.equal(await el('.custom-example').count(),3);
    await hit('#customCreate');assert.ok(await el('#customStatus').innerText());
    await el('#customName').fill(ja?'食べ物':'food');await hit('#customCreate');
    assert.ok(await el('#customCategoryDialog').isVisible(),'an existing name is refused');
    await el('#customName').fill(name);await fits('create dialog');await shot('create');
    const position=await scroll();
    await el('#customName').press('Enter');
    await el('#customCategoryDialog').waitFor({state:'hidden',timeout:30000});
    await page.waitForFunction(n=>document.querySelector('#toast').textContent.includes(n),name);
    if(phone)await hit('[data-mobile-nav="results"]');
    else assert.ok(Math.abs(await scroll()-position)<200,'stay at the selected images');
    const count=n=>el('#summaryRow button').filter({hasText:n}).locator('.count').innerText();
    const grouped=Number(await count(name));
    assert.ok(grouped>=3&&grouped<=5,'only the similar drawings are collected: '+grouped);
    await shot('created');await fits('results');

    // The category must survive a reload without its example images.
    await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k))?.customCategories?.length===1,session);
    await page.waitForTimeout(700);
    const saved=await page.evaluate(k=>localStorage.getItem(k),session);
    assert.doesNotMatch(saved,/data:image|blob:/);
    await page.reload();
    await hit('#restoreWorkSessionButton');
    await el('#folderInput').setInputFiles(album);
    if(phone)await hit('[data-mobile-nav="results"]');
    assert.equal(Number(await count(name)),grouped);
    if(phone)await hit('[data-mobile-nav="categories"]');
    await hit('.custom-chip-remove');await hit('#confirmOk');
    assert.equal(await el('.custom-chip').count(),0);
    assert.deepEqual(errors,[]);
    console.log('PASS drop, viewer, exclude, example category',language,width,'collected',grouped);
  }catch(e){await shot('failure');throw e}
  finally{await page.close()}
}
async function split(browser,language,width,dir) {
  // Lower the 750 MB limit in a copy of the build to exercise real downloads.
  const html=await fs.readFile(dist,'utf8'),limit='const ZIP_PART_BYTES=750*1024*1024;';
  assert.equal(html.split(limit).length,2);
  const blank=await browser.newPage(),art=await pictures(blank);await blank.close();
  const files=[...art.hills,...art.target].map((b,i)=>({name:`${i}.png`,mimeType:'image/png',buffer:Buffer.from(b,'base64')}));
  const small=path.join(dir,'small-limit.html'),bytes=Math.max(...files.map(f=>f.buffer.length))*3;
  await fs.writeFile(small,html.replace(limit,`const ZIP_PART_BYTES=${bytes};`));
  const {page,errors,el,hit,shot,download,fits}=await open(browser,pathToFileURL(small).href,language,width);
  try{
    await el('#imageInput').setInputFiles(files);
    assert.ok(await el('#zipSizeNote').isVisible(),'the size is explained before sorting');
    await hit('#classifyButton');await el('#zipParts').waitFor({timeout:60000});
    const parts=await el('#zipParts button').count();assert.ok(parts>1);assert.equal(await el('#zipButton').isVisible(),false);
    await fits('ZIP parts');
    const all=[];
    for(let i=0;i<parts;i++){
      assert.equal(await el('#saveComplete').isVisible(),false);
      const d=await download(`#zipParts button >> nth=${i}`);
      assert.equal(d.name,`smart-image-sorter-${i+1}of${parts}.zip`);all.push(...d.names);
    }
    await el('#saveComplete').waitFor();await shot('split');
    assert.equal(all.length,files.length);assert.equal(new Set(all).size,files.length);
    assert.deepEqual(errors,[]);
    console.log('PASS split ZIP',language,width,'parts',parts);
  }catch(e){await shot('split-failure');throw e}
  finally{await page.close()}
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'sorter-tools-'));
  try{
    for(const [language,width] of [['ja',1348],['en',1040],['ja',390],['en',320]]){await run(browser,language,width,dir);await split(browser,language,width,dir)}
  }finally{await browser.close();await fs.rm(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
