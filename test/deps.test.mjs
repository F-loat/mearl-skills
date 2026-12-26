import assert from 'node:assert/strict';
import test from 'node:test';
import { binaryName, buildVenvPipArgs, ytdlpReleaseAsset } from '../skills/video-downloader/scripts/deps.mjs';

test('ytdlpReleaseAsset selects official release binaries per platform and arch', () => {
  assert.equal(ytdlpReleaseAsset('darwin', 'arm64'), 'yt-dlp_macos');
  assert.equal(ytdlpReleaseAsset('darwin', 'arm64', { hasPython3: true }), 'yt-dlp');
  assert.equal(ytdlpReleaseAsset('darwin', 'x64'), 'yt-dlp_macos');
  assert.equal(ytdlpReleaseAsset('win32', 'x64'), 'yt-dlp.exe');
  assert.equal(ytdlpReleaseAsset('linux', 'x64'), 'yt-dlp_linux');
  assert.equal(ytdlpReleaseAsset('linux', 'arm64'), 'yt-dlp_linux_aarch64');
  assert.equal(ytdlpReleaseAsset('freebsd', 'x64'), null);
});

test('binaryName appends .exe only on Windows', () => {
  assert.equal(binaryName('yt-dlp', 'darwin'), 'yt-dlp');
  assert.equal(binaryName('ffmpeg', 'linux'), 'ffmpeg');
  assert.equal(binaryName('yt-dlp', 'win32'), 'yt-dlp.exe');
});

test('buildVenvPipArgs installs only pure-Python packages on macOS to avoid Gatekeeper .so alerts', () => {
  const macArgs = buildVenvPipArgs('darwin');
  assert.ok(macArgs.includes('--no-deps'));
  assert.ok(macArgs.includes('yt-dlp'));
  assert.ok(macArgs.includes('certifi'));
  assert.ok(macArgs.includes('yt-dlp-ejs'));
  assert.ok(!macArgs.includes('yt-dlp[default]'));
  assert.ok(!macArgs.includes('pycryptodomex'));

  const linuxArgs = buildVenvPipArgs('linux');
  assert.ok(!linuxArgs.includes('--no-deps'));
  assert.ok(linuxArgs.includes('yt-dlp[default]'));
  assert.ok(linuxArgs.includes('pycryptodomex'));
});
