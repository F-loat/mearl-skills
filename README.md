# Mearl Skills

简体中文 | [English](./README.en.md)

[![CI](https://github.com/F-loat/mearl-skills/actions/workflows/ci.yml/badge.svg)](https://github.com/F-loat/mearl-skills/actions/workflows/ci.yml)
[![WorkBuddy SkillHub](https://img.shields.io/badge/WorkBuddy-Install%20Skills-2563eb)](https://skillhub.cn/skills?keyword=mearl&sortBy=stars)
[![ClawHub](https://img.shields.io/badge/ClawHub-Install%20Skills-2563eb)](https://clawhub.ai/u/f-loat)
[![MIT License](https://img.shields.io/github/license/F-loat/mearl-skills?color=64748b)](./LICENSE)

面向 [Mearl](https://github.com/mearlhq/mearl) 的社区 Skill 与工具箱插件合集。

## Skills

| Skill | 插件命令 | 说明 |
| --- | --- | --- |
| [video-downloader](./skills/video-downloader/SKILL.md) | `mearl video` | 通过本地开源 `yt-dlp` 与 `ffmpeg` 下载 Bilibili、抖音、Instagram、YouTube 等平台视频、音频与字幕，支持工具箱一键安装依赖与后台进度管理 |

## 安装

- **Mearl 工具箱**：在 Mearl 扩展中打开 **工具箱 → 安装工具 → 社区** 一键安装。
- **WorkBuddy（SkillHub）**：在 [SkillHub](https://skillhub.cn/skills?keyword=mearl&sortBy=stars) 搜索 `mearl` 直接安装。
- **ClawHub**：在 [ClawHub](https://clawhub.ai/u/f-loat) 安装（slug 为 `mearl-<Skill ID>`），例如：

```bash
npx clawhub install mearl-video-downloader
```

- **CLI**：通过 `@mearl/setup` 直接从 GitHub 安装：

```bash
npx @mearl/setup plugin install F-loat/mearl-skills --skill video-downloader
```

## CLI 示例（`video-downloader`）

```bash
mearl video status
mearl video setup all
mearl video info "https://www.bilibili.com/video/BV1xx411c7mD"
mearl video download --payload '{"url":"https://www.bilibili.com/video/BV1xx411c7mD","quality":"best"}'
```

## 合规说明

`video-downloader` 仅封装调用本地开源 `yt-dlp` 与 `ffmpeg`，不包含任何内置破解或 DRM 绕过逻辑。请遵守目标平台服务条款与相关法律法规，仅用于个人学习、研究与合法授权内容的本地备份。

## License

[MIT](./LICENSE)
