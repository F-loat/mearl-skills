# Mearl Skills

[简体中文](./README.md) | English

[![CI](https://github.com/F-loat/mearl-skills/actions/workflows/ci.yml/badge.svg)](https://github.com/F-loat/mearl-skills/actions/workflows/ci.yml)
[![WorkBuddy SkillHub](https://img.shields.io/badge/WorkBuddy-Install%20Skills-2563eb)](https://skillhub.cn/skills?keyword=mearl&sortBy=stars)
[![ClawHub](https://img.shields.io/badge/ClawHub-Install%20Skills-2563eb)](https://clawhub.ai/u/f-loat)
[![MIT License](https://img.shields.io/github/license/F-loat/mearl-skills?color=64748b)](./LICENSE)

A collection of community Skills and Toolbox plugins for [Mearl](https://github.com/mearlhq/mearl).

## Skills

| Skill | CLI command | Description |
| --- | --- | --- |
| [video-downloader](./skills/video-downloader/SKILL.md) | `mearl video` | Download videos, audio, and subtitles from Bilibili, Douyin, Instagram, YouTube, and more via local `yt-dlp` and `ffmpeg`, with one-click dependency setup in the Toolbox UI |

## Installation

- **Mearl Toolbox**: Open **Mearl Toolbox → Install tools → Community** for one-click installation.
- **WorkBuddy (SkillHub)**: Search `mearl` on [SkillHub](https://skillhub.cn/skills?keyword=mearl&sortBy=stars).
- **ClawHub**: Install from [ClawHub](https://clawhub.ai/u/f-loat) (slug format: `mearl-<Skill ID>`), for example:

```bash
npx clawhub install mearl-video-downloader
```

- **CLI**: Install directly from GitHub via `@mearl/setup`:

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
