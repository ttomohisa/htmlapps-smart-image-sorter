// Run with Playwright after building dist/index.html. No external images or services.
const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');

async function check(browser, width, language) {
  const page = await browser.newPage({viewport:{width,height:width < 700 ? 740 : 926},locale:language});
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', r => { if (/^https?:/.test(r.url())) errors.push(r.url()); });
  await page.goto(pathToFileURL(path.resolve(__dirname,'../dist/index.html')).href);
  const el = selector => page.locator(selector);
  const mobile = width <= 600;
  const results = el('[data-mobile-page="results"]');
  assert.equal(await results.isVisible(), !mobile);
  for (const key of ['Enter','Space']) {
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), el('#chooseFolderButton').press(key)]);
    assert.equal(await chooser.element().getAttribute('id'), 'folderInput');
  }
  const chips = el('#categoryList input');
  await chips.first().press('Space');
  assert.equal(await chips.first().evaluate(input => !input.checked && input === document.activeElement), true);
  await page.keyboard.press('Tab');
  assert.equal(await chips.nth(1).evaluate(input => input === document.activeElement), true);

  const data = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    canvas.getContext('2d').fillRect(20,20,88,88);
    return canvas.toDataURL().split(',')[1];
  });
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), el('#chooseImagesButton').click()]);
  await chooser.setFiles({name:'square.png',mimeType:'image/png',buffer:Buffer.from(data,'base64')});
  await el('#classifyButton').click();
  await el('#zipButton:enabled').waitFor({timeout:60000});
  assert.ok(await results.isVisible());
  const [download] = await Promise.all([page.waitForEvent('download'),el('#zipButton').click()]);
  assert.equal(await download.failure(), null);
  await el('#sortOtherImagesButton').click();
  await el('#confirmCancel').click();
  assert.ok(await results.isVisible());
  assert.equal(await el('#imageCount').textContent(), '1');
  await el('#sortOtherImagesButton').click();
  await el('#confirmOk').click();
  await el('#chooseImagesButton').waitFor();
  assert.equal(await el('#imageCount').textContent(), '0');
  assert.equal(await results.isVisible(), !mobile);
  assert.deepEqual(errors, []);
  await page.close();
  console.log('PASS sorting, ZIP and reset', width, language);
}
(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    for (const [width,language] of [[1348,'ja'],[320,'en'],[600,'ja'],[601,'en'],[700,'ja'],[701,'en']]) {
      await check(browser,width,language);
    }
  } finally { await browser.close(); }
})().catch(error => {console.error(error);process.exitCode=1;});
