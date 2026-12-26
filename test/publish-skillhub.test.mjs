import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import {
  parseSkillVersion,
  skillHubMetadata,
  stageLicenses,
  submitSkill,
} from '../scripts/publish-skillhub.mjs';

test('parses semver version from SKILL.md frontmatter and builds SkillHub metadata', () => {
  const skill =
    '---\nname: video-downloader\nversion: "0.1.0"\ndescription: Example\n---\n# 视频下载（Video Downloader）\n\nversion: body\n';
  assert.equal(parseSkillVersion(skill, 'video-downloader'), '0.1.0');
  const result = skillHubMetadata(skill, 'video-downloader');
  assert.equal(result.slug, 'mearl-video-downloader');
  assert.equal(result.version, '0.1.0');
  assert.match(result.markdown, /version: "0\.1\.0"\n/);
  assert.match(result.markdown, /slug: mearl-video-downloader\n/);
  assert.match(result.markdown, /displayName: "Mearl 视频下载（Video Downloader）"\n/);
  assert.match(result.markdown, /license: MIT\n/);
  assert.match(result.markdown, /homepage: https:\/\/github\.com\/F-loat\/mearl-skills\n/);
  assert.match(result.markdown, /---\n# 视频下载（Video Downloader）\n\nversion: body\n$/);
});

test('rejects missing or non-semver versions in SKILL.md', () => {
  const invalid = '---\nname: demo\nversion: "v1.0"\n---\n# Demo\n';
  assert.throws(() => parseSkillVersion(invalid, 'demo'), /valid semver version/);
});

test('skips a conflict only when the publishing account already submitted that version', async () => {
  const publish = () => ({ ok: false, result: { status: 409, error: 'Slug conflict' } });
  assert.deepEqual(await submitSkill(publish, async () => true), { status: 'already submitted' });
  await assert.rejects(() => submitSkill(publish, async () => false), /Slug conflict/);
});

test('accepts a successful CLI exit without a top-level skill ID or review status', async () => {
  const publish = () => ({ ok: true, result: { success: true } });
  const result = await submitSkill(publish);
  assert.equal(result.status, 'submitted');
});

test('stages license texts with extensions that SkillHub accepts', async () => {
  const root = await mkdtemp(join(tmpdir(), 'skillhub-test-'));
  try {
    const skill = join(root, 'skill');
    const assets = join(skill, 'assets');
    const license = join(root, 'LICENSE');
    const bundled = join(assets, 'third-party.LICENSE');
    await mkdir(assets, { recursive: true });
    await writeFile(license, 'MIT license');
    await writeFile(bundled, 'Third-party license');
    await stageLicenses(skill, license);
    assert.equal(await readFile(license, 'utf8'), 'MIT license');
    assert.equal(await readFile(join(skill, 'LICENSE.txt'), 'utf8'), 'MIT license');
    assert.equal(await readFile(`${bundled}.txt`, 'utf8'), 'Third-party license');
    await assert.rejects(() => readFile(bundled), { code: 'ENOENT' });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('retries rate limits using the advertised delay with bounded attempts', async () => {
  const delays = [];
  const delay = async ms => {
    delays.push(ms);
  };
  const limited = { ok: false, result: { status: 429, body: { retryAfter: 3 }, error: 'Rate limited' } };
  const accepted = { ok: true, result: { status: 'pending_review', publicUrl: 'https://example.com/skill' } };
  let calls = 0;
  const publish = () => (calls++ === 0 ? limited : accepted);
  assert.deepEqual(await submitSkill(publish, null, delay), accepted.result);
  assert.deepEqual(delays, [3000]);

  let alwaysCalls = 0;
  const alwaysLimited = () => {
    alwaysCalls++;
    return limited;
  };
  await assert.rejects(() => submitSkill(alwaysLimited, null, delay), /Rate limited/);
  assert.equal(alwaysCalls, 3);
});
