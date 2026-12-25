(async () => {
  const ctx = await window.mearl.ready();
  const { html, render, useEffect, useRef, useState } = window.mearl.ui;

  const COPY = {
    zh: {
      urlPlaceholder: '粘贴视频链接（Bilibili、抖音、Instagram、YouTube 等）',
      currentTab: '当前页',
      parse: '解析',
      parsing: '解析中…',
      download: '下载',
      downloading: '下载中…',
      cancel: '取消',
      depsTitle: '运行依赖',
      depsHint: '视频下载依赖本地 yt-dlp，合并高清音视频与提取 MP3 依赖 ffmpeg。',
      installAll: '一键安装缺失依赖',
      installing: '安装中…',
      install: '一键安装',
      update: '更新',
      installed: '已安装',
      missing: '未安装',
      recheck: '刷新',
      ytdlpDesc: '视频解析与下载引擎',
      ffmpegDesc: '高清音视频合并 / MP3 转码（推荐）',
      quality: '清晰度',
      bestQuality: '最佳画质 (MP4)',
      audioOnly: '仅提取音频 (MP3)',
      cookie: '浏览器 Cookie',
      cookieNone: '不使用',
      cookieHint: 'B站高画质、抖音、Instagram 遇登录限制时可选择已登录的浏览器',
      subtitles: '同时下载字幕',
      saveTo: '保存到',
      historyTitle: '最近下载',
      reveal: '打开目录',
      copyPath: '复制路径',
      copied: '路径已复制',
      remove: '移除',
      downloadDone: '下载完成',
      setupDone: '依赖安装完成',
      noActiveTab: '当前没有可读取的网页标签页',
      disclaimer: '调用本地开源 yt-dlp / ffmpeg，请仅用于个人学习与合法授权内容备份。',
    },
    en: {
      urlPlaceholder: 'Paste a video URL (Bilibili, Douyin, Instagram, YouTube, etc.)',
      currentTab: 'Current tab',
      parse: 'Inspect',
      parsing: 'Inspecting…',
      download: 'Download',
      downloading: 'Downloading…',
      cancel: 'Cancel',
      depsTitle: 'Dependencies',
      depsHint: 'Downloading requires local yt-dlp; merging HD streams and MP3 extraction require ffmpeg.',
      installAll: 'Install missing',
      installing: 'Installing…',
      install: 'Install',
      update: 'Update',
      installed: 'Installed',
      missing: 'Missing',
      recheck: 'Refresh',
      ytdlpDesc: 'Video extractor & downloader',
      ffmpegDesc: 'HD audio/video merge & MP3 conversion (recommended)',
      quality: 'Quality',
      bestQuality: 'Best quality (MP4)',
      audioOnly: 'Audio only (MP3)',
      cookie: 'Browser cookies',
      cookieNone: 'None',
      cookieHint: 'Choose a signed-in browser if Bilibili HD, Douyin or Instagram requires login',
      subtitles: 'Download subtitles',
      saveTo: 'Save to',
      historyTitle: 'Recent downloads',
      reveal: 'Reveal',
      copyPath: 'Copy path',
      copied: 'Path copied',
      remove: 'Remove',
      downloadDone: 'Download complete',
      setupDone: 'Dependencies installed',
      noActiveTab: 'No active HTTP(S) tab found',
      disclaimer: 'Powered by local open-source yt-dlp & ffmpeg. For personal study and authorized backups only.',
    },
  };

  const COOKIE_OPTIONS = [
    { value: '', labelKey: 'cookieNone' },
    { value: 'chrome', label: 'Chrome' },
    { value: 'edge', label: 'Edge' },
    { value: 'arc', label: 'Arc' },
    { value: 'brave', label: 'Brave' },
    { value: 'firefox', label: 'Firefox' },
    { value: 'safari', label: 'Safari' },
  ];

  const VIDEO_HOST_RE = /(bilibili\.com|b23\.tv|douyin\.com|iesdouyin\.com|instagram\.com|youtube\.com|youtu\.be|tiktok\.com|x\.com|twitter\.com|xiaohongshu\.com|vimeo\.com)/i;

  function formatDuration(sec) {
    if (!Number.isFinite(sec) || sec <= 0) return '';
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = Math.floor(sec % 60);
    const pad = n => String(n).padStart(2, '0');
    return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
  }

  function formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0) return '';
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
    return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`;
  }

  function parsePercent(text) {
    const match = String(text || '').match(/(\d+(?:\.\d+)?)%/);
    return match ? Math.min(100, Math.max(0, Number(match[1]))) : null;
  }

  function App() {
    const [locale, setLocale] = useState(ctx.locale || 'zh-CN');
    const isZh = String(locale).toLowerCase().startsWith('zh');
    const L = isZh ? COPY.zh : COPY.en;

    const [deps, setDeps] = useState(null);
    const [checkingDeps, setCheckingDeps] = useState(true);
    const [setupTask, setSetupTask] = useState(null);

    const [url, setUrl] = useState('');
    const [info, setInfo] = useState(null);
    const [inspecting, setInspecting] = useState(false);

    const [quality, setQuality] = useState('best');
    const [settings, setSettings] = useState({ outputDir: '', cookieBrowser: '', subtitles: false });
    const [history, setHistory] = useState([]);

    const [downloadTask, setDownloadTask] = useState(null);
    const [error, setError] = useState('');

    const mountedRef = useRef(true);

    useEffect(() => {
      mountedRef.current = true;
      const unsub = window.mearl.onContextChange?.(next => {
        if (next?.locale) setLocale(next.locale);
      });
      return () => {
        mountedRef.current = false;
        unsub?.();
      };
    }, []);

    const refreshDeps = async () => {
      setCheckingDeps(true);
      try {
        const status = await window.mearl.invoke('status', {});
        if (mountedRef.current) setDeps(status);
      } catch (err) {
        if (mountedRef.current) setError(err?.message || String(err));
      } finally {
        if (mountedRef.current) setCheckingDeps(false);
      }
    };

    const refreshState = async () => {
      try {
        const data = await window.mearl.invoke('state-get', {});
        if (!mountedRef.current) return;
        if (data?.settings) setSettings(data.settings);
        if (Array.isArray(data?.history)) setHistory(data.history);
      } catch {
        // Ignore initial state read failures.
      }
    };

    useEffect(() => {
      void refreshDeps();
      void refreshState();
      void window.mearl
        .invoke('host.tab.active', {})
        .then(tab => {
          if (mountedRef.current && tab?.url && VIDEO_HOST_RE.test(tab.url)) {
            setUrl(prev => prev || tab.url);
          }
        })
        .catch(() => {});
    }, []);

    const fillCurrentTab = async () => {
      setError('');
      try {
        const tab = await window.mearl.invoke('host.tab.active', {});
        if (!tab?.url) {
          void window.mearl.invoke('host.toast', { message: L.noActiveTab, type: 'info' });
          return;
        }
        setUrl(tab.url);
        setInfo(null);
      } catch (err) {
        setError(err?.message || String(err));
      }
    };

    const runSetup = async target => {
      if (setupTask) return;
      setError('');
      try {
        const started = await window.mearl.invoke('host.task.start', {
          command: 'setup',
          input: { target },
          executionTimeoutMs: 10 * 60 * 1000,
        });
        setSetupTask({ taskId: started.taskId, target, message: L.installing, percent: null });
        const result = await window.mearl.waitTask(started.taskId, {
          timeoutMs: 10 * 60 * 1000,
          onProgress: message => {
            if (!mountedRef.current) return;
            setSetupTask(prev =>
              prev ? { ...prev, message: String(message || L.installing), percent: parsePercent(message) } : null,
            );
          },
        });
        if (!mountedRef.current) return;
        if (result?.status) setDeps(result.status);
        else await refreshDeps();
        void window.mearl.invoke('host.toast', { message: L.setupDone, type: 'success' });
      } catch (err) {
        if (mountedRef.current) setError(err?.message || String(err));
      } finally {
        if (mountedRef.current) setSetupTask(null);
      }
    };

    const cancelTask = async taskId => {
      if (!taskId) return;
      try {
        await window.mearl.invoke('host.task.cancel', { taskId });
      } catch {
        // Ignore cancel failures.
      }
    };

    const saveSettings = async patch => {
      const merged = { ...settings, ...patch };
      setSettings(merged);
      try {
        const res = await window.mearl.invoke('settings-save', patch);
        if (mountedRef.current && res?.settings) setSettings(res.settings);
      } catch (err) {
        if (mountedRef.current) setError(err?.message || String(err));
      }
    };

    const chooseOutputDir = async () => {
      try {
        const dir = await window.mearl.invoke('host.directory.select', {});
        if (dir) await saveSettings({ outputDir: dir });
      } catch (err) {
        setError(err?.message || String(err));
      }
    };

    const handleInspect = async () => {
      const targetUrl = url.trim();
      if (!targetUrl || inspecting) return;
      setError('');
      setInspecting(true);
      try {
        const result = await window.mearl.invoke('info', {
          url: targetUrl,
          cookieBrowser: settings.cookieBrowser,
        });
        if (!mountedRef.current) return;
        setInfo(result);
        setQuality('best');
      } catch (err) {
        if (mountedRef.current) {
          setInfo(null);
          setError(err?.message || String(err));
        }
      } finally {
        if (mountedRef.current) setInspecting(false);
      }
    };

    const handleDownload = async () => {
      const targetUrl = url.trim();
      if (!targetUrl || downloadTask) return;
      setError('');
      try {
        const started = await window.mearl.invoke('host.task.start', {
          command: 'download',
          input: {
            url: targetUrl,
            title: info?.title,
            quality,
            outputDir: settings.outputDir,
            cookieBrowser: settings.cookieBrowser,
            subtitles: settings.subtitles,
          },
          executionTimeoutMs: 30 * 60 * 1000,
        });
        setDownloadTask({ taskId: started.taskId, message: L.downloading, percent: null });
        await window.mearl.waitTask(started.taskId, {
          timeoutMs: 30 * 60 * 1000,
          onProgress: message => {
            if (!mountedRef.current) return;
            setDownloadTask(prev =>
              prev ? { ...prev, message: String(message || L.downloading), percent: parsePercent(message) } : null,
            );
          },
        });
        if (!mountedRef.current) return;
        await refreshState();
        void window.mearl.invoke('host.toast', { message: L.downloadDone, type: 'success' });
      } catch (err) {
        if (mountedRef.current) setError(err?.message || String(err));
      } finally {
        if (mountedRef.current) setDownloadTask(null);
      }
    };

    const handleReveal = async filePath => {
      try {
        await window.mearl.invoke('reveal', { filePath });
      } catch (err) {
        setError(err?.message || String(err));
      }
    };

    const handleCopyPath = async filePath => {
      try {
        await window.mearl.invoke('host.clipboard.writeText', { text: filePath });
        void window.mearl.invoke('host.toast', { message: L.copied, type: 'success' });
      } catch (err) {
        setError(err?.message || String(err));
      }
    };

    const handleRemoveHistory = async id => {
      try {
        const res = await window.mearl.invoke('history-remove', { id });
        if (mountedRef.current && Array.isArray(res?.history)) setHistory(res.history);
      } catch {
        // Ignore history removal failure.
      }
    };

    const missingAny = deps && (!deps.ytdlp.installed || !deps.ffmpeg.installed);
    const canDownload = Boolean(deps?.ytdlp?.installed && url.trim() && !downloadTask && !setupTask);

    return html`
      <div class="app-shell">
        ${deps && missingAny && html`
          <section class="card">
            <div class="row-between wrap">
              <div>
                <h2 class="section-title">${L.depsTitle}</h2>
                <p class="dep-desc">${L.depsHint}</p>
              </div>
              <div class="row">
                <button
                  type="button"
                  class="btn btn-primary btn-sm"
                  disabled=${Boolean(setupTask)}
                  onClick=${() => runSetup('all')}
                >
                  ${setupTask ? L.installing : L.installAll}
                </button>
                <button
                  type="button"
                  class="btn btn-sm"
                  disabled=${checkingDeps || Boolean(setupTask)}
                  onClick=${refreshDeps}
                >
                  ${L.recheck}
                </button>
              </div>
            </div>
            <div class="dep-grid">
              <div class="dep-item">
                <div class="dep-meta">
                  <div class="row">
                    <span class="dep-name">yt-dlp</span>
                    <span class=${`badge ${deps.ytdlp.installed ? 'badge-ok' : 'badge-warn'}`}>
                      ${deps.ytdlp.installed ? deps.ytdlp.version || L.installed : L.missing}
                    </span>
                  </div>
                  <span class="dep-desc">${L.ytdlpDesc}</span>
                </div>
                ${!deps.ytdlp.installed && html`
                  <button
                    type="button"
                    class="btn btn-sm"
                    disabled=${Boolean(setupTask) || !deps.ytdlp.canAutoInstall}
                    onClick=${() => runSetup('yt-dlp')}
                  >
                    ${L.install}
                  </button>
                `}
              </div>
              <div class="dep-item">
                <div class="dep-meta">
                  <div class="row">
                    <span class="dep-name">ffmpeg</span>
                    <span class=${`badge ${deps.ffmpeg.installed ? 'badge-ok' : 'badge-warn'}`}>
                      ${deps.ffmpeg.installed ? deps.ffmpeg.version || L.installed : L.missing}
                    </span>
                  </div>
                  <span class="dep-desc">${L.ffmpegDesc}</span>
                </div>
                ${!deps.ffmpeg.installed && html`
                  <button
                    type="button"
                    class="btn btn-sm"
                    disabled=${Boolean(setupTask) || !deps.ffmpeg.canAutoInstall}
                    onClick=${() => runSetup('ffmpeg')}
                  >
                    ${L.install}
                  </button>
                `}
              </div>
            </div>
            ${setupTask && html`
              <div class="progress-box">
                <div class="row-between">
                  <span class="truncate">${setupTask.message}</span>
                  <button
                    type="button"
                    class="btn btn-sm btn-ghost"
                    onClick=${() => cancelTask(setupTask.taskId)}
                  >
                    ${L.cancel}
                  </button>
                </div>
                <div class="progress-track">
                  <div
                    class=${`progress-fill ${setupTask.percent === null ? 'indeterminate' : ''}`}
                    style=${setupTask.percent !== null ? { width: `${setupTask.percent}%` } : undefined}
                  />
                </div>
              </div>
            `}
          </section>
        `}

        ${deps && !missingAny && html`
          <div class="env-bar">
            <span class="truncate">
              yt-dlp ${deps.ytdlp.version || ''} · ffmpeg ${deps.ffmpeg.version || ''}
            </span>
            <div class="row">
              ${deps.ytdlp.managed && html`
                <button
                  type="button"
                  class="btn btn-sm btn-ghost"
                  disabled=${Boolean(setupTask)}
                  onClick=${() => runSetup('yt-dlp')}
                >
                  ${setupTask ? L.installing : `${L.update} yt-dlp`}
                </button>
              `}
              <button
                type="button"
                class="btn btn-sm btn-ghost"
                disabled=${checkingDeps || Boolean(setupTask)}
                onClick=${refreshDeps}
              >
                ${L.recheck}
              </button>
            </div>
          </div>
        `}

        <section class="card">
          <div class="row">
            <input
              type="url"
              class="input"
              value=${url}
              placeholder=${L.urlPlaceholder}
              onInput=${e => {
                setUrl(e.target.value);
                if (info && info.url !== e.target.value.trim()) setInfo(null);
              }}
              onKeyDown=${e => {
                if (e.key === 'Enter' && deps?.ytdlp?.installed) void handleInspect();
              }}
            />
            <button type="button" class="btn" onClick=${fillCurrentTab}>
              ${L.currentTab}
            </button>
            <button
              type="button"
              class="btn"
              disabled=${!deps?.ytdlp?.installed || !url.trim() || inspecting || Boolean(downloadTask)}
              onClick=${handleInspect}
            >
              ${inspecting ? L.parsing : L.parse}
            </button>
            <button
              type="button"
              class="btn btn-primary"
              disabled=${!canDownload}
              onClick=${handleDownload}
            >
              ${downloadTask ? L.downloading : L.download}
            </button>
          </div>

          <div class="options-grid">
            <label class="field">
              <span class="field-label">${L.quality}</span>
              <select
                class="select"
                value=${quality}
                onChange=${e => setQuality(e.target.value)}
              >
                <option value="best">${L.bestQuality}</option>
                ${(info?.qualities || []).map(
                  q => html`
                    <option key=${q.id} value=${q.id}>
                      ${q.label}${q.fps >= 50 ? ` ${q.fps}fps` : ''}${q.approxBytes ? ` (~${formatBytes(q.approxBytes)})` : ''}
                    </option>
                  `,
                )}
                <option value="audio">${L.audioOnly}</option>
              </select>
            </label>

            <label class="field" title=${L.cookieHint}>
              <span class="field-label">${L.cookie}</span>
              <select
                class="select"
                value=${settings.cookieBrowser}
                onChange=${e => saveSettings({ cookieBrowser: e.target.value })}
              >
                ${COOKIE_OPTIONS.map(
                  opt => html`
                    <option key=${opt.value} value=${opt.value}>
                      ${opt.labelKey ? L[opt.labelKey] : opt.label}
                    </option>
                  `,
                )}
              </select>
            </label>

            <label class="checkbox-label">
              <input
                type="checkbox"
                checked=${settings.subtitles}
                onChange=${e => saveSettings({ subtitles: e.target.checked })}
              />
              <span>${L.subtitles}</span>
            </label>

            <div class="field">
              <span class="field-label">${L.saveTo}</span>
              <button
                type="button"
                class="btn btn-sm dir-btn"
                title=${settings.outputDir}
                onClick=${chooseOutputDir}
              >
                <span class="truncate">${settings.outputDir || '…'}</span>
              </button>
            </div>
          </div>

          ${info && html`
            <div class="preview-card">
              <div class="row-between">
                <span class="preview-title truncate" title=${info.title}>${info.title}</span>
                ${info.platform && html`<span class="badge">${info.platform}</span>`}
              </div>
              <div class="row muted">
                ${info.uploader && html`<span class="truncate">${info.uploader}</span>`}
                ${info.duration && html`<span>${formatDuration(info.duration)}</span>`}
                ${info.qualities?.length > 0 && html`<span>${info.qualities[0].label}</span>`}
              </div>
            </div>
          `}

          ${downloadTask && html`
            <div class="progress-box">
              <div class="row-between">
                <span class="truncate">${downloadTask.message}</span>
                <button
                  type="button"
                  class="btn btn-sm btn-ghost"
                  onClick=${() => cancelTask(downloadTask.taskId)}
                >
                  ${L.cancel}
                </button>
              </div>
              <div class="progress-track">
                <div
                  class=${`progress-fill ${downloadTask.percent === null ? 'indeterminate' : ''}`}
                  style=${downloadTask.percent !== null ? { width: `${downloadTask.percent}%` } : undefined}
                />
              </div>
            </div>
          `}

          ${error && html`<div role="alert" class="error-box">${error}</div>`}
        </section>

        ${history.length > 0 && html`
          <section class="card">
            <h2 class="section-title">${L.historyTitle}</h2>
            <ul class="history-list">
              ${history.map(
                item => html`
                  <li key=${item.id} class="history-item">
                    <div class="history-info">
                      <span class="truncate" title=${item.title}>${item.title}</span>
                      <div class="history-meta">
                        ${item.platform && html`<span>${item.platform}</span>`}
                        ${item.quality && html`<span>${item.quality}</span>`}
                        ${item.sizeBytes && html`<span>${formatBytes(item.sizeBytes)}</span>`}
                      </div>
                    </div>
                    <div class="row">
                      <button
                        type="button"
                        class="btn btn-sm"
                        onClick=${() => handleReveal(item.filePath)}
                      >
                        ${L.reveal}
                      </button>
                      <button
                        type="button"
                        class="btn btn-sm btn-ghost"
                        onClick=${() => handleCopyPath(item.filePath)}
                      >
                        ${L.copyPath}
                      </button>
                      <button
                        type="button"
                        class="btn btn-sm btn-ghost"
                        onClick=${() => handleRemoveHistory(item.id)}
                      >
                        ${L.remove}
                      </button>
                    </div>
                  </li>
                `,
              )}
            </ul>
          </section>
        `}

        <p class="hint-footer">${L.disclaimer}</p>
      </div>
    `;
  }

  render(html`<${App} />`, document.getElementById('app'));
})();
