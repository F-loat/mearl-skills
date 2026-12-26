import assert from 'node:assert/strict';
import test from 'node:test';
import {
  extractFromActivePage,
  selectMediaFromProbe,
  selectMediaListFromProbe,
  selectPageAdapter,
  validatePublicMediaUrl,
} from '../skills/video-downloader/scripts/page-extractor.mjs';

test('validatePublicMediaUrl blocks non-http, CRLF, and local/private hosts', () => {
  assert.equal(validatePublicMediaUrl('https://cdn.example.com/video.mp4'), 'https://cdn.example.com/video.mp4');
  assert.throws(() => validatePublicMediaUrl('file:///etc/passwd'));
  assert.throws(() => validatePublicMediaUrl('http://127.0.0.1:8080/a.mp4'));
  assert.throws(() => validatePublicMediaUrl('http://169.254.169.254/latest/meta-data/'));
  assert.throws(() => validatePublicMediaUrl('https://cdn.example.com/a.mp4\r\nX-Injected: 1'));
});

test('selectPageAdapter resolves the generic fallback adapter', () => {
  assert.equal(selectPageAdapter('https://example.org/watch/1').id, 'generic');
});

test('selectMediaFromProbe prefers direct HTTP(S) DOM video sources for generic HTML5 pages', () => {
  const media = selectMediaFromProbe(
    {
      pageUrl: 'https://example.org/demo',
      videos: [{ src: 'https://cdn.example.org/clip.mp4', sources: [] }],
      resources: [],
    },
    'https://example.org/demo',
  );
  assert.equal(media.adapterId, 'generic');
  assert.equal(media.streamType, 'single');
  assert.equal(media.videoUrl, 'https://cdn.example.org/clip.mp4');
});

test('selectMediaFromProbe detects HLS manifests from page resources', () => {
  const media = selectMediaFromProbe(
    {
      pageUrl: 'https://example.org/live',
      videos: [{ src: 'blob:https://example.org/1', sources: [] }],
      resources: [{ name: 'https://cdn.example.org/stream/index.m3u8?token=abc' }],
    },
    'https://example.org/live',
  );
  assert.equal(media.adapterId, 'generic');
  assert.equal(media.streamType, 'hls');
  assert.equal(media.videoUrl, 'https://cdn.example.org/stream/index.m3u8?token=abc');
});

test('selectMediaListFromProbe extracts multiple deduplicated DOM videos in order and marks primary', () => {
  const list = selectMediaListFromProbe(
    {
      pageUrl: 'https://example.org/doc',
      primaryVideo: { index: 1, src: 'https://cdn.example.org/clip-2.mp4' },
      videos: [
        { index: 0, src: 'https://cdn.example.org/clip-1.mp4', sources: [], label: 'Clip One', duration: 43, height: 720 },
        { index: 1, src: 'https://cdn.example.org/clip-2.mp4', sources: [], label: 'Clip Two', duration: 33, height: 1080 },
        { index: 2, src: 'https://cdn.example.org/clip-1.mp4', sources: [], label: 'Duplicate' },
      ],
      resources: [],
    },
    'https://example.org/doc',
  );
  assert.equal(list.length, 2);
  assert.equal(list[0].videoUrl, 'https://cdn.example.org/clip-1.mp4');
  assert.equal(list[0].label, 'Clip One');
  assert.equal(list[0].isPrimary, false);
  assert.equal(list[1].videoUrl, 'https://cdn.example.org/clip-2.mp4');
  assert.equal(list[1].label, 'Clip Two');
  assert.equal(list[1].isPrimary, true);
});

test('extractFromActivePage returns items and defaultItemIndex when multiple videos exist', async () => {
  const mockInvoke = async () => ({
    result: {
      pageUrl: 'https://example.org/doc',
      title: 'Demo Doc',
      author: '',
      primaryVideo: { index: 0, src: 'https://cdn.example.org/a.mp4', duration: 43, height: 720 },
      videos: [
        { index: 0, src: 'https://cdn.example.org/a.mp4', sources: [], label: 'Magic Bean', duration: 43, height: 720 },
        { index: 1, src: 'https://cdn.example.org/b.mp4', sources: [], label: '', duration: 34, height: 720 },
      ],
      resources: [],
    },
  });
  const info = await extractFromActivePage(mockInvoke, 1, 'https://example.org/doc');
  assert.equal(info.title, 'Demo Doc');
  assert.equal(info.defaultItemIndex, 0);
  assert.equal(info.items.length, 2);
  assert.equal(info.items[0].title, 'Magic Bean');
  assert.equal(info.items[0].pageMedia.videoUrl, 'https://cdn.example.org/a.mp4');
  assert.equal(info.items[1].title, 'Demo Doc (2)');
  assert.equal(info.items[1].pageMedia.videoUrl, 'https://cdn.example.org/b.mp4');
});
