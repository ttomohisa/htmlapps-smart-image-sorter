// Build dist/index.html first. New browser contexts and synthetic files only.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');

const url = pathToFileURL(path.resolve(__dirname, '../dist/index.html')).href;
const current = 'smart-image-sorter.work-session.v1', backup = 'smart-image-sorter.work-session.backup.v1';
async function run(browser, width, locale, dir) {
  const phone = width <= 700;
  const page = await browser.newPage({locale, viewport:{width,height:phone ? 760 : 960}, hasTouch:phone, isMobile:phone, reducedMotion:'reduce'});
  page.setDefaultTimeout(8000);
  const errors = [], el = q => page.locator(q), hit = q => phone ? el(q).tap() : el(q).click();
  page.on('pageerror', e => errors.push(e.message));
  page.on('request', r => { if (/^https?:/.test(r.url())) errors.push(r.url()); });
  const state = key => page.evaluate(k => JSON.parse(localStorage.getItem(k)),key);
  const waitSaved = name => page.waitForFunction(([k,n]) => JSON.parse(localStorage.getItem(k))?.records[0]?.name === n,[current,name]);
  async function picker(button, input, key) {
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), key ? el(button).press(key) : hit(button)]);
    assert.equal(await chooser.element().getAttribute('id'),input);
    if (key) assert.ok(await el(button).evaluate(b => b === document.activeElement));
    return chooser;
  }
  const tools = '.work-session-tools>summary';
  const load = () => page.reload().then(() => el('#restoreWorkSessionButton').waitFor());
  try {
    await page.goto(url);
    const image = '#chooseImagesButton', folder = '#chooseFolderButton', file = '#fileFallbackButton';
    const values = await page.evaluate(() => document.createElement('canvas').toDataURL().split(',')[1]);
    const now = path.join(dir,'current.png'), previous = path.join(dir,'album','previous.png');
    for (const file of [now,previous]) await fs.writeFile(file,Buffer.from(values,'base64'));
    assert.equal(await el(file).isVisible(),phone);
    assert.equal(await el('#fileFallbackInput').getAttribute('accept'),null);
    assert.ok(await el('#folderInput').evaluate(i => i.webkitdirectory));
    assert.match(await el('#imageInput').getAttribute('accept'),/image\/png/);
    const pickers = [[image,'imageInput'],[folder,'folderInput']];
    if (phone) pickers.push([file,'fileFallbackInput']);
    for (const [button,input] of pickers) for (const key of ['Space','Enter']) await picker(button,input,key);
    await (await picker(folder,'folderInput')).setFiles(path.dirname(previous));
    await waitSaved('previous.png');
    await load();
    await (await picker(image,'imageInput')).setFiles(now);
    await waitSaved('current.png');
    assert.equal((await state(backup)).records[0].name,'previous.png');
    await load();
    await el(tools).press('Space');
    const save = '#exportWorkSessionButton', open = '#importWorkSessionButton';
    const restore = '#restoreBackupWorkSessionButton', clear = '#clearWorkSessionButton', all = '#deleteAllWorkSessionsButton';
    assert.equal(await el('#discardWorkSessionButton').isVisible(),false,'one control for clearing the current autosave');
    assert.ok(await el(restore).isVisible());
    const boxes = await Promise.all([image,folder,file,save,open,restore,clear,all].map(q => el(q).boundingBox()));
    const [primary,left,right,saveBox,loadBox,recover,one,both] = boxes;
    if (phone) {
      assert.ok(primary.y + primary.height <= left.y && primary.width > left.width * 1.9);
      assert.equal(left.y,right.y);
      assert.ok(Math.abs(left.width-right.width) < 1);
      assert.ok(recover.y+recover.height <= one.y && one.y+one.height <= both.y);
      for (const box of boxes) assert.ok(box.height >= 44);
      for (const q of [image,folder,file,save,open]) {
        assert.ok(await el(q).evaluate(b => b.querySelector('span').getBoundingClientRect().height < 30), q+' label on one line');
      }
    }
    assert.equal(saveBox.y,loadBox.y);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth &&
      [...document.querySelectorAll('.work-session button, .dropzone button')].every(b => !b.clientWidth || b.scrollWidth <= b.clientWidth+1)));
    await hit('#restoreWorkSessionButton');
    assert.ok(await el('#restoreWorkSessionButton').isHidden());
    await el('#restoreChooseImagesButton').waitFor();
    await (await picker(phone ? file : '#restoreChooseImagesButton',phone ? 'fileFallbackInput' : 'imageInput')).setFiles(now);
    await el('#workSessionRestoreBanner').waitFor({state:'hidden'});
    const [download] = await Promise.all([page.waitForEvent('download'),hit(save)]);
    const json = await fs.readFile(await download.path());
    assert.equal(JSON.parse(json).records[0].name,'current.png');
    assert.doesNotMatch(json.toString(),/data:image/);
    await hit(restore);
    await hit('#confirmCancel');
    assert.equal((await state(current)).records[0].name,'current.png');
    await hit(restore);
    await hit('#confirmOk');
    await el('#restoreChooseFolderButton').waitFor();
    assert.equal((await state(backup)).records[0].name,'current.png');
    await (await picker('#restoreChooseFolderButton','folderInput')).setFiles(path.dirname(previous));
    await el('#workSessionRestoreBanner').waitFor({state:'hidden'});
    await (await picker(open,'workSessionImportInput')).setFiles({name:'session.json',mimeType:'application/json',buffer:json});
    await hit('#confirmOk');
    await waitSaved('current.png');
    for (const q of [clear,all]) {
      await hit(q);
      await el('#confirmDialog').waitFor();
      await page.keyboard.press('Escape');
      assert.ok(await state(current));
      assert.ok(await state(backup));
    }
    await hit(clear);
    await hit('#confirmOk');
    assert.equal(await state(current),null);
    assert.ok(await state(backup));
    assert.ok(await el(restore).isVisible());
    await hit(all);
    await hit('#confirmOk');
    assert.equal(await state(backup),null);
    assert.ok(await el(restore).isHidden());
    assert.ok(await el(all).isHidden());
    assert.deepEqual(errors,[]);
    console.log('PASS pickers, JSON, recovery, delete',locale,width);
  } finally { await page.close(); }
}
(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const dir = await fs.mkdtemp(path.join(os.tmpdir(),'sorter-actions-'));
  try {
    await fs.mkdir(path.join(dir,'album'));
    for (const width of [320,390,1348]) for (const locale of ['ja','en']) await run(browser,width,locale,dir);
  } finally {
    await browser.close();
    await fs.rm(dir,{recursive:true,force:true});
  }
})().catch(error => {console.error(error);process.exitCode=1;});
