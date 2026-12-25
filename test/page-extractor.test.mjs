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

test('selectPageAdapter resolves dedicated and generic adapters by hostname', () => {
  assert.equal(selectPageAdapter('https://www.douyin.com/jingxuan?modal_id=123').id, 'douyin');
  assert.equal(selectPageAdapter('https://www.xiaohongshu.com/explore/abc').id, 'xiaohongshu');
  assert.equal(selectPageAdapter('https://www.instagram.com/reel/abc/').id, 'instagram');
  assert.equal(selectPageAdapter('https://x.com/user/status/123').id, 'x');
  assert.equal(selectPageAdapter('https://example.org/watch/1').id, 'generic');
});

test('selectMediaFromProbe pairs Douyin DASH video and audio streams by shared prefix', () => {
  const media = selectMediaFromProbe(
    {
      pageUrl: 'https://www.douyin.com/jingxuan?modal_id=7716504616226361081',
      videos: [{ src: 'blob:https://www.douyin.com/abc', sources: [] }],
      resources: [
        {
          name: 'https://v11-weba.douyinvod.com/hash1/video/tos/cn/osFPNi/media-audio-und-mp4a/?mime_type=video_mp4',
        },
        {
          name: 'https://v11-weba.douyinvod.com/hash2/video/tos/cn/osFPNi/media-video-hvc1/?mime_type=video_mp4',
        },
      ],
    },
    'https://www.douyin.com/jingxuan?modal_id=7716504616226361081',
  );
  assert.equal(media.adapterId, 'douyin');
  assert.equal(media.streamType, 'dash');
  assert.match(media.videoUrl, /media-video-hvc1/);
  assert.match(media.audioUrl, /media-audio-und-mp4a/);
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
  assert.equal(media.streamType, 'single');
  assert.equal(media.videoUrl, 'https://cdn.example.org/clip.mp4');
});

test('selectMediaFromProbe strips byte-range query parameters for Instagram streams', () => {
  const media = selectMediaFromProbe(
    {
      pageUrl: 'https://www.instagram.com/reel/abc/',
      videos: [{ src: 'blob:https://www.instagram.com/1', sources: [] }],
      resources: [
        {
          name: 'https://scontent.cdninstagram.com/v/t50/clip.mp4?bytestart=0&byteend=65535&efg=abc',
        },
      ],
    },
    'https://www.instagram.com/reel/abc/',
  );
  assert.equal(media.adapterId, 'instagram');
  assert.equal(media.videoUrl, 'https://scontent.cdninstagram.com/v/t50/clip.mp4?efg=abc');
});
