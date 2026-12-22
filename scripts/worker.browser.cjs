// Run with Playwright after building dist/index.html. All image bytes are synthetic.
// SORTER_BROWSER can be chromium (default) or firefox. Playwright's WebKit for Windows has no OffscreenCanvas,
// which image decoding requires, so test Safari on a real device.
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const http=require('node:http');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const playwright=require('playwright');

const name=process.env.SORTER_BROWSER||'chromium';
const dist=path.resolve(__dirname,'../dist/index.html'),session='smart-image-sorter.work-session.v1';
async function photos(page,count) {
  // Large, detailed pictures make decoding and resizing expensive, as with camera photos.
  return page.evaluate(count=>Array.from({length:count},(_,i)=>{
    const c=document.createElement('canvas');c.width=2400;c.height=1600;const x=c.getContext('2d');
    for(let k=0;k<1500;k++){x.fillStyle=`hsl(${(k*47+i*61)%360} 70% ${20+k%60}%)`;x.fillRect((k*311)%2400,(k*(197+i))%1600,30+k%170,20+k%110)}
    return c.toDataURL('image/jpeg',.9).split(',')[1];
  }),count);
}
async function sort(browser,url,{worker=true,cancel=false,cores=8}={}) {
  const page=await browser.newPage({locale:'ja',viewport:{width:1100,height:800}});page.setDefaultTimeout(60000);
  const errors=[];let started=0;page.on('pageerror',e=>errors.push(e.message));page.on('worker',()=>started++);
  await page.addInitScript(cores=>Object.defineProperty(navigator,'hardwareConcurrency',{get:()=>cores}),cores);
  if(!worker)await page.addInitScript(()=>{window.Worker=class{constructor(){throw new Error('blocked for this test')}}});
  await page.goto(url);
  const el=q=>page.locator(q);
  await el('#startupStatus').waitFor({state:'hidden'});
  const files=(await photos(page,cancel?12:8)).map((b,i)=>({name:`photo-${i}.jpg`,mimeType:'image/jpeg',buffer:Buffer.from(b,'base64')}));
  files.splice(2,0,{name:'broken.jpg',mimeType:'image/jpeg',buffer:Buffer.from('not a picture')});
  await el('#imageInput').setInputFiles(files);
  await page.evaluate(()=>{
    // Record pauses only while images are analyzed, not while the model starts or results are drawn.
    window.pauses=[];window.etas=new Set();let last=performance.now();
    (function tick(){
      const now=performance.now(),count=parseInt(document.querySelector('#progressText').textContent);
      if(count>1&&document.querySelector('#progressText').offsetParent)window.pauses.push(now-last);
      window.etas.add(document.querySelector('#progressEta').textContent);last=now;requestAnimationFrame(tick)
    })()
  });
  await el('#classifyButton').click();
  if(cancel){
    await page.waitForFunction(()=>parseInt(document.querySelector('#progressText').textContent)>=4);
    assert.match(await el('#classifyButton').innerText(),/仕分けています/);
    await el('#helpButton').click();assert.ok(await el('#helpDialog').isVisible(),'the page can be used while sorting');
    await page.keyboard.press('Escape');await el('#cancelClassificationButton').click();
    await el('#progressWrap').waitFor({state:'hidden'});
    assert.match(await el('#toast').innerText(),/中止/);
    assert.ok(Number(await el('#sortingPendingCount').innerText())>0);
    await el('#classifyButton').click();
  }
  await page.waitForFunction(()=>document.querySelector('#sortingPendingCount').textContent==='0'&&!document.querySelector('#progressWrap').offsetParent);
  assert.equal(await el('#sortingFailedCount').innerText(),'1','one unreadable image fails on its own');
  await page.waitForFunction(([k,n])=>JSON.parse(localStorage.getItem(k))?.records.filter(r=>r.scores).length===n,[session,files.length-1]);
  const data=await page.evaluate(k=>({records:JSON.parse(localStorage.getItem(k)).records.map(r=>[r.name,r.scores,r.processingError]),pauses:window.pauses.sort((a,b)=>b-a),etas:[...window.etas].filter(Boolean)}),session);
  const workers=page.workers().length;
  assert.deepEqual(errors,[]);await page.close();
  return{...data,workers,started};
}
(async()=>{
  const server=http.createServer(async(_,response)=>{response.setHeader('Content-Type','text/html; charset=utf-8');response.end(await fs.readFile(dist))});
  await new Promise(done=>server.listen(0,'127.0.0.1',done));
  const browser=await playwright[name].launch(name==='chromium'?{executablePath:process.env.CHROMIUM_PATH}:{});
  try{
    const local=pathToFileURL(dist).href,web=`http://127.0.0.1:${server.address().port}/`;
    const page=await sort(browser,local,{worker:false});assert.equal(page.workers,0);
    for(const [label,url] of [['file',local],['http',web]]){
      const worker=await sort(browser,url),single=await sort(browser,url,{cores:2});
      assert.equal(single.started,1);assert.ok(worker.started>1,label+' must share the images between workers');
      assert.equal(worker.workers,1,'only the first worker stays loaded');
      assert.deepEqual(single.records,page.records);
      assert.deepEqual(worker.records,page.records,'the worker and the page must agree');
      assert.ok(worker.etas.length>0,'the remaining time is shown');
      assert.ok(worker.pauses[0]<page.pauses[0],'the page pauses less than without a worker');
      console.log('PASS worker',name,label,'workers',worker.started,'longest pause',Math.round(worker.pauses[0])+'ms, without a worker',Math.round(page.pauses[0])+'ms, remaining:',worker.etas.join(' / '));
    }
    await sort(browser,local,{cancel:true});console.log('PASS cancel and continue',name);
  }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
