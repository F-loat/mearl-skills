import assert from 'node:assert/strict';
import test from 'node:test';
import {
  extractFromActivePage,
  formatFfmpegError,
  parseFfmpegTimeSeconds,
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

test('selectMediaListFromProbe ignores self-referencing page URLs and deduplicates sibling HLS manifests', () => {
  const list = selectMediaListFromProbe(
    {
      pageUrl: 'https://video.example.org/watch?id=42',
      primaryVideo: {
        index: 0,
        src: 'blob:https://video.example.org/uuid-1',
        duration: 480,
        height: 720,
        paused: false,
        area: 500000,
      },
      videos: [
        {
          index: 0,
          src: 'blob:https://video.example.org/uuid-1',
          sources: ['https://video.example.org/watch?id=42'],
          duration: 480,
          height: 720,
          paused: false,
          area: 500000,
        },
      ],
      resources: [
        { name: 'https://cdn.example.org/hls/clip42/master.m3u8?sig=1' },
        { name: 'https://cdn.example.org/hls/clip42/index-v1-a1.m3u8?sig=1' },
        { name: 'https://cdn.example.org/hls/clip42/init-v1-a1.mp4?sig=1' },
      ],
    },
    'https://video.example.org/watch?id=42',
  );
  assert.equal(list.length, 1);
  assert.equal(list[0].streamType, 'hls');
  assert.equal(list[0].videoUrl, 'https://cdn.example.org/hls/clip42/master.m3u8?sig=1');
  assert.equal(list[0].duration, 480);
  assert.equal(list[0].height, 720);
  assert.equal(list[0].isPrimary, true);
});

test('selectMediaListFromProbe does not let a paused direct DOM video shadow a playing MSE stream', () => {
  const list = selectMediaListFromProbe(
    {
      pageUrl: 'https://video.example.org/watch?id=99',
      primaryVideo: {
        index: 1,
        src: 'blob:https://video.example.org/uuid-2',
        duration: 600,
        height: 1080,
        paused: false,
        area: 600000,
      },
      videos: [
        { index: 0, src: 'https://promo.example.org/short.mp4', sources: [], duration: 15, height: 360, paused: true, area: 0 },
        { index: 1, src: 'blob:https://video.example.org/uuid-2', sources: [], duration: 600, height: 1080, paused: false, area: 600000 },
      ],
      resources: [
        { name: 'https://cdn.example.org/hls/clip99/master.m3u8' },
      ],
    },
    'https://video.example.org/watch?id=99',
  );
  assert.equal(list[0].streamType, 'hls');
  assert.equal(list[0].videoUrl, 'https://cdn.example.org/hls/clip99/master.m3u8');
  assert.equal(list[0].isPrimary, true);
});

test('extractFromActivePage probes player-sized child iframes and preserves iframe referer', async () => {
  const calls = [];
  const mockInvoke = async (action, payload) => {
    calls.push({ action, frameId: payload?.frameId });
    if (action === 'page_frames') {
      return {
        frames: [
          { frameId: 'main', url: 'https://portal.example.org/item/123', isMainFrame: true },
          { frameId: 'player-frame', url: 'https://embed.example.org/player/123', isMainFrame: false },
        ],
      };
    }
    if (action === 'page_eval' && payload?.frameId === 'player-frame') {
      return {
        result: {
          pageUrl: 'https://embed.example.org/player/123',
          title: 'Player',
          author: '',
          primaryVideo: {
            index: 0,
            src: 'https://embed.example.org/streams/123/index.m3u8?token=xyz',
            duration: 1500,
            height: 720,
            paused: true,
            area: 0,
          },
          videos: [
            {
              index: 0,
              src: 'https://embed.example.org/streams/123/index.m3u8?token=xyz',
              sources: [],
              duration: 1500,
              height: 720,
              paused: true,
              area: 0,
            },
          ],
          iframes: [],
          resources: [],
        },
      };
    }
    return {
      result: {
        pageUrl: 'https://portal.example.org/item/123',
        title: 'Sample Embedded Video',
        author: '',
        primaryVideo: {
          index: 0,
          src: 'https://ads.example.org/clip.mp4',
          duration: 15,
          height: 360,
          paused: true,
          area: 0,
          boxArea: 0,
        },
        videos: [
          {
            index: 0,
            src: 'https://ads.example.org/clip.mp4',
            sources: [],
            duration: 15,
            height: 360,
            paused: true,
            area: 0,
            boxArea: 0,
          },
        ],
        iframes: [
          { src: 'https://embed.example.org/player/123', width: 860, height: 484, area: 416240, boxArea: 416240 },
        ],
        resources: [],
      },
    };
  };

  const info = await extractFromActivePage(mockInvoke, 7, 'https://portal.example.org/item/123');
  assert.equal(info.title, 'Sample Embedded Video');
  assert.equal(info.duration, 1500);
  assert.equal(info.qualities[0].id, '720p');
  assert.equal(info.pageMedia.streamType, 'hls');
  assert.equal(info.pageMedia.videoUrl, 'https://embed.example.org/streams/123/index.m3u8?token=xyz');
  assert.equal(info.pageMedia.pageUrl, 'https://embed.example.org/player/123');
  assert.equal(info.items, undefined);
  assert.deepEqual(
    calls.map(c => c.action),
    ['page_eval', 'page_frames', 'page_eval'],
  );
});

test('extractFromActivePage skips child iframe probing when main frame already plays a larger video', async () => {
  const calls = [];
  const mockInvoke = async action => {
    calls.push(action);
    return {
      result: {
        pageUrl: 'https://video.example.org/watch/1',
        title: 'Main Video',
        author: '',
        primaryVideo: {
          index: 0,
          src: 'https://cdn.example.org/main.mp4',
          duration: 300,
          height: 1080,
          paused: false,
          area: 600000,
          boxArea: 600000,
        },
        videos: [
          {
            index: 0,
            src: 'https://cdn.example.org/main.mp4',
            sources: [],
            duration: 300,
            height: 1080,
            paused: false,
            area: 600000,
            boxArea: 600000,
          },
        ],
        iframes: [
          { src: 'https://widget.example.org/banner', width: 300, height: 250, area: 75000, boxArea: 75000 },
        ],
        resources: [],
      },
    };
  };

  const info = await extractFromActivePage(mockInvoke, 9, 'https://video.example.org/watch/1');
  assert.equal(info.pageMedia.videoUrl, 'https://cdn.example.org/main.mp4');
  assert.deepEqual(calls, ['page_eval']);
});

test('parseFfmpegTimeSeconds parses ffmpeg stderr progress timestamps', () => {
  assert.equal(parseFfmpegTimeSeconds('frame=  120 fps=30 time=00:01:23.50 bitrate=1200kbits/s'), 83.5);
  assert.equal(parseFfmpegTimeSeconds('size=1024kB time=01:02:03.00 bitrate=N/A'), 3723);
  assert.equal(parseFfmpegTimeSeconds('frame=0 time=N/A bitrate=N/A'), null);
});

test('formatFfmpegError guides page refresh on expired or unauthorized stream HTTP errors', () => {
  const msg = formatFfmpegError(
    ['[https @ 0x1] HTTP error 403 Forbidden', 'Error opening input: Server returned 403 Forbidden (access denied)'],
    1,
  );
  assert.match(msg, /HTTP 403/i);
  assert.match(msg, /refresh the page/i);
  assert.equal(formatFfmpegError(['Invalid data found when processing input'], 1), 'Invalid data found when processing input');
});
