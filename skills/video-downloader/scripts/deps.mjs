import { execFile, spawn } from 'node:child_process';
import { chmodSync, createWriteStream, existsSync, mkdirSync, renameSync, unlinkSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { promisify } from 'node:util';
import { managedBinDir } from './store.mjs';

const execFileAsync = promisify(execFile);

const YTDLP_RELEASE_BASE = 'https://github.com/yt-dlp/yt-dlp/releases/latest/download';

export function buildAugmentedPath(currentPath = process.env.PATH || '') {
  const extraDirs = [managedBinDir()];
  if (process.platform === 'darwin') {
    extraDirs.push('/opt/homebrew/bin', '/usr/local/bin', join(homedir(), '.local', 'bin'));
  } else if (process.platform === 'linux') {
    extraDirs.push('/usr/local/bin', '/usr/bin', join(homedir(), '.local', 'bin'));
  }
  const parts = [...extraDirs, ...currentPath.split(delimiter).filter(Boolean)];
  return [...new Set(parts)].join(delimiter);
}

export function binaryName(tool, platform = process.platform) {
  return platform === 'win32' ? `${tool}.exe` : tool;
}

export function ytdlpReleaseAsset(
  platform = process.platform,
  arch = process.arch,
  { hasPython3 = false } = {},
) {
  if (platform === 'darwin') return hasPython3 ? 'yt-dlp' : 'yt-dlp_macos';
  if (platform === 'win32') return 'yt-dlp.exe';
  if (platform === 'linux') {
    if (arch === 'arm64') return 'yt-dlp_linux_aarch64';
    if (arch === 'x64') return 'yt-dlp_linux';
  }
  return null;
}

export function findExecutable(tool) {
  const file = binaryName(tool);
  const dirs = buildAugmentedPath().split(delimiter).filter(Boolean);
  for (const dir of dirs) {
    const full = join(dir, file);
    if (existsSync(full)) return full;
  }
  return null;
}

async function readVersion(executable, args) {
  try {
    const { stdout } = await execFileAsync(executable, args, {
      timeout: 5_000,
      env: { ...process.env, PATH: buildAugmentedPath() },
    });
    const firstLine = stdout.split(/\r?\n/).find(line => line.trim()) || '';
    return firstLine.trim();
  } catch {
    return null;
  }
}

export async function inspectDependencies() {
  const managedDir = managedBinDir();
  const ytdlpPath = findExecutable('yt-dlp');
  const ffmpegPath = findExecutable('ffmpeg');
  const brewPath = process.platform !== 'win32' ? findExecutable('brew') : null;
  const wingetPath = process.platform === 'win32' ? findExecutable('winget') : null;

  const [ytdlpVersion, ffmpegRawVersion] = await Promise.all([
    ytdlpPath ? readVersion(ytdlpPath, ['--version']) : null,
    ffmpegPath ? readVersion(ffmpegPath, ['-version']) : null,
  ]);

  const ffmpegVersion = ffmpegRawVersion
    ? (ffmpegRawVersion.match(/ffmpeg version\s+([^\s]+)/i)?.[1] ?? ffmpegRawVersion)
    : null;

  const canAutoInstallYtdlp = Boolean(ytdlpReleaseAsset() || brewPath || wingetPath);
  const canAutoInstallFfmpeg = Boolean(brewPath || wingetPath);

  return {
    platform: process.platform,
    arch: process.arch,
    managedBinDir: managedDir,
    ytdlp: {
      installed: Boolean(ytdlpPath),
      path: ytdlpPath,
      version: ytdlpVersion,
      managed: Boolean(ytdlpPath && dirname(ytdlpPath) === managedDir),
      canAutoInstall: canAutoInstallYtdlp,
    },
    ffmpeg: {
      installed: Boolean(ffmpegPath),
      path: ffmpegPath,
      version: ffmpegVersion,
      managed: Boolean(ffmpegPath && dirname(ffmpegPath) === managedDir),
      canAutoInstall: canAutoInstallFfmpeg,
    },
    packageManager: brewPath ? 'brew' : wingetPath ? 'winget' : null,
  };
}

function runCommandWithProgress(command, args, onProgress, signal) {
  return new Promise((resolvePromise, rejectPromise) => {
    const child = spawn(command, args, {
      env: { ...process.env, PATH: buildAugmentedPath(), HOMEBREW_NO_AUTO_UPDATE: '1' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const recent = [];
    const pushLine = chunk => {
      for (const raw of chunk.toString('utf8').split(/\r?\n/)) {
        const line = raw.trim();
        if (!line) continue;
        recent.push(line);
        if (recent.length > 12) recent.shift();
        onProgress?.(line);
      }
    };
    child.stdout.on('data', pushLine);
    child.stderr.on('data', pushLine);
    const onAbort = () => child.kill('SIGTERM');
    signal?.addEventListener('abort', onAbort, { once: true });
    child.on('error', error => {
      signal?.removeEventListener('abort', onAbort);
      rejectPromise(error);
    });
    child.on('close', code => {
      signal?.removeEventListener('abort', onAbort);
      if (signal?.aborted) {
        rejectPromise(new Error('Installation cancelled'));
        return;
      }
      if (code === 0) resolvePromise();
      else rejectPromise(new Error(recent.at(-1) || `${command} exited with code ${code}`));
    });
  });
}

async function downloadFile(url, destPath, onProgress, signal) {
  const response = await fetch(url, { redirect: 'follow', signal });
  if (!response.ok || !response.body) {
    throw new Error(`Download failed (HTTP ${response.status})`);
  }
  const totalBytes = Number(response.headers.get('content-length') || 0);
  mkdirSync(dirname(destPath), { recursive: true });
  const tmpPath = `${destPath}.${process.pid}.download`;
  let received = 0;
  let lastPercent = -1;

  const source = Readable.fromWeb(response.body);
  source.on('data', chunk => {
    received += chunk.length;
    if (totalBytes > 0) {
      const percent = Math.floor((received / totalBytes) * 100);
      if (percent >= lastPercent + 5 || percent === 100) {
        lastPercent = percent;
        const mb = (received / 1024 / 1024).toFixed(1);
        const totalMb = (totalBytes / 1024 / 1024).toFixed(1);
        onProgress?.(`Downloading yt-dlp ${percent}% (${mb} / ${totalMb} MB)`);
      }
    }
  });

  try {
    await pipeline(source, createWriteStream(tmpPath));
    if (process.platform !== 'win32') chmodSync(tmpPath, 0o755);
    renameSync(tmpPath, destPath);
  } catch (error) {
    try {
      if (existsSync(tmpPath)) unlinkSync(tmpPath);
    } catch {
      // Ignore cleanup errors.
    }
    throw error;
  }
}

export async function installYtdlp(onProgress, signal) {
  const brew = process.platform !== 'win32' ? findExecutable('brew') : null;
  const dest = join(managedBinDir(), binaryName('yt-dlp'));

  // On macOS, prefer Homebrew (runs via signed Python, avoiding Gatekeeper warnings on unsigned PyInstaller binaries).
  if (process.platform === 'darwin' && brew) {
    onProgress?.('Installing yt-dlp via Homebrew...');
    await runCommandWithProgress(brew, ['install', 'yt-dlp'], onProgress, signal);
    try {
      if (existsSync(dest)) unlinkSync(dest);
    } catch {
      // Ignore cleanup errors for an older managed binary.
    }
    onProgress?.('yt-dlp installed');
    return findExecutable('yt-dlp');
  }

  const hasPython3 = process.platform === 'darwin' && Boolean(findExecutable('python3'));
  const asset = ytdlpReleaseAsset(process.platform, process.arch, { hasPython3 });
  if (asset) {
    const url = `${YTDLP_RELEASE_BASE}/${asset}`;
    onProgress?.(`Downloading ${asset} from GitHub Releases...`);
    try {
      await downloadFile(url, dest, onProgress, signal);
      onProgress?.('yt-dlp installed');
      return dest;
    } catch (downloadError) {
      if (signal?.aborted) throw downloadError;
      if (brew) {
        onProgress?.('Direct download failed, falling back to Homebrew...');
        await runCommandWithProgress(brew, ['install', 'yt-dlp'], onProgress, signal);
        return findExecutable('yt-dlp');
      }
      throw downloadError;
    }
  }
  if (brew) {
    onProgress?.('Installing yt-dlp via Homebrew...');
    await runCommandWithProgress(brew, ['install', 'yt-dlp'], onProgress, signal);
    return findExecutable('yt-dlp');
  }
  const winget = process.platform === 'win32' ? findExecutable('winget') : null;
  if (winget) {
    onProgress?.('Installing yt-dlp via winget...');
    await runCommandWithProgress(
      winget,
      ['install', '-e', '--id', 'yt-dlp.yt-dlp', '--accept-source-agreements', '--accept-package-agreements'],
      onProgress,
      signal,
    );
    return findExecutable('yt-dlp');
  }
  throw new Error('Automatic yt-dlp installation is not supported on this platform. Please install yt-dlp manually.');
}

export async function installFfmpeg(onProgress, signal) {
  const brew = process.platform !== 'win32' ? findExecutable('brew') : null;
  if (brew) {
    onProgress?.('Installing ffmpeg via Homebrew...');
    await runCommandWithProgress(brew, ['install', 'ffmpeg'], onProgress, signal);
    return findExecutable('ffmpeg');
  }
  const winget = process.platform === 'win32' ? findExecutable('winget') : null;
  if (winget) {
    onProgress?.('Installing ffmpeg via winget...');
    await runCommandWithProgress(
      winget,
      ['install', '-e', '--id', 'Gyan.FFmpeg', '--accept-source-agreements', '--accept-package-agreements'],
      onProgress,
      signal,
    );
    return findExecutable('ffmpeg');
  }
  if (process.platform === 'darwin') {
    throw new Error('Homebrew not found. Install Homebrew first or install ffmpeg manually.');
  }
  throw new Error('Automatic ffmpeg installation requires Homebrew (macOS) or winget (Windows). On Linux, install ffmpeg via your system package manager.');
}

export async function setupDependencies(target = 'all', onProgress, signal) {
  const normalized = ['all', 'yt-dlp', 'ffmpeg'].includes(target) ? target : 'all';
  const before = await inspectDependencies();
  const installed = [];

  if ((normalized === 'all' || normalized === 'yt-dlp') && !before.ytdlp.installed) {
    await installYtdlp(onProgress, signal);
    installed.push('yt-dlp');
  } else if (normalized === 'yt-dlp' && before.ytdlp.installed) {
    await installYtdlp(onProgress, signal);
    installed.push('yt-dlp');
  }

  if ((normalized === 'all' || normalized === 'ffmpeg') && !before.ffmpeg.installed) {
    await installFfmpeg(onProgress, signal);
    installed.push('ffmpeg');
  }

  const status = await inspectDependencies();
  return { installed, status };
}
