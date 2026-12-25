# Mearl Video Downloader

[简体中文](./README.md) | English

A Mearl community Skill and Toolbox plugin powered by local open-source [yt-dlp](https://github.com/yt-dlp/yt-dlp) and [ffmpeg](https://ffmpeg.org/), supporting Bilibili, Douyin, Instagram, YouTube, X, Xiaohongshu, and more.

## Features

- **One-click dependency setup**: Detects local `yt-dlp` and `ffmpeg`. Downloads standalone `yt-dlp` binaries directly from GitHub Releases into `~/.mearl/plugins/video/bin` (no Python or admin rights required), and installs `ffmpeg` via Homebrew or winget.
- **Browser-aware workflow**: Detects the active video tab automatically and lets you pick a signed-in browser cookie source when sites require authentication.
- **Quality, audio & subtitles**: Inspects available resolutions (4K, 1080p, 720p, etc.), extracts MP3 audio, and optionally downloads subtitles.
- **Background tasks & history**: Runs downloads in Mearl's background task service with live progress, cancellation, and one-click file reveal.

## Installation

Install from **Mearl Toolbox → Install tools → Community**, or run:

```bash
npx @mearl/setup plugin install F-loat/mearl-video-downloader --skill video-downloader
```

## CLI Usage

```bash
mearl video status
mearl video setup all
mearl video info "https://www.bilibili.com/video/BV1xx411c7mD"
mearl video download --payload '{"url":"https://www.bilibili.com/video/BV1xx411c7mD","quality":"best"}'
```

## Disclaimer

This plugin invokes local open-source `yt-dlp` and `ffmpeg` without built-in DRM circumvention. Please respect each platform's terms of service and applicable copyright laws; use only for personal study and authorized backups.

## License

[MIT](./LICENSE)
