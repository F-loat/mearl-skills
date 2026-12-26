import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import {
  clawHubMetadata,
  parseSkillVersion,
  submitClawHubSkill,
  writeClawHubConfig,
} from '../scripts/publish-clawhub.mjs';

test('parses semver version and builds ClawHub metadata preserving Skill body', () => {
  const skill =
    '---\nname: video-downloader\nversion: "0.1.0"\ndescription: Example\n---\n# 视频下载（Video Downloader）\n\nversion: body\n';
  assert.equal(parseSkillVersion(skill, 'video-downloader'), '0.1.0');
  const result = clawHubMetadata(skill, 'video-downloader');
  assert.equal(result.slug, 'mearl-video-downloader');
  assert.equal(result.version, '0.1.0');
  assert.equal(result.displayName, 'Mearl 视频下载（Video Downloader）');
  assert.match(result.markdown, /version: "0\.1\.0"\n/);
  assert.match(result.markdown, /---\n# 视频下载（Video Downloader）\n\nversion: body\n$/);
});

test('does not duplicate the Mearl prefix when already present', () => {
  const skill = '---\nname: mearl-demo\nversion: "1.2.3"\ndescription: Demo\n---\n# Mearl Demo\n\nBody\n';
  const result = clawHubMetadata(skill, 'mearl-demo');
  assert.equal(result.slug, 'mearl-demo');
  assert.equal(result.displayName, 'Mearl Demo');
});

test('skips a conflict only when the registry already has that version', async () => {
  const publish = () => ({ ok: false, error: 'HTTP 409: Version 0.1.0 already exists' });
  assert.deepEqual(await submitClawHubSkill(publish, async () => true), { status: 'already published' });
  await assert.rejects(() => submitClawHubSkill(publish, async () => false), /already exists/);
});

test('returns published or pending-publication status on success', async () => {
  const publish = () => ({
    ok: true,
    result: { ok: true, status: 'pending-publication', versionId: 'ver_123' },
  });
  assert.deepEqual(await submitClawHubSkill(publish), {
    status: 'pending-publication',
    versionId: 'ver_123',
  });
});

test('retries rate limits with a bounded number of attempts', async () => {
  const delays = [];
  const delay = async ms => {
    delays.push(ms);
  };
  const limited = { ok: false, error: 'HTTP 429 Too Many Requests' };
  const accepted = { ok: true, result: { ok: true, status: 'published', versionId: 'ver_456' } };
  let calls = 0;
  const publish = () => (calls++ === 0 ? limited : accepted);
  assert.deepEqual(await submitClawHubSkill(publish, null, delay), {
    status: 'published',
    versionId: 'ver_456',
  });
  assert.deepEqual(delays, [30_000]);

  let alwaysCalls = 0;
  const alwaysLimited = () => {
    alwaysCalls++;
    return limited;
  };
  await assert.rejects(() => submitClawHubSkill(alwaysLimited, null, delay), /429/);
  assert.equal(alwaysCalls, 3);
});

test('writes an isolated ClawHub config file with owner-only permissions', async () => {
  const root = await mkdtemp(join(tmpdir(), 'clawhub-config-test-'));
  try {
    const configPath = join(root, 'config.json');
    await writeClawHubConfig(configPath, 'clh_test_token');
    const parsed = JSON.parse(await readFile(configPath, 'utf8'));
    assert.deepEqual(parsed, { registry: 'https://clawhub.ai', token: 'clh_test_token' });
    if (process.platform !== 'win32') {
      const info = await stat(configPath);
      assert.equal(info.mode & 0o777, 0o600);
    }
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
