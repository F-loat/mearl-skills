import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { appendHistory, downloadTempRoot, readState, removeHistory, updateSettings } from '../skills/video-downloader/scripts/store.mjs';
import {
  buildFormatArgs,
  buildOutputArgs,
  detectPlatform,
  formatNetscapeCookies,
  formatYtdlpError,
  isCookieReadError,
  isTwitterUrl,
  parseProgressLine,
  resolveCookieBrowser,
  resolveCookieDomains,
  summarizeQualities,
  validateVideoUrl,
} from '../skills/video-downloader/scripts/ytdlp.mjs';

test('validateVideoUrl accepts http/https URLs, normalizes Douyin modal_id URLs and rejects unsafe inputs', () => {
  assert.equal(
    validateVideoUrl(' https://www.bilibili.com/video/BV1xx411c7mD '),
    'https://www.bilibili.com/video/BV1xx411c7mD',
  );
  assert.equal(
    validateVideoUrl('https://www.douyin.com/jingxuan?modal_id=7713151765624950058'),
    'https://www.douyin.com/video/7713151765624950058',
  );
  assert.throws(() => validateVideoUrl('file:///etc/passwd'));
  assert.throws(() => validateVideoUrl('--exec=evil'));
  assert.throws(() => validateVideoUrl('https://example.com/a\n--yes'));
});

test('detectPlatform recognizes major video platforms', () => {
  assert.equal(detectPlatform('https://www.bilibili.com/video/BV1xx411c7mD'), 'Bilibili');
  assert.equal(detectPlatform('https://www.douyin.com/video/123456'), '抖音');
  assert.equal(detectPlatform('https://www.instagram.com/reel/abc/'), 'Instagram');
  assert.equal(detectPlatform('https://youtu.be/dQw4w9WgXcQ'), 'YouTube');
});

test('summarizeQualities deduplicates heights in descending order', () => {
  const qualities = summarizeQualities([
    { height: 720, vcodec: 'avc1', filesize: 1000 },
    { height: 1080, vcodec: 'avc1', filesize: 2000, fps: 60 },
    { height: 1080, vcodec: 'vp9', filesize: 1500, fps: 30 },
    { height: 2160, vcodec: 'av01', filesize: 5000 },
    { height: 1080, vcodec: 'none', filesize: 9999 },
  ]);
  assert.deepEqual(
    qualities.map(q => q.id),
    ['2160p', '1080p', '720p'],
  );
  assert.equal(qualities[0].label, '2160p (4K)');
  assert.equal(qualities[1].fps, 60);
});

test('parseProgressLine parses download percentage and merger states', () => {
  assert.deepEqual(
    parseProgressLine('[download]  45.2% of ~24.30MiB at  4.10MiB/s ETA 00:04'),
    { stage: 'downloading', percent: 45.2, total: '24.30MiB', speed: '4.10MiB/s', eta: '00:04' },
  );
  assert.deepEqual(parseProgressLine('[Merger] Merging formats into "demo.mp4"'), {
    stage: 'merging',
    percent: 100,
  });
  assert.equal(parseProgressLine('random output'), null);
});

test('buildFormatArgs produces safe yt-dlp format flags', () => {
  assert.deepEqual(buildFormatArgs('best', true), [
    '-f',
    'bestvideo+bestaudio/best',
    '--merge-output-format',
    'mp4',
  ]);
  assert.deepEqual(buildFormatArgs('1080p', true), [
    '-f',
    'bestvideo[height<=1080]+bestaudio/best[height<=1080]/best',
    '--merge-output-format',
    'mp4',
  ]);
  assert.deepEqual(buildFormatArgs('audio', true), [
    '-f',
    'bestaudio/best',
    '-x',
    '--audio-format',
    'mp3',
    '--audio-quality',
    '0',
  ]);
});

test('isCookieReadError recognizes browser cookie database access failures', () => {
  assert.equal(isCookieReadError('ERROR: Could not copy Chrome cookie database'), true);
  assert.equal(isCookieReadError('PermissionError: Failed to decrypt with DPAPI'), true);
  assert.equal(isCookieReadError('ERROR: Video unavailable'), false);
});

test('resolveCookieBrowser defaults to no cookies and enables fallback for explicit browsers', () => {
  assert.deepEqual(resolveCookieBrowser(undefined), { browser: '', allowFallback: false });
  assert.deepEqual(resolveCookieBrowser('none'), { browser: '', allowFallback: false });
  assert.deepEqual(resolveCookieBrowser('auto'), { browser: '', allowFallback: false });
  assert.deepEqual(resolveCookieBrowser('firefox'), { browser: 'firefox', allowFallback: true });
  assert.deepEqual(resolveCookieBrowser('Chrome'), { browser: 'chrome', allowFallback: true });
});

