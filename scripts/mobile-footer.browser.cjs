// Focused informational-footer regression, not a release certification.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const cfg={"slug": "smart-image-sorter", "bp": 700, "end": "[data-i18n=thirdPartyTitle]", "badge": "localBadge", "header": ".dialog-header", "close": "#closeHelpButton"};
const evidence=path.resolve('test-results/mobile-footer');
async function main(){
 fs.mkdirSync(evidence,{recursive:true});const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
 try{for(const language of ['ja','en'])for(const [width,height,touch]of [[1360,900,false],[821,568,false],[820,568,false],[cfg.bp+1,568,false],[cfg.bp,568,false],[601,568,false],[600,568,false],[320,568,true],[393,252,false],...(cfg.slug==='presentation-remote'?[[900,500,false]]:[])]){
 const context=await browser.newContext({viewport:{width,height},locale:language,reducedMotion:'reduce',hasTouch:touch});
 const page=await context.newPage(),errors=[],requests=[],label=`${language}-${width}x${height}${touch?'-coarse':''}`;
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
 try{
 await page.goto(pathToFileURL(path.resolve(__dirname,'../dist/index.html')).href);
 await page.locator('#helpButton').waitFor();
 if(await page.locator('html').getAttribute('lang')!==language)await page.locator('#languageButton').click();
 const badge=page.locator('[data-i18n="'+cfg.badge+'"]');
 assert.equal((await badge.textContent()).trim(),cfg.slug==='presentation-remote'?(language==='ja'?'資料はアップロードしません':'The deck is not uploaded'):(language==='ja'?'完全ローカル処理':'Fully local processing'));
 const phone=width<=cfg.bp||(cfg.slug==='presentation-remote'&&width>height&&height<=560&&width<=1000);
 assert.ok(await page.locator('h1').evaluate(el=>el.scrollHeight<=el.clientHeight && el.scrollWidth<=el.clientWidth),label+': title fits');
 assert.equal(await badge.isVisible(),width>820&&!phone,label+': local processing badge');
 assert.equal(await page.locator('[data-i18n="dropTitle"]').isVisible(),!phone,label+': drop instructions');
 assert.equal(await page.locator('[data-mobile-page="results"]').isVisible(),width>600,label+': results without navigation');
 assert.equal(await page.locator('body > footer').isVisible(),page.viewportSize().width > 820,label+': footer');
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),label+': page width');
 if(cfg.slug==='markdown-preview-lab')assert.equal(await page.locator('.mobile-view-switch').isVisible(),width<=720,label+': workflow switch');
 if(cfg.slug==='smart-image-sorter')assert.equal(await page.locator('.mobile-bottom-bar').isVisible(),width<=600,label+': existing navigation breakpoint');
 await page.locator('#helpButton').click();
 const privacy=language==='ja'?'AI処理とプライバシーについて':'AI processing & privacy';
 const help=page.locator('#helpDialog');
 assert.equal(await page.locator('main').getByText(privacy,{exact:true}).count(),0,label+': no separate privacy panel');
 assert.ok(await help.getByRole('heading',{name:privacy,exact:true}).isVisible(),label+': privacy heading in Help');
 assert.match(await help.locator('[data-i18n="helpPrivacyBody"]').innerText(),language==='ja'?/送信しません/:/not uploaded/);
 assert.match(await help.locator('#modelDetail').innerText(),/TinyCLIP/);
 const runtime=help.locator('#runtimeDetail');
 assert.equal(await runtime.innerText(),language==='ja'?'未読み込み':'Not loaded',label+': localized runtime before sorting');
 await runtime.scrollIntoViewIfNeeded();
 assert.ok(await runtime.isVisible(),label+': runtime visible without expanding About');
 assert.ok(await help.locator('.dialog-body').evaluate(el=>el.scrollWidth<=el.clientWidth),label+': Help width');
 await page.locator('.build-details > summary').click();
 assert.equal(await page.locator('#buildVersion').textContent(),(await page.locator('#footerVersion').textContent()).slice(1));
 assert.match(await page.locator('#builtAt').textContent(),/^\d{4}-\d\d-\d\d \d\d:\d\d UTC$/);
 await page.locator('#builtAt').scrollIntoViewIfNeeded();
 assert.ok(await page.locator('#builtAt').evaluate(el=>{
   const body=el.closest('.dialog-body').getBoundingClientRect(), row=el.getBoundingClientRect();
   return row.top>=body.top-1 && row.bottom<=body.bottom+1;
 }),label+': build time reachable');
 await page.locator('#helpDialog .dialog-body').evaluate(el=>{el.scrollTop=el.scrollHeight;});
 const bounds=await page.locator(cfg.end).evaluate(el=>{el.scrollIntoView({block:'end'});const range=document.createRange(),t=el.firstChild;range.setStart(t,t.textContent.length-1);range.setEnd(t,t.textContent.length);const r=range.getBoundingClientRect();let top=0,bottom=innerHeight;for(let p=el.parentElement;p;p=p.parentElement){const s=getComputedStyle(p);if(/auto|scroll|hidden|clip/.test(s.overflowY)){const b=p.getBoundingClientRect();top=Math.max(top,b.top);bottom=Math.min(bottom,b.bottom);}}return{top:r.top,bottom:r.bottom,clipTop:top,clipBottom:bottom};});
 assert.ok(bounds.top>=bounds.clipTop-1&&bounds.bottom<=bounds.clipBottom+1,label+': third-party disclosure reachable '+JSON.stringify(bounds));
 if([1360,320].includes(width))await page.screenshot({path:path.join(evidence,label+'.png')});
 const header=await page.locator('#helpDialog '+cfg.header).boundingBox();assert.ok(header&&header.y>=0&&header.y+header.height<=height,label+': Help header visible');
 await page.locator(cfg.end).click();
 for(const [key,file] of Object.entries({
   tinyclip:'models/TinyCLIP-ViT-8M-16-Text-3M-YFCC15M-ONNX/LICENSE',
   transformers:'vendor/transformers/TRANSFORMERS-LICENSE',
   onnx:'vendor/transformers/ONNXRUNTIME-LICENSE'
 })){
   const text=page.locator('[data-license="'+key+'"]');
   assert.equal(await text.count(),1,label+': '+key+' license is present');
   const expected=fs.readFileSync(path.resolve(__dirname,'..',file),'utf8');
   assert.equal(await text.textContent(),expected,label+': '+key+' license text');
   await text.locator('..').locator('summary').click();
   assert.ok(await text.isVisible(),label+': '+key+' license is readable');
   assert.ok(await text.evaluate(el=>el.scrollWidth<=el.clientWidth),label+': '+key+' license wraps');
 }
 await page.keyboard.press('Escape');assert.equal(await page.locator('#helpDialog').isVisible(),false,label+': Escape closes Help');
 await page.locator('#helpButton').click();await page.locator(cfg.close).click();assert.equal(await page.locator('#helpDialog').isVisible(),false,label+': close');
 assert.deepEqual(errors,[],label+': runtime errors');assert.deepEqual(requests,[],label+': external requests');console.log('PASS '+label);
 }catch(error){await page.screenshot({path:path.join(evidence,'failure-'+label+'.png')}).catch(()=>{});throw error;}finally{await context.close();}
 }}finally{await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
