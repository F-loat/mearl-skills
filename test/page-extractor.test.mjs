import assert from 'node:assert/strict';
import test from 'node:test';
import {
  selectMediaFromProbe,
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
