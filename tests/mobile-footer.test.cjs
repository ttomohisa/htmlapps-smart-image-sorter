const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const html = read('src/index.template.html');
const config = JSON.parse(read('app.config.json'));

test('footer links to this app and shows the app license and version', () => {
  const footer = html.match(/<footer data-bk-footer>([\s\S]*?)<\/footer>/)[1];
  assert.ok(footer.includes('id="footerVersion">v' + config.version));
  assert.match(footer, /(?:MIT License|<!--BK:LICENSE-->)/);
  assert.ok(footer.includes('href="https://github.com/' + config.repository.owner + '/' + config.repository.name + '"'));
});

test('Help ends with expandable build and license information on all screens', () => {
  const help = html.match(/<dialog id="helpDialog"[^>]*>([\s\S]*?)<\/dialog>/)[1];
  const info = help.match(/<details data-bk-about class="build-details">([\s\S]*?)<\/details>\s*<\/div>\s*$/)?.[1];
  assert.ok(info);
  assert.match(info, /<svg class="about-icon"/);
  assert.ok(info.includes('id="buildVersion">' + config.version));
  assert.match(info, /id="builtAt"/);
  assert.ok(info.includes(read('LICENSE').trim()));
  assert.match(html, /BUILD_MANIFEST\.builtAtUtc/);
});

test('the footer identifies the main license', () => {
  const dir = require('node:path').join(__dirname, '..');
  const read = f => require('node:fs').readFileSync(require('node:path').join(dir,f), 'utf8');
  assert.equal(JSON.parse(read('src/app-info.json')).license, 'MIT License');
  const footer = read('src/index.template.html').match(/<footer\b[\s\S]*?<\/footer>/)[0];
  assert.ok(footer.includes('<!--BK:LICENSE-->') || footer.includes('MIT License'));
  assert.ok(read('LICENSE').includes('MIT License'));
});
