// Build dist/index.html first. A loopback server pauses the real standalone HTML
// mid-response: this must not be replaced with a page.goto(..., waitUntil:'load') test.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const {chromium} = require('playwright');
const html = fs.readFileSync(path.resolve(__dirname,'../dist/index.html'));
const prefix = 384 * 1024;
assert.ok(html.length > prefix * 2, 'Use the built app, not the template');
const marker = '<script type="application/json" id="assetData">';
const start = html.indexOf(marker) + marker.length;
assert.ok(start > marker.length && start < prefix, 'UI script must run before the large embedded block');
const cut = start + Math.ceil((html.indexOf('</script>',start) - start) / 2);
let stream, serveWhole, truncated;
const server = http.createServer((request,response) => {
  if (request.url === '/boot') {
    response.writeHead(200, {'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});
    response.end(html.subarray(0,html.indexOf('<script>')));
    return;
  }
  if (serveWhole) {
    response.writeHead(200, {'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});
    response.end(html);
    return;
  }
  response.writeHead(200, {'Content-Type':'text/html; charset=utf-8','Content-Length':truncated ? cut : html.length,'Cache-Control':'no-store'});
  response.write(html.subarray(0,prefix));
  stream = response;
});

async function check(browser, origin, width, language, mode) {
  const page = await browser.newPage({locale:language,viewport:{width,height:844}});
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => {
    if (/^https?:/.test(request.url()) && (!request.isNavigationRequest() || new URL(request.url()).origin !== origin)) {
      errors.push(request.url());
    }
  });
  page.setDefaultTimeout(6000);
  const el = selector => page.locator(selector);
  try {
    serveWhole = false;
    truncated = mode === 'truncated';
    await page.clock.install();
    await page.goto(origin + '/#accuracy-test', {waitUntil:'commit'});
    await el('#chooseImagesButton').waitFor();
    await page.waitForFunction(() => document.querySelector('#categoryCount').textContent === '8');
    assert.equal(await page.evaluate(() => document.readyState), 'loading');
    assert.ok(await el('#startupStatus').isVisible());
    assert.match(await el('#startupStatus').innerText(), language === 'ja' ? /AI/ : /Loading/);
    await el('#helpButton').click();
    assert.ok(await el('#helpDialog').isVisible());
    await page.keyboard.press('Escape');
    await el('#languageButton').click();
    assert.match(await el('#startupStatus').innerText(), language === 'ja' ? /Loading/ : /読み込み/);
    await el('#languageButton').click();
    await el('#categoryList input').first().press('Space');
    assert.equal(await el('#categoryCount').textContent(),'7');
    const [picker] = await Promise.all([page.waitForEvent('filechooser'),el('#chooseImagesButton').click()]);
    const png = await page.evaluate(() => document.createElement('canvas').toDataURL().split(',')[1]);
    await picker.setFiles({name:'blank.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
    assert.equal(await el('#imageCount').textContent(),'1');
    assert.ok(await el('#classifyButton').isDisabled());
    assert.ok(await el('#classifyHint').isVisible());
    assert.ok(await el('[data-benchmark-count]').first().isDisabled());
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

    if (truncated) {
      // A valid HTTP response ending inside the data block must fail closed.
      stream.end(html.subarray(prefix,cut));
      await page.waitForLoadState();
      assert.ok(await el('#startupStatus.is-error').isVisible());
    } else {
      stream.write(html.subarray(prefix,cut));
      await page.waitForFunction(() => document.querySelector('#startupPercent').textContent === '50%');
      if (mode === 'interrupt') {
        // A broken connection may leave readyState at "loading" forever.
        const failed = page.waitForEvent('requestfailed', request => request.isNavigationRequest());
        stream.destroy();
        await failed;
      }
      await page.clock.fastForward(20000);
    }
    await el('#startupReload').waitFor();
    if (mode !== 'resume') {
      assert.ok(await el('#classifyButton').isDisabled());
      assert.equal(await el('#imageCount').textContent(),'1');
      await el('#startupReload').click();
      await el('#confirmCancel').click();
      assert.equal(await el('#imageCount').textContent(),'1');
      // The next navigation supplies the complete document instead.
      serveWhole = true;
      await el('#startupReload').click();
      await Promise.all([page.waitForNavigation(),el('#confirmOk').click()]);
      assert.ok(await el('#startupStatus').isHidden());
      assert.equal(await el('#categoryCount').textContent(),'8');
    } else {
      stream.end(html.subarray(cut));
      await page.waitForLoadState();
      assert.ok(await el('#startupStatus').isHidden());
      assert.ok(await el('#classifyButton').isEnabled());
      assert.equal(await el('#imageCount').textContent(),'1');
      assert.equal(await el('#categoryCount').textContent(),'7');
      await el('#classifyButton').click();
      await el('#zipButton:enabled').waitFor({timeout:60000});
    }
    assert.deepEqual(errors,[]);
    console.log('PASS cold start',width,language,mode);
  } finally {
    stream?.destroy();
    await page.close();
  }
}

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
    const origin = 'http://127.0.0.1:' + server.address().port;
    const boot = await browser.newPage({locale:'en'});
    await boot.goto(origin+'/boot');
    assert.ok(await boot.locator('#startupReload').isVisible(), 'a truncated app must still offer reload');
    assert.equal(await boot.locator('html').getAttribute('lang'),'en');
    assert.ok(await boot.locator('.layout[inert]').count());
    await boot.close();
    console.log('PASS interrupted before application script');
    await check(browser,origin,320,'ja','resume');
    await check(browser,origin,1348,'en','interrupt');
    await check(browser,origin,393,'ja','truncated');
  } finally {
    await browser.close();
    server.close();
  }
})().catch(error => {console.error(error);process.exitCode=1});
