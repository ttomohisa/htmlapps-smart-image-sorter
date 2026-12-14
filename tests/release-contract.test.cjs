// Run against the same entry points used by github-script. Fake GitHub, never tag a real repo.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8').replaceAll('\r\n', '\n');
const version = JSON.parse(read('app.config.json')).version;
const tag = 'v' + version;
const prefix = 'htmlapps-smart-image-sorter-' + tag;
const files = [prefix + '.html', prefix + '.zip', 'SHA256SUMS.txt'];
const hash = data => crypto.createHash('sha256').update(data).digest('hex');
const body = ['standalone', 'bundle'];
body.push(body.map((data, i) => hash(data) + '  ' + files[i] + '\n').join(''));

test('app, docs and release downloads use the configured version', () => {
  assert.match(version, /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/);
  assert.equal(read('CHANGELOG.md').match(/^## (\S+) - \d{4}-\d\d-\d\d/m)?.[1], version);
  assert.ok(read('APP_SPEC.md').includes('Version: **' + version + '**'));
  const notes = read('docs/releases/' + tag + '.md');
  assert.ok(notes.startsWith('# Smart Image Sorter ' + tag));
  for (const file of files) assert.ok(notes.includes(file));
  for (const file of ['README.md', 'README.ja.md']) {
    assert.ok(read(file).includes('(docs/releases/' + tag + '.md)'));
  }
  const html = read('src/index.template.html');
  assert.ok(html.includes('id="buildVersion">' + version + '<'));
  assert.ok(html.includes('id="footerVersion">' + tag + '<'));
});

test('publish only validated main builds; keep write permission out of the builder', () => {
  const yml = read('.github/workflows/release.yml');
  assert.match(yml, /^  push:\s+branches: \[main\]\s+paths: \[app.config.json\]/m);
  assert.match(yml, /^  workflow_dispatch:/m);
  assert.doesNotMatch(yml, /pull_request|v\d+\.\d+\.\d+/);
  assert.match(yml, /github\.ref == 'refs\/heads\/main'/);
  assert.match(yml, /needs\.build\.outputs\.tag != ''/);
  const [builder, publisher] = yml.split('\n  publish:\n');
  assert.doesNotMatch(builder, /contents: write/);
  assert.match(builder, /contents: read/);
  assert.match(builder, /release\.cjs'\)\.prepare/);
  assert.match(builder, /tools\/package-release\.ps1/);
  assert.match(publisher, /contents: write/);
  assert.match(publisher, /release\.cjs'\)\.publish/);
  assert.equal((yml.match(/ref: \$\{\{ github\.sha \}\}/g) || []).length, 2);
  assert.equal((yml.match(/persist-credentials: false/g) || []).length, 2);
  assert.match(read('.github/workflows/build-standalone.yml'), /tools\/package-release\.ps1/);
});

test('release package uses the generated HTML, not the stale checked-in copy', () => {
  const script = read('tools/package-release.ps1');
  assert.match(script, /dist\/index\.html/);
  assert.match(script, /htmlapps-smart-image-sorter-v\$version/);
  assert.match(script, /SHA256SUMS\.txt/);
  assert.match(script, /Get-FileHash/);
  assert.match(script, /Compress-Archive/);
  assert.match(script, /smart-image-sorter\.html.*Stale root HTML/);
});

const sha = 'a'.repeat(40), before = 'b'.repeat(40);
const context = {repo: {owner: 'user', repo: 'project'}, sha, ref: 'refs/heads/main', eventName: 'push', payload: {before}};
const notFound = () => { throw Object.assign(new Error('missing'), {status: 404}); };
const existing = () => ({tag_name: tag, draft: false, prerelease: false,
  assets: files.map((name, i) => ({name, state: 'uploaded', size: body[i].length, digest: 'sha256:' + hash(body[i])}))});
function fixture(overrides = {}) {
  const state = {tagSha: null, release: null, previous: '1.0.6', main: sha, writes: [], ...overrides};
  const git = {
    async getRef({ref}) {
      if (ref === 'heads/main') return {data: {ref:'refs/' + ref, object:{type:'commit', sha:state.main}}};
      assert.equal(ref, 'tags/' + tag);
      if (state.tagError) throw state.tagError;
      if (!state.tagSha) return notFound();
      return {data:{ref:'refs/' + ref, object:{type:state.annotated ? 'tag' : 'commit', sha:state.tagSha}}};
    },
    async getTag({tag_sha}) { assert.equal(tag_sha, state.tagSha); return {data:{object:{type:'commit', sha:state.annotated}}}; },
    async createRef({ref, sha:target}) {
      state.writes.push([ref, target]);
      state.tagSha = state.createRace ? before : target;
    }
  };
  const repos = {
    async getContent({ref, path}) {
      assert.equal(ref, before); assert.equal(path, 'app.config.json');
      return {data:{content:Buffer.from(JSON.stringify({version:state.previous})).toString('base64')}};
    },
    async getReleaseByTag({tag:requested}) {
      assert.equal(requested, tag);
      if (state.releaseError) throw state.releaseError;
      return state.release ? {data:state.release} : notFound();
    },
    listReleases: 'list'
  };
  const github = {rest:{git, repos}, async paginate(fn) {
    assert.equal(fn, 'list'); if (state.listError) throw state.listError;
    return state.draft ? [{tag_name:tag, draft:true}] : [];
  }};
  const args = {github, context, version, readFile(name) {
    const i = files.indexOf(name.replace(/^release-files\//, ''));
    assert.ok(i >= 0, name);
    return Buffer.from(state.corrupt === i ? 'damaged' : body[i]);
  }, run(program, argv) {
    assert.equal(program, 'gh');
    state.writes.push(argv);
    state.release = existing();
    if (state.badUpload) state.release.assets[1].digest = 'sha256:' + '0'.repeat(64);
  }};
  return {state, args};
}

test('a main version bump creates one exact tag, attaches all assets, and is safe to rerun', async () => {
  const {prepare, publish} = require('../.github/scripts/release.cjs');
  const {state, args} = fixture();
  assert.equal(await prepare(args), tag);
  await publish(args);
  assert.deepEqual(state.writes[0], ['refs/tags/' + tag, sha]);
  const argv = state.writes[1];
  assert.deepEqual(argv.slice(0, 3), ['release', 'create', tag]);
  assert.ok(argv.includes('--verify-tag'));
  for (const file of files) assert.ok(argv.includes('release-files/' + file));
  assert.equal(argv[argv.indexOf('--notes-file') + 1], 'docs/releases/' + tag + '.md');
  assert.equal(await prepare(args), '');
  await publish(args);
  assert.equal(state.writes.length, 2);
});

test('unchanged versions skip, downgrade and invalid input fail; dispatch must still be on main', async () => {
  const {prepare, publish} = require('../.github/scripts/release.cjs');
  const {state, args} = fixture({previous:version});
  assert.equal(await prepare(args), '');
  assert.equal(await prepare({...args, context:{...context, eventName:'workflow_dispatch', payload:{}}}), tag);
  for (const v of ['01.2.3', '1.2.3; exit', '1.2.3\n', 'v1.2.3', null]) {
    await assert.rejects(prepare({...args, version:v}));
  }
  state.previous = '99.99.99';
  await assert.rejects(prepare(args));
  for (const ctx of [{...context, ref:'refs/heads/topic'}, {...context, eventName:'pull_request'}]) {
    await assert.rejects(prepare({...args, context:ctx}));
    await assert.rejects(publish({...args, context:ctx}));
  }
  assert.equal(state.writes.length, 0);
});

test('recover from an already-created lightweight or annotated tag only at this commit', async () => {
  const {publish} = require('../.github/scripts/release.cjs');
  for (const extra of [{tagSha:sha}, {tagSha:before, annotated:sha}]) {
    const {state, args} = fixture(extra);
    await publish(args);
    assert.equal(state.writes.length, 1);
    assert.deepEqual(state.writes[0].slice(0, 3), ['release', 'create', tag]);
  }
});

test('unexpected statuses, incomplete releases, drafts, conflicts and damaged files never reach tag or release writes', async () => {
  const {publish} = require('../.github/scripts/release.cjs');
  for (const options of [
    {main:before}, {tagSha:before}, {tagSha:sha, annotated:before}, {draft:true},
    {tagError:{status:403}}, {releaseError:{status:503}}, {listError:new Error('timeout')},
    {release:existing()}, {tagSha:before, release:existing()}, {tagSha:sha, release:{...existing(), assets:[]}},
    {corrupt:0}, {corrupt:1}, {corrupt:2}
  ]) {
    const {state, args} = fixture(options);
    await assert.rejects(publish(args), undefined, JSON.stringify(options));
    assert.equal(state.writes.length, 0);
  }
});

test('reject tag changes before creating the release, and reject mismatched uploaded digests', async () => {
  const {publish} = require('../.github/scripts/release.cjs');
  for (const [options, count] of [[{createRace:true}, 1], [{badUpload:true}, 2]]) {
    const {state, args} = fixture(options);
    await assert.rejects(publish(args));
    assert.equal(state.writes.length, count);
  }
});
