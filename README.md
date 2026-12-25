# Mearl Video Downloader

简体中文 | [English](./README.en.md)

基于本地开源 [yt-dlp](https://github.com/yt-dlp/yt-dlp) 与 [ffmpeg](https://ffmpeg.org/) 的 Mearl 社区视频下载插件，提供工具箱可视化界面与 CLI/Agent 命令，支持 Bilibili、抖音、Instagram、YouTube、X、小红书等主流站点。

## 功能特性

- **一键安装依赖**：自动检测本机 `yt-dlp` 与 `ffmpeg`。`yt-dlp` 支持直接从 GitHub Releases 下载独立可执行文件到插件私有目录（`~/.mearl/plugins/video/bin`），无需 Python 或管理员权限；`ffmpeg` 支持通过 Homebrew / winget 一键安装。
- **浏览器联动**：工具箱自动识别当前标签页视频链接，并支持一键拉取当前页；可按需选择浏览器 Cookie 来源以解锁 B站高清、抖音或 Instagram 登录限制。
- **清晰度、纯音频与字幕**：支持解析可用分辨率（4K / 1080p / 720p 等）、提取 MP3 音频及同步下载字幕。
- **后台下载与历史记录**：下载任务在 Mearl 后台服务运行，关闭 Popup 不中断，完成后支持一键在文件管理器中定位或复制路径。

## 安装

在 Mearl 扩展中打开 **工具箱 → 安装工具 → 社区** 一键安装，或执行：

```bash
npx @mearl/setup plugin install F-loat/mearl-video-downloader --skill video-downloader
```

## CLI 使用

```bash
mearl video status
mearl video setup all
mearl video info "https://www.bilibili.com/video/BV1xx411c7mD"
mearl video download --payload '{"url":"https://www.bilibili.com/video/BV1xx411c7mD","quality":"best"}'
```

## 合规说明

本项目仅封装调用本地开源 `yt-dlp` 与 `ffmpeg`，不包含任何内置破解或 DRM 绕过逻辑。请遵守目标平台服务条款与相关法律法规，仅用于个人学习、研究与合法授权内容的本地备份。

## License

[MIT](./LICENSE)
