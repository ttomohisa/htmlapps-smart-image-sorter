'use strict';
// Only the publish job on main receives contents:write. The downloaded bundle is data, never code.
const {readFileSync} = require('node:fs');
const {createHash} = require('node:crypto');
const {execFileSync} = require('node:child_process');

function stable(value) {
  if (typeof value !== 'string' || !/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(value)) {
    throw new Error('Expected a stable MAJOR.MINOR.PATCH in app.config.json');
  }
  return value.split('.').map(BigInt);
}

function target({context, version = require('../../app.config.json').version}) {
  if (context.ref !== 'refs/heads/main' || !['push', 'workflow_dispatch'].includes(context.eventName) ||
      !/^[0-9a-f]{40}$/.test(context.sha)) throw new Error('Only an exact main commit can be released');
  stable(version);
  const tag = 'v' + version;
  const prefix = 'htmlapps-smart-image-sorter-' + tag;
  return {version, tag, files:[prefix + '.html', prefix + '.zip', 'SHA256SUMS.txt']};
}

// A network error or a rate/permission failure must never be treated as a missing tag/release.
async function lookup(request) {
  try { return (await request).data; }
  catch (error) { if (error.status === 404) return null; throw error; }
}

async function releaseByTag({github, context}, tag) {
  return lookup(github.rest.repos.getReleaseByTag({...context.repo, tag}));
}

async function hasTag({github, context}, tag) {
  const ref = 'tags/' + tag;
  const match = await lookup(github.rest.git.getRef({...context.repo, ref}));
  if (match === null) return false;
  if (match.ref !== 'refs/' + ref) throw new Error('Unexpected ref for ' + tag);
  let object = match.object;
  if (object.type === 'tag') {
    object = (await github.rest.git.getTag({...context.repo, tag_sha:object.sha})).data.object;
  }
  if (object.type !== 'commit' || object.sha !== context.sha) {
    throw new Error('Refusing to move ' + tag + ' from another commit');
  }
  return true;
}

function verifyRelease(release, {tag, files}, hashes) {
  if (!release || release.tag_name !== tag || release.draft || release.prerelease) {
    throw new Error('Expected a published stable release for ' + tag);
  }
  for (const file of files) {
    const asset = release.assets.find(a => a.name === file);
    if (!asset || asset.state !== 'uploaded' || !(asset.size > 0)) throw new Error('Incomplete asset: ' + file);
    if (hashes && asset.digest !== 'sha256:' + hashes[file]) throw new Error('Upload digest mismatch: ' + file);
  }
}

async function prepare(args) {
  const {github, context} = args;
  const candidate = target(args);
  if (context.eventName === 'push') {
    const before = context.payload.before;
    if (!/^[0-9a-f]{40}$/.test(before)) throw new Error('Missing previous main SHA');
    const {data} = await github.rest.repos.getContent({...context.repo, ref:before, path:'app.config.json'});
    const previous = JSON.parse(Buffer.from(data.content, 'base64').toString('utf8')).version;
    if (previous === candidate.version) return '';
    const prior = stable(previous);
    const next = stable(candidate.version);
    const changed = next.findIndex((v, i) => v !== prior[i]);
    if (next[changed] < prior[changed]) throw new Error('Release version must increase');
  }
  const tagged = await hasTag(args, candidate.tag);
  const existing = await releaseByTag(args, candidate.tag);
  if (existing === null) return candidate.tag;
  if (!tagged) throw new Error('Release exists without a matching tag');
  verifyRelease(existing, candidate);
  return '';
}

async function publish(args) {
  const {github, context, readFile = readFileSync, run = execFileSync} = args;
  const candidate = target(args);
  const {tag, files} = candidate;
  const paths = files.map(file => 'release-files/' + file);
  const hashes = Object.fromEntries(files.map((file, i) =>
    [file, createHash('sha256').update(readFile(paths[i])).digest('hex')]));
  const expected = files.slice(0, 2).map(file => hashes[file] + '  ' + file + '\n').join('');
  if (readFile(paths[2]).toString('utf8').replaceAll('\r\n', '\n') !== expected) {
    throw new Error('SHA256SUMS.txt must match both verified downloads');
  }

  const checkMain = async () => {
    const {data} = await github.rest.git.getRef({...context.repo, ref:'heads/main'});
    if (data.object.sha !== context.sha) throw new Error('Main advanced during the build; refusing to publish');
  };
  const tagged = await hasTag(args, tag);
  const existing = await releaseByTag(args, tag);
  if (existing !== null) {
    if (!tagged) throw new Error('Release exists without a matching tag');
    verifyRelease(existing, candidate);
    return; // A rerun has a new build timestamp. Never replace published assets.
  }
  // The by-tag endpoint excludes drafts. An interrupted gh upload can leave one behind.
  const all = await github.paginate(github.rest.repos.listReleases, {...context.repo, per_page:100});
  if (all.some(r => r.tag_name === tag)) throw new Error('Review the existing release or draft for ' + tag);

  await checkMain();
  if (!tagged) await github.rest.git.createRef({...context.repo, ref:'refs/tags/' + tag, sha:context.sha});
  if (!await hasTag(args, tag)) throw new Error('Release tag not found: ' + tag);
  await checkMain();
  run('gh', ['release', 'create', tag, ...paths, '--repo', context.repo.owner + '/' + context.repo.repo,
    '--verify-tag', '--target', context.sha, '--title', 'Smart Image Sorter ' + tag,
    '--notes-file', 'docs/releases/' + tag + '.md', '--latest'], {stdio:'inherit'});
  if (!await hasTag(args, tag)) throw new Error('Published tag not found: ' + tag);
  verifyRelease(await releaseByTag(args, tag), candidate, hashes);
}

module.exports = {prepare, publish, releaseByTag};
