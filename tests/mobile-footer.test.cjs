const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const html = read('src/index.template.html');
const config = JSON.parse(read('app.config.json'));

test('footer links to this app and shows the app license and version', () => {
  const footer = html.match(/<footer>([\s\S]*?)<\/footer>/)[1];
  assert.ok(footer.includes('id="footerVersion">v' + config.version));
  assert.match(footer, /MIT License/);
  assert.ok(footer.includes('href="https://github.com/' + config.repository.owner + '/' + config.repository.name + '"'));
});

test('Help ends with expandable build and license information on all screens', () => {
  const help = html.match(/<dialog id="helpDialog"[^>]*>([\s\S]*?)<\/dialog>/)[1];
  const info = help.match(/<details class="build-details">([\s\S]*?)<\/details>\s*<\/div>\s*$/)?.[1];
  assert.ok(info);
  assert.match(info, /<svg class="about-icon"/);
  assert.ok(info.includes('id="buildVersion">' + config.version));
  assert.match(info, /id="builtAt"/);
  assert.ok(info.includes(read('LICENSE').trim()));
  assert.match(html, /BUILD_MANIFEST\.builtAtUtc/);
});
