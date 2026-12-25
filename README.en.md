# Mearl Skills

[简体中文](./README.md) | English

A collection of community Skills and Toolbox plugins for [Mearl](https://github.com/mearlhq/mearl).

## Skills

| Skill | CLI command | Description |
| --- | --- | --- |
| [video-downloader](./skills/video-downloader/SKILL.md) | `mearl video` | Download videos, audio, and subtitles from Bilibili, Douyin, Instagram, YouTube, and more via local `yt-dlp` and `ffmpeg`, with one-click dependency setup in the Toolbox UI |

## Installation

Install from **Mearl Toolbox → Install tools → Community**, or run:

```bash
npx @mearl/setup plugin install F-loat/mearl-skills --skill video-downloader
```

## CLI Usage (`video-downloader`)

```bash
mearl video status
mearl video setup all
mearl video info "https://www.bilibili.com/video/BV1xx411c7mD"
mearl video download --payload '{"url":"https://www.bilibili.com/video/BV1xx411c7mD","quality":"best"}'
```

## Disclaimer

`video-downloader` invokes local open-source `yt-dlp` and `ffmpeg` without built-in DRM circumvention. Please respect each platform's terms of service and applicable copyright laws; use only for personal study and authorized backups.

## License

[MIT](./LICENSE)
