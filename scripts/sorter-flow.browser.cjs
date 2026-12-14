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
  assert.equal(await el('#categoryCount').innerText(), '8');
  assert.equal(await el('#classifyButton').isDisabled(), true);
  assert.equal(await el('.classify-hint').isVisible(), true);
  assert.equal(await el('#runtimeLine').isVisible(), false);
  assert.equal(await el('.workflow-number').count(), 3);
  assert.equal(await el('.section-title .workflow-number').count(), 3);
  for (const key of ['Enter','Space']) {
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), el('#chooseFolderButton').press(key)]);
    assert.equal(await chooser.element().getAttribute('id'), 'folderInput');
  }
  const chips = el('#categoryList input');
  await chips.first().press('Space');
  assert.equal(await el('#categoryCount').innerText(), '7');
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
  assert.equal(await el('.classify-hint').isVisible(), false);
  assert.equal(await el('#workflowStepImages').evaluate(node => node.classList.contains('is-complete')), true);
  if (width === 320 || width === 1348) {
    // Selecting an extra category still counts after collapsing the disclosure.
    for (let i = 1; i < 7; i++) await chips.nth(i).press('Space');
    assert.equal(await el('#categoryCount').innerText(), '1');
    assert.ok(await el('#classifyButton').isDisabled());
    assert.ok(await el('.classify-hint').isVisible());
    await el('#categoryMoreSummary').click();
    await el('#moreCategoryList input').first().press('Space');
    await el('#categoryMoreSummary').click();
    assert.equal(await el('#categoryCount').innerText(), '2');
    assert.ok(await el('#classifyButton').isEnabled());
    assert.equal(await el('.classify-hint').isVisible(), false);
  }
  await el('#classifyButton').click();
  await el('#zipButton:enabled').waitFor({timeout:60000});
  assert.ok(await results.isVisible());
  await el('#helpButton').click();
  assert.equal(await el('#helpDialog #runtimeDetail').innerText(), 'WASM');
  await page.keyboard.press('Escape');
  if (width <= 700) {
    const toggle = el('.mobile-card-toggle').first();
    await toggle.click();
    assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
    await el('.alternate-matches > summary').first().click();
    for (const selector of ['.mobile-card-toggle', '.mobile-card-details .select', '.alternate-matches > summary', '.quick-move button']) {
      const hit = el(selector).first();
      assert.ok(await hit.evaluate(node => parseFloat(getComputedStyle(node).fontSize) >= 11 && node.getBoundingClientRect().height >= 36), selector);
    }
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await el('.quick-move button').first().click();
    assert.equal(await el('#sortingChangedCount').textContent(), '1');
    await toggle.click();
  }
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
