// Run with Playwright after building dist/index.html. All image bytes are synthetic.
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');

function unzipStored(bytes) {
  const files=new Map();
  let p=0;
  while(bytes.readUInt32LE(p)===0x04034b50){
    assert.equal(bytes.readUInt16LE(p+8),0);
    const size=bytes.readUInt32LE(p+18),nameSize=bytes.readUInt16LE(p+26);
    const name=bytes.subarray(p+30,p+30+nameSize).toString();
    const start=p+30+nameSize+bytes.readUInt16LE(p+28);
    files.set(name,bytes.subarray(start,start+size));
    p=start+size;
  }
  assert.equal(bytes.readUInt32LE(p),0x02014b50);
  return files
}
async function checkResultMarks(page,kind){
  await page.locator('#resultState.'+kind).waitFor();
  const marks=await page.locator('#resultStateIcon, .workflow-number.is-complete:visible').evaluateAll(elements=>elements.map(mark=>{
    const circle=mark.getBoundingClientRect(),row=mark.parentElement.getBoundingClientRect();
    const svg=mark.querySelector('svg');
    if(!svg)return {id:mark.id,missing:true};
    // Measure the visible paths, not just the SVG viewport or its parent.
    const box=svg.getBBox();
    const center=new DOMPoint(box.x+box.width/2,box.y+box.height/2).matrixTransform(svg.getScreenCTM());
    return {
      id:mark.id,decorative:mark.getAttribute('aria-hidden')==='true',
      dx:center.x-circle.x-circle.width/2,dy:center.y-circle.y-circle.height/2,
      rowOffset:circle.y+circle.height/2-row.y-row.height/2
    }
  }));
  for(const id of ['workflowStepResults','resultStateIcon'])assert.ok(marks.some(m=>m.id===id),id);
  const misplaced=marks.filter(m=>!m.decorative||Math.abs(m.dx)>=.5||Math.abs(m.dy)>=.5||Math.abs(m.rowOffset)>=.5);
  assert.deepEqual(misplaced,[],kind+' marks should be centered within their circles and rows');
}
async function run(browser,language,width,height){
  const page=await browser.newPage({locale:language,viewport:{width,height},hasTouch:width<=700,isMobile:width===390});
  page.setDefaultTimeout(10000);
  const errors=[],key=language+'-'+width;
  page.on('pageerror',error=>errors.push(error.message));
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
  const el=s=>page.locator(s),click=s=>el(s).click();
  const shot=async name=>{if(process.env.SORTER_EVIDENCE)await page.screenshot({path:path.join(process.env.SORTER_EVIDENCE,key+'-'+name+'.png')})};
  const counts=()=>el('#summaryRow button').evaluateAll(buttons=>Object.fromEntries(buttons.map(b=>[b.children[0].textContent,Number(b.children[1].textContent)])));
  const focused=async selector=>page.waitForFunction(s=>document.activeElement===document.querySelector(s),selector);
  try{
    if(width===390){
      const cdp=await page.context().newCDPSession(page);
      await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{top:59,bottom:34}});
    }
    await page.goto(pathToFileURL(path.resolve(__dirname,'../dist/index.html')).href);
    const pictures=await page.evaluate(()=>[[1024,216],[240,900],[720,480]].map(([w,h],i)=>{
      const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
      const ctx=canvas.getContext('2d');
      ctx.fillStyle=['#addcd4','#fdcf87','#e5e7f7'][i];ctx.fillRect(0,0,w,h);
      ctx.fillStyle='#16624f';ctx.fillRect(0,0,24,h);ctx.fillRect(w-24,0,24,h);
      ctx.font='72px sans-serif';ctx.textAlign='center';ctx.fillText(String(i+1),w/2,h/2+20);
      return canvas.toDataURL().split(',')[1];
    }));
    const files=pictures.map((b,i)=>({name:['pick-wide.png','pick-tall.png','hidden.png'][i],mimeType:'image/png',buffer:Buffer.from(b,'base64')}));
    const [chooser]=await Promise.all([page.waitForEvent('filechooser'),click('#chooseImagesButton')]);
    await chooser.setFiles(files);
    await click('#classifyButton');await el('#zipButton:enabled').waitFor({timeout:60000});

    // An explicit manual review flag gives stable fixtures regardless of AI ranking.
    for(let i=0;i<3;i++)await el('.image-select').nth(i).click();
    await el('#bulkCategorySelect').selectOption('__review__');
    await click('#bulkApplyButton');await click('#confirmOk');
    const review=language==='ja'?'要確認':'Needs Review',food=language==='ja'?'食べ物':'Food';
    assert.equal((await counts())[review],3);
    assert.equal((await counts())[food],0);
    assert.ok(await el('.prediction-label').first().innerText());
    await checkResultMarks(page,'review');
    // A sticky filter column must clear the bulk actions even after Undo appears.
    const filtersClear=await page.locator('.result-sidebar').evaluate(sidebar=>{
      const bar=document.querySelector('.bulk-toolbar');
      const filters=getComputedStyle(sidebar),actions=getComputedStyle(bar);
      return filters.position!=='sticky'||actions.position!=='sticky'||
        parseFloat(filters.top)>=parseFloat(actions.top)+bar.getBoundingClientRect().height;
    });
    assert.ok(filtersClear,key+' category filters are not covered by the bulk toolbar');
    await shot('grid');
    // Both controls re-create their DOM nodes. Keyboard focus should stay on the same item.
    const pick=el('.image-select input').nth(1);
    for(const checked of [true,false]){
      await pick.press('Space');
      assert.equal(await pick.isChecked(),checked);
      assert.ok(await pick.evaluate(node=>node===document.activeElement),key+' checkbox keeps focus');
    }
    for(const chip of [el('#summaryRow .review'),el('#summaryRow button').first()]){
      await chip.press('Enter');
      assert.equal(await chip.getAttribute('aria-pressed'),'true');
      assert.ok(await chip.evaluate(node=>node===document.activeElement),key+' active filter keeps focus');
    }
    await el('#resultSearchInput').fill('pick-');
    await click('#singleReviewButton');await el('#singleReviewDialog').waitFor();
    await page.keyboard.press('Escape');await focused('#singleReviewButton');
    await click('#singleReviewButton');await page.mouse.click(3,3);await focused('#singleReviewButton');
    await el('#singleReviewButton').press('Enter');await el('#singleReviewDialog').waitFor();
    const checkPhoto=async index=>{
      await page.waitForFunction(name=>{
        const image=document.querySelector('#singleReviewImage');
        return image.alt===name&&image.complete&&image.naturalWidth>0;
      },files[index].name);
      assert.ok(await page.evaluate(()=>{
        const photo=document.querySelector('#singleReviewImage'),frame=photo.getBoundingClientRect();
        const dlg=document.querySelector('#singleReviewDialog'),box=dlg.getBoundingClientRect();
        const panel=document.querySelector('#singlePanel').getBoundingClientRect();
        return getComputedStyle(photo).objectFit==='contain'&&getComputedStyle(document.documentElement).overflow==='hidden'&&
          frame.width>180&&frame.height>125&&frame.right<=innerWidth&&frame.bottom<=innerHeight&&
          Math.abs(box.left-(innerWidth-box.right))<1&&document.querySelector('#singleApply').getBoundingClientRect().bottom<=panel.bottom+1&&
          dlg.scrollWidth<=dlg.clientWidth&&document.documentElement.scrollWidth<=innerWidth;
      }),key+' image and dialog fit');
    };
    await checkPhoto(0);await shot('review');
    if(width===390){
      assert.ok(await page.evaluate(()=>{
        const rect=id=>document.querySelector(id).getBoundingClientRect();
        return rect('#singleClose').top>=59&&rect('#singlePosition').top>=59&&innerHeight-rect('#singleUndo').bottom>=34;
      }),'the review controls clear both safe areas');
    }
    await click('#singleNext');await checkPhoto(1);await click('#singlePrevious');
    await checkPhoto(0);assert.equal(await el('#singleChoices button').count(),3);
    await el('#singleChoices button').nth(1).click();await checkPhoto(1);
    await click('#singleUndo');await checkPhoto(0);
    await el('#singleCategory').selectOption('food');await click('#singleApply');await checkPhoto(1);
    await el('#singleChoices button').first().click();
    await el('#singleComplete').waitFor();await click('#singleUndo');await checkPhoto(1);
    await click('#singleClose');await focused('#singleReviewButton');
    await el('#singleReviewImage:not([src])').waitFor({state:'attached'});
    assert.equal((await counts())[review],2);assert.equal((await counts())[food],1);

    await el('#resultSearchClearButton').click();
    for(let i=0;i<3;i++)await el('.image-select').nth(i).click();
    await el('#resultSearchInput').fill('hidden');
    assert.match(await el('#selectionCount').innerText(),/3.*2/);
    await click('#bulkAcceptButton');await shot('confirm');
    assert.match(await el('#confirmMessage').innerText(),/2 hidden|非表示の2枚/);
    assert.match(await el('#confirmMessage').innerText(),/manual decisions|手動で設定した/);
    await page.keyboard.press('Escape');
    assert.match(await el('#selectionCount').innerText(),/3.*2/);
    await click('#bulkAcceptButton');await click('#confirmOk');await click('#undoBulkButton');
    assert.match(await el('#selectionCount').innerText(),/3.*2/);
    await el('#bulkCategorySelect').selectOption('document');await click('#bulkApplyButton');await click('#confirmOk');
    await checkResultMarks(page,'success');
    await click('#undoBulkButton');assert.equal((await counts())[food],1);assert.equal((await counts())[review],2);
    await click('#clearSelectionButton');await click('.image-select');
    assert.match(await el('#zipScope').innerText(),/3.*2/);
    await shot('scope');
    const [zip]=await Promise.all([page.waitForEvent('download'),click('#zipButton')]);
    const entries=unzipStored(await fs.readFile(await zip.path()));
    assert.equal(entries.size,3);
    const totals=await counts();
    for(const folder of [food,review])assert.equal([...entries.keys()].filter(p=>p.startsWith(folder+'/')).length,totals[folder]);
    for(const [i,file] of files.entries())assert.deepEqual(entries.get((i?review:food)+'/'+file.name),file.buffer);
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem('smart-image-sorter.work-session.v1')||'null')?.records.map(x=>x.manualCategoryId).join(',')==='food,__review__,__review__');
    // A new unreadable image produces a pending state followed by a failure.
    await el('#imageInput').setInputFiles({name:'broken.png',mimeType:'image/png',buffer:Buffer.from('not a PNG')});
    assert.equal(await el('#sortingPendingCount').innerText(),'1');
    await checkResultMarks(page,'review');
    if(width<=600)await click('[data-mobile-nav="categories"]');
    await click('#classifyButton');await checkResultMarks(page,'warning');
    assert.equal(await el('#sortingFailedCount').innerText(),'1');
    await click('#resultSearchClearButton');
    const failedActions=el('.image-card.failed .failed-card-actions button');
    assert.equal(await failedActions.count(),2);
    assert.ok(await failedActions.evaluateAll(buttons=>buttons.every(button=>{
      const card=button.closest('.image-card').getBoundingClientRect(),rect=button.getBoundingClientRect();
      return rect.width>0&&rect.height>0&&rect.left>=card.left&&rect.right<=card.right&&
        button.scrollWidth<=button.clientWidth+1;
    })),key+' retry and remove buttons must fit inside the failed card');
    if(width===1348){
      const chips=el('#categoryList input');
      for(let i=1;i<8;i++){
        await chips.nth(i).press('Space');
        // Categories holding manual decisions ask first.
        if(await el('#confirmDialog').isVisible())await click('#confirmOk');
      }
      assert.equal(await el('#categoryCount').innerText(),'1');
      for(const selector of ['#retryFailedButton','[data-retry-image]'])assert.ok(await el(selector).isDisabled());
      await chips.nth(1).press('Space');
      for(const selector of ['#retryFailedButton','[data-retry-image]'])assert.ok(await el(selector).isEnabled());
      await click('[data-retry-image]');await checkResultMarks(page,'warning');
    }
    assert.deepEqual(errors,[]);
    console.log('PASS',key,'review, bulk undo, autosave, ZIP folders:',[...entries.keys()].join(', '));
  }catch(e){await shot('failure');throw e}
  finally{await page.close()}
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try{
    for(const [language,width,height] of [['ja',1348,910],['en',320,610],['ja',390,844],['en',650,360]])await run(browser,language,width,height);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