test('isTwitterUrl matches x.com and twitter.com hosts', () => {
  assert.equal(isTwitterUrl('https://x.com/example/status/1234567890'), true);
  assert.equal(isTwitterUrl('https://mobile.twitter.com/user/status/123'), true);
  assert.equal(isTwitterUrl('https://www.bilibili.com/video/BV1xx411c7mD'), false);
});

test('resolveCookieDomains and formatNetscapeCookies produce yt-dlp compatible cookie files', () => {
  assert.deepEqual(resolveCookieDomains('https://x.com/user/status/123'), ['x.com', 'twitter.com']);
  assert.deepEqual(resolveCookieDomains('https://www.bilibili.com/video/BV1xx'), ['bilibili.com']);
  assert.deepEqual(resolveCookieDomains('https://v.demo.com.cn/watch/1'), ['v.demo.com.cn', 'demo.com.cn']);
  const txt = formatNetscapeCookies([
    {
      domain: '.bilibili.com',
      path: '/',
      secure: true,
      httpOnly: true,
      expires: 1800000000,
      name: 'SESSDATA',
      value: 'abc123',
    },
    {
      domain: 'x.com',
      path: '/',
      secure: true,
      httpOnly: false,
      name: 'ct0',
      value: 'tok',
    },
  ]);
  assert.match(txt, /^# Netscape HTTP Cookie File\n/);
  assert.match(txt, /#HttpOnly_\.bilibili\.com\tTRUE\t\/\tTRUE\t1800000000\tSESSDATA\tabc123/);
  assert.match(txt, /\nx\.com\tFALSE\t\/\tTRUE\t0\tct0\ttok\n/);
});

test('buildOutputArgs separates yt-dlp home and temp directories with a relative template', () => {
  assert.deepEqual(buildOutputArgs('/Users/demo/Downloads', '/Users/demo/.mearl/plugins/video/tmp/dl-1'), [
    '-P',
    'home:/Users/demo/Downloads',
    '-P',
    'temp:/Users/demo/.mearl/plugins/video/tmp/dl-1',
    '-o',
    '%(title).120s [%(id)s].%(ext)s',
  ]);
});

test('formatYtdlpError strips GitHub issue boilerplate and guides login on HTML verification responses', () => {
  const htmlErr =
    "ERROR: The extracted extension ('html') is unusual and will be skipped for safety reasons. If you believe this is an error, please report this issue on https://github.com/yt-dlp/yt-dlp/issues?q= , filling out the appropriate issue template. Confirm you are on the latest version using yt-dlp -U";
  const formatted = formatYtdlpError(htmlErr);
  assert.match(formatted, /需要登录态/);
  assert.match(formatted, /登录该网站/);
  assert.doesNotMatch(formatted, /github\.com\/yt-dlp/);

  const formattedPerm = formatYtdlpError(htmlErr, { permissionMissing: true });
  assert.match(formattedPerm, /读取浏览器完整 Cookie/);

  const genericErr =
    'ERROR: [generic] Unable to extract video; please report this issue on https://github.com/yt-dlp/yt-dlp/issues?q= . Confirm you are on the latest version using yt-dlp -U';
  assert.equal(formatYtdlpError(genericErr), '[generic] Unable to extract video');
});

test('store persists settings and download history in isolated data dir', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mearl-video-test-'));
  const prev = process.env.MEARL_VIDEO_DATA_DIR;
  process.env.MEARL_VIDEO_DATA_DIR = dir;
  try {
    assert.equal(downloadTempRoot(), join(dir, 'tmp'));
    assert.equal(readState().settings.cookieBrowser, 'none');

    const saved = updateSettings({ cookieBrowser: 'Chrome', subtitles: true });
    assert.equal(saved.cookieBrowser, 'chrome');
    assert.equal(saved.subtitles, true);

    appendHistory({ id: '1', filePath: '/tmp/a.mp4', title: 'A' });
    appendHistory({ id: '2', filePath: '/tmp/b.mp4', title: 'B' });
    assert.deepEqual(
      readState().history.map(item => item.id),
      ['2', '1'],
    );

    removeHistory('2');
    assert.deepEqual(
      readState().history.map(item => item.id),
      ['1'],
    );
  } finally {
    if (prev === undefined) delete process.env.MEARL_VIDEO_DATA_DIR;
    else process.env.MEARL_VIDEO_DATA_DIR = prev;
    rmSync(dir, { recursive: true, force: true });
  }
});
