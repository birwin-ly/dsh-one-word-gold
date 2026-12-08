/**
 * Host half of OneWordGold (一字千金).
 *
 * Fetches the official DeepSeek pricing document once per app start (and at
 * most once a day), parses the CNY table, and serves it to the client half at
 * GET /one-word-gold/prices. No pricing source exists inside DSH: the provider
 * adapters list models without prices, token-meter counts tokens only, and the
 * account API returns balances, so this document is the authority.
 *
 * The Markdown twin of the pricing page is used on purpose: the HTML table is
 * layout-dependent, while "…/pricing.md" is a stable pipe table.
 */
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import zlib from 'node:zlib';

const PRICES_URL = 'https://api-docs.deepseek.com/zh-cn/quick_start/pricing.md';
const ROUTE_PATH = '/one-word-gold/prices';
const ROUTE_TRANSCRIPT = '/one-word-gold/session-txt';
const ROUTE_USAGE = '/one-word-gold/session-usage';
/** Parsed usage per log file, keyed by path; invalidated by mtime and size. */
const usageMemo = new Map();
const REFRESH_MS = 24 * 60 * 60 * 1000;
const FETCH_TIMEOUT_MS = 10_000;
/** 单个日志文件的上限；超过就轮转一份 .1，避免无限增长。 */
const MAX_LOG_BYTES = 1024 * 1024;

// 宿主侧日志：以前很多 catch 是空块，真出问题时现象只是「数字不对」，查不到
// 原因。统一写进 ~/.dsh/one-word-gold/host.log，带轮转和去重，不刷屏。
const hostLogSeen = new Map();
function hostLog(where, error, extra) {
  try {
    const message = error instanceof Error ? (error.stack || error.message) : String(error || '');
    const key = `${where}|${message.slice(0, 200)}`;
    const now = Date.now();
    const last = hostLogSeen.get(key);
    // 同一个问题 10 秒内只记一次，避免轮询把日志刷爆。
    if (last !== undefined && now - last < 10_000) return;
    hostLogSeen.set(key, now);
    if (hostLogSeen.size > 200) {
      for (const [oldKey, at] of hostLogSeen) {
        if (now - at > 60_000) hostLogSeen.delete(oldKey);
      }
    }
    const dir = join(DSH_HOME, 'one-word-gold');
    mkdirSync(dir, { recursive: true });
    const file = join(dir, 'host.log');
    try {
      if (statSync(file).size > MAX_LOG_BYTES) renameSync(file, `${file}.1`);
    } catch { /* 还没写过 */ }
    const suffix = extra === undefined ? '' : ` ${typeof extra === 'string' ? extra : JSON.stringify(extra)}`;
    appendFileSync(file, `${new Date().toISOString()} ${where} ${message}${suffix}\n`, 'utf8');
  } catch { /* 日志本身绝不能抛 */ }
}

/** @type {{ fetchedAt: number, models: Record<string, unknown> | null, error: string | null }} */
const cache = { fetchedAt: 0, models: null, peakWindows: null, error: null };
let inflight = null;

function stripCell(value) {
  return value.replace(/[*`]/g, '').trim();
}

function priceOf(cell) {
  const match = /(\d+(?:\.\d+)?)/.exec(stripCell(cell));
  return match === null ? undefined : Number(match[1]);
}

/**
 * Parse the pricing Markdown into `{ model: { peak: {hit, miss, out}, off: {...} } }`.
 * @param markdown - the fetched document.
 * @returns parsed models, or undefined when the table shape is unrecognized.
 */
export function parsePricing(markdown) {
  const lines = String(markdown).split('\n');
  let models = [];
  for (const line of lines) {
    if (!line.startsWith('|')) continue;
    const cells = line.split('|').map((cell) => stripCell(cell).replace(/\(.*?\)/g, '').trim());
    // The header row of the rate card lists the models as bare ids; accept
    // whatever ids the document currently ships instead of pinning names.
    const found = cells.filter((cell) => /^deepseek-[a-z0-9.-]+$/i.test(cell));
    if (found.length >= 2) {
      models = found;
      break;
    }
  }
  if (models.length === 0) return undefined;

  const table = {};
  for (const model of models) table[model] = { peak: {}, off: {} };

  for (const line of lines) {
    if (!line.startsWith('|')) continue;
    // A pipe row starts and ends with '|', so the outer empty cells are dropped.
    const cells = line.split('|').slice(1, -1).map(stripCell);
    if (cells.length < 3 + models.length) continue;
    if (!cells[0].startsWith('价格')) continue;
    const category = cells[1];
    const tierCell = cells[2];
    const field = category.includes('缓存命中') ? 'hit'
      : category.includes('缓存未命中') ? 'miss'
        : category.includes('输出') ? 'out'
          : undefined;
    if (field === undefined) continue;
    const tier = tierCell.includes('高峰') ? 'peak' : tierCell.includes('空闲') ? 'off' : undefined;
    if (tier === undefined) continue;
    models.forEach((model, index) => {
      const value = priceOf(cells[3 + index]);
      if (value !== undefined) table[model][tier][field] = value;
    });
  }

  for (const model of models) {
    const entry = table[model];
    for (const tier of ['peak', 'off']) {
      if (!(entry[tier].hit >= 0) || !(entry[tier].miss >= 0) || !(entry[tier].out >= 0)) return undefined;
    }
  }
  return table;
}

/**
 * Read the peak window from the document's footnote so a rate-card change does
 * not need a code change. Falls back to the client's built-in window.
 * @param markdown - the fetched document.
 * @returns minute ranges `[[start, end], …]` in local (UTC+8) minutes.
 */
export function parsePeakWindows(markdown) {
  const line = String(markdown)
    .split('\n')
    .find((candidate) => candidate.includes('高峰时段') && /\d{1,2}:\d{2}/.test(candidate));
  if (line === undefined) return undefined;
  const windows = [];
  for (const match of line.matchAll(/(\d{1,2}):(\d{2})\s*[-–—]\s*(\d{1,2}):(\d{2})/g)) {
    const start = Number(match[1]) * 60 + Number(match[2]);
    const end = Number(match[3]) * 60 + Number(match[4]);
    if (end > start) windows.push([start, end]);
  }
  return windows.length > 0 ? windows : undefined;
}

async function fetchPricing() {
  const response = await fetch(PRICES_URL, {
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    headers: { accept: 'text/markdown, text/plain;q=0.9, */*;q=0.5' },
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const markdown = await response.text();
  const models = parsePricing(markdown);
  if (models === undefined) throw new Error('pricing table not recognized');
  return { models, peakWindows: parsePeakWindows(markdown) };
}

async function ensurePricing(force) {
  const fresh = Date.now() - cache.fetchedAt < REFRESH_MS;
  if (!force && fresh && cache.models !== null) return cache;
  if (inflight !== null) return inflight;
  inflight = (async () => {
    try {
      const fresh = await fetchPricing();
      cache.models = fresh.models;
      cache.peakWindows = fresh.peakWindows ?? cache.peakWindows;
      cache.fetchedAt = Date.now();
      cache.error = null;
      console.log('[one-word-gold] prices refreshed:', Object.keys(cache.models).join(', '),
        '| peak windows:', JSON.stringify(cache.peakWindows));
    } catch (error) {
      cache.error = error instanceof Error ? error.message : String(error);
      console.warn('[one-word-gold] price refresh failed:', cache.error);
    } finally {
      inflight = null;
    }
    return cache;
  })();
  return inflight;
}

const DSH_HOME = process.env.DSH_HOME || join(homedir(), '.dsh');
const SESSIONS_DIR = join(DSH_HOME, 'sessions');

/** Session ids are UUID-shaped; anything else never reaches the filesystem. */
const SESSION_ID_PATTERN = /^session-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const TRASH_DIR = join(DSH_HOME, 'sessions-trash');

/**
 * Start-at-login is a shortcut in the user's Startup folder, not a Run key: the
 * Startup folder is plain user-writable storage, so it works without registry
 * permissions, and the user can see and delete the entry in Explorer.
 */
function startupDir() {
  const override = process.env.ONE_WORD_GOLD_STARTUP_DIR;
  if (override) return override;
  const appData = process.env.APPDATA || join(homedir(), 'AppData', 'Roaming');
  return join(appData, 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Startup');
}

const STARTUP_LNK = 'DeepSeek.lnk';
const STARTUP_CMD = 'DeepSeek.cmd';

/**
 * The executable Windows should launch at sign-in. Inside the desktop app the
 * Host runs in Electron's main process, so `process.execPath` is the app
 * binary; when it runs as plain node (`ELECTRON_RUN_AS_NODE`) the launcher is
 * named by the environment instead. `ONE_WORD_GOLD_EXE` overrides both.
 */
export function startupTarget() {
  const override = process.env.ONE_WORD_GOLD_EXE;
  if (override) return override;
  const exec = process.execPath || '';
  if (exec !== '' && !/node\.exe$/i.test(exec)) return exec;
  const appExe = process.env.DSH_NODE_EXECUTABLE;
  if (appExe && /\.exe$/i.test(appExe)) return appExe;
  const resources = process.resourcesPath;
  if (resources) {
    try {
      const base = dirname(resources);
      const candidate = readdirSync(base).find((name) => /\.exe$/i.test(name) && !/unins|crash|helper|update/i.test(name));
      if (candidate) return join(base, candidate);
    } catch { /* fall through */ }
  }
  return exec;
}

function runCommand(file, args) {
  return new Promise((resolve) => {
    let stdout = '';
    let stderr = '';
    let child;
    try {
      child = spawn(file, args, { windowsHide: true });
    } catch (error) {
      resolve({ code: -1, stdout, stderr: error instanceof Error ? error.message : String(error) });
      return;
    }
    child.stdout?.on('data', (chunk) => { stdout += chunk; });
    child.stderr?.on('data', (chunk) => { stderr += chunk; });
    child.on('error', (error) => resolve({ code: -1, stdout, stderr: error.message }));
    child.on('close', (code) => resolve({ code: code === null ? -1 : code, stdout, stderr }));
  });
}

function shortcutPath() { return join(startupDir(), STARTUP_LNK); }
function commandPath() { return join(startupDir(), STARTUP_CMD); }

/** Current state of the login entry, plus what it would point at. */
export async function autostartState() {
  const supported = process.platform === 'win32';
  const target = startupTarget();
  if (!supported) return { ok: true, supported: false, enabled: false, target, value: '', kind: '' };
  const lnk = existsSync(shortcutPath());
  const cmd = !lnk && existsSync(commandPath());
  return {
    ok: true,
    supported: true,
    enabled: lnk || cmd,
    target,
    value: lnk ? shortcutPath() : (cmd ? commandPath() : ''),
    kind: lnk ? 'shortcut' : (cmd ? 'script' : ''),
  };
}

/** Create or remove the login entry. Returns the state read back from disk. */
export async function setAutostart(enabled) {
  if (process.platform !== 'win32') throw new Error('start at login is only supported on Windows');
  const dir = startupDir();
  if (!enabled) {
    for (const file of [shortcutPath(), commandPath()]) {
      try { rmSync(file, { force: true }); } catch { /* already gone */ }
    }
    return autostartState();
  }
  const target = startupTarget();
  if (target === '') throw new Error('cannot resolve the application executable');
  mkdirSync(dir, { recursive: true });
  // A real .lnk first: no console window, and Explorer shows it with the app
  // icon. PowerShell's WScript.Shell COM object is the only dependency-free
  // way to write one.
  const script = [
    `$ErrorActionPreference='Stop'`,
    `$shell = New-Object -ComObject WScript.Shell`,
    `$link = $shell.CreateShortcut(${JSON.stringify(shortcutPath())})`,
    `$link.TargetPath = ${JSON.stringify(target)}`,
    `$link.WorkingDirectory = ${JSON.stringify(dirname(target))}`,
    `$link.IconLocation = ${JSON.stringify(`${target},0`)}`,
    `$link.Description = 'DeepSeek'`,
    `$link.Save()`,
  ].join('; ');
  const result = await runCommand('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script]);
  if (result.code === 0 && existsSync(shortcutPath())) return autostartState();
  // Fallback: a plain script in the Startup folder does the same job.
  writeFileSync(commandPath(), `@echo off\r\nstart "" "${target}"\r\n`, 'utf8');
  if (!existsSync(commandPath())) {
    throw new Error((result.stderr || result.stdout || 'could not write the startup entry').trim());
  }
  return autostartState();
}

/** Show the recycle-bin folder in Explorer, creating it on first use. */
export function openTrashFolder() {
  mkdirSync(TRASH_DIR, { recursive: true });
  const child = spawn('explorer.exe', [TRASH_DIR], { detached: true, stdio: 'ignore' });
  child.on('error', () => { /* Explorer is best effort */ });
  child.unref();
  return TRASH_DIR;
}
const PROJ_CACHE = join(DSH_HOME, 'storages', 'session_projcache', 'sessions');

/** Locate a session directory across all workspace groups. */
function findSessionDir(sessionId) {
  try {
    for (const workspace of readdirSync(SESSIONS_DIR)) {
      const candidate = join(SESSIONS_DIR, workspace, sessionId);
      if (existsSync(candidate)) return candidate;
    }
  } catch (error) {
    hostLog('findSessionDir', error, { sessionId });
  }
  return undefined;
}

/** One entry inside the recycle bin: `<stamp>-<sessionId>`. */
const TRASH_ENTRY_PATTERN = /^(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})-(session-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/;

function folderBytes(dir) {
  let bytes = 0;
  try {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) bytes += folderBytes(path);
      else {
        try { bytes += statSync(path).size; } catch { /* vanished */ }
      }
    }
  } catch {
    /* unreadable folder */
  }
  return bytes;
}

/** Newest-first recycle bin listing. */
function listTrash() {
  let names = [];
  try {
    names = readdirSync(TRASH_DIR, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && TRASH_ENTRY_PATTERN.test(entry.name))
      .map((entry) => entry.name);
  } catch {
    return [];
  }
  const items = [];
  for (const name of names) {
    const match = TRASH_ENTRY_PATTERN.exec(name);
    if (match === null) continue;
    items.push({
      name,
      sessionId: match[7],
      at: new Date(
        Number(match[1]), Number(match[2]) - 1, Number(match[3]),
        Number(match[4]), Number(match[5]), Number(match[6]),
      ).toISOString(),
      bytes: folderBytes(join(TRASH_DIR, name)),
    });
  }
  items.sort((left, right) => (left.name < right.name ? 1 : left.name > right.name ? -1 : 0));
  return items;
}

/** The workspace group that holds the session the caller is looking at. */
function projectOf(sessionId) {
  if (!SESSION_ID_PATTERN.test(sessionId)) return undefined;
  const dir = findSessionDir(sessionId);
  return dir === undefined ? undefined : dirname(dir);
}

function trashStamp() {
  const now = new Date();
  const pad = (value) => String(value).padStart(2, '0');
  return `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
}

/**
 * The sessions store groups logs by an encoded workspace path such as
 * `--C-Users-<name>-Documents-project--`.
 * Separators and literal dashes both became `-`, so the split is ambiguous;
 * try every dash/backslash combination and keep the first existing folder.
 * @returns the workspace root, or null when nothing resolves.
 */
export function decodeWorkspaceGroup(name) {
  const body = name.replace(/^--/, '').replace(/--$/, '');
  const tokens = body.split('-').filter(Boolean);
  if (tokens.length < 2 || tokens[0].length !== 1) return null;
  const root = `${tokens[0]}:\\`;
  const rest = tokens.slice(1);
  const combos = 1 << Math.max(0, Math.min(rest.length - 1, 10));
  for (let mask = 0; mask < combos; mask++) {
    let candidate = root + rest[0];
    for (let index = 1; index < rest.length; index++) {
      candidate += (((mask >> (index - 1)) & 1) ? '-' : '\\') + rest[index];
    }
    try {
      if (existsSync(candidate)) return candidate;
    } catch {
      /* keep trying */
    }
  }
  return null;
}

/** Resolve the workspace folder that owns a session. */
export function workspaceRoot(sessionId) {
  try {
    for (const group of readdirSync(SESSIONS_DIR)) {
      if (existsSync(join(SESSIONS_DIR, group, sessionId))) {
        const root = decodeWorkspaceGroup(group);
        if (root) return root;
      }
    }
  } catch {
    /* no sessions */
  }
  const fallback = join(DSH_HOME, 'one-word-gold', 'exports');
  try {
    mkdirSync(fallback, { recursive: true });
  } catch {
    /* ignore */
  }
  return fallback;
}

/**
 * Workspace tidying: only finished files the user opens directly are allowed
 * to sit at the workspace root; scripts, logs, config and cache files are
 * moved into `<root>/归档/<类别>/`. Directories and dotfiles are never touched,
 * and nothing is ever deleted — the pass is fully reversible.
 */
const ARCHIVE_DIR = '归档';
const SCRIPT_EXTS = new Set(['.cmd', '.bat', '.ps1', '.vbs', '.sh', '.bash', '.py', '.js', '.mjs', '.cjs', '.ts', '.tsx', '.jsx']);
const LOG_EXTS = new Set(['.log']);
const CONFIG_EXTS = new Set(['.json', '.yml', '.yaml', '.toml', '.ini', '.cfg', '.conf', '.env', '.properties']);
const CACHE_EXTS = new Set(['.tmp', '.bak', '.old', '.swp', '.lock', '.cache']);

/** @returns the archive category for a stray file, or undefined to keep it. */
export function classifyWorkspaceFile(name) {
  const ext = extname(name).toLowerCase();
  if (SCRIPT_EXTS.has(ext)) return '脚本';
  if (LOG_EXTS.has(ext)) return '日志';
  if (CONFIG_EXTS.has(ext)) return '配置';
  if (CACHE_EXTS.has(ext)) return '缓存';
  return undefined;
}

/** Move loose non-deliverable root files into `<root>/归档/<类别>/`. */
export function organizeWorkspace(root) {
  const moved = [];
  const kept = [];
  const errors = [];
  let entries;
  try {
    entries = readdirSync(root, { withFileTypes: true });
  } catch (error) {
    return { moved, kept, errors: [error instanceof Error ? error.message : String(error)] };
  }
  for (const entry of entries) {
    if (!entry.isFile()) continue; // never touch directories
    const name = entry.name;
    if (name.startsWith('.')) continue; // never touch dotfiles
    const category = classifyWorkspaceFile(name);
    if (category === undefined) { kept.push(name); continue; }
    const targetDir = join(root, ARCHIVE_DIR, category);
    const target = join(targetDir, name);
    try {
      mkdirSync(targetDir, { recursive: true });
      renameSync(join(root, name), target);
      moved.push({ from: name, to: target, category });
    } catch (error) {
      errors.push(`${name}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  return { moved, kept, errors };
}

function readJsonBody(request) {
  return new Promise((resolve) => {
    let body = '';
    request.on('data', (chunk) => { body += chunk; });
    request.on('end', () => {
      try {
        resolve(JSON.parse(body || '{}'));
      } catch {
        resolve({});
      }
    });
  });
}

function sendJson(response, status, payload) {
  const body = JSON.stringify(payload);
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'content-length': Buffer.byteLength(body),
  });
  response.end(body);
}

/**
 * Decompress an append-only session log. The file stores one Zstandard frame
 * per flush, so decode every frame start and concatenate the results.
 * @param buffer - the raw `.jsonl.zstd` bytes.
 * @returns the decompressed UTF-8 text.
 */
export function decompressSessionLog(buffer) {
  const zstdDecompressSync = zlib.zstdDecompressSync;
  if (typeof zstdDecompressSync !== 'function') {
    throw new Error('Session logs are Zstandard-compressed and need Node.js 22.15+ (zlib.zstdDecompressSync is unavailable in this runtime)');
  }
  const magic = Buffer.from([0x28, 0xb5, 0x2f, 0xfd]);
  const parts = [];
  let index = buffer.indexOf(magic);
  let attempts = 0;
  // A long session can hold thousands of frames; the cap only stops a
  // pathological log from spinning forever.
  while (index >= 0 && attempts < 65536) {
    try {
      parts.push(zstdDecompressSync(buffer.subarray(index)));
    } catch {
      /* not a frame start: a magic-looking byte inside compressed payload */
    }
    attempts += 1;
    index = buffer.indexOf(magic, index + 4);
  }
  if (parts.length === 0) throw new Error('no readable Zstandard frame');
  return Buffer.concat(parts).toString('utf8');
}

/**
 * Parse one session log into its JSONL event records.
 * @param buffer - the raw `.jsonl.zstd` bytes.
 * @returns parsed events, skipping any malformed line.
 */
export function parseSessionEvents(buffer) {
  const events = [];
  let skipped = 0;
  for (const line of decompressSessionLog(buffer).split('\n')) {
    if (line.trim() === '') continue;
    try {
      events.push(JSON.parse(line));
    } catch {
      // A truncated tail line is normal on a live session, but a run of them
      // means the log shape changed — keep a count instead of staying silent.
      skipped += 1;
    }
  }
  if (skipped > 0) hostLog('parseSessionEvents', `${skipped} line(s) skipped`, { total: events.length + skipped });
  return events;
}

/**
 * Sum token usage over every assistant event in the log.
 *
 * The renderer only holds the turns it has lazily loaded, so its own total
 * misses older turns. This reads the whole log instead.
 * @param events - parsed session events in log order.
 * @returns one row per usage-bearing event, oldest first.
 */
export function sessionUsage(events) {
  const count = (value) => (typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : undefined);
  const rows = [];
  for (const event of events) {
    if (!event || (event.type !== 'assistant/message' && event.type !== 'assistant/attempt')) continue;
    const data = event.data || {};
    const turn = typeof data.turn === 'number' ? data.turn : undefined;
    if (turn === undefined) continue;
    let usage = data.usage;
    if (!usage && Array.isArray(data.stream)) {
      for (let index = data.stream.length - 1; index >= 0 && !usage; index -= 1) {
        const record = data.stream[index];
        usage = record ? record.usage || (record.chunk && record.chunk.usage) : undefined;
      }
    }
    if (!usage || typeof usage !== 'object') continue;
    const input = count(usage.inputTokens !== undefined ? usage.inputTokens : usage.promptTokens);
    const output = count(usage.outputTokens !== undefined ? usage.outputTokens : usage.completionTokens);
    if (input === undefined && output === undefined) continue;
    const message = data.message;
    const source = message && message.source;
    rows.push({
      turn,
      model: source && typeof source.model === 'string' ? source.model : '',
      provider: source && typeof source.provider === 'string' ? source.provider : '',
      time: typeof event.time === 'number' ? event.time : 0,
      usage: {
        input: input === undefined ? 0 : input,
        output: output === undefined ? 0 : output,
        read: count(usage.cacheReadTokens !== undefined ? usage.cacheReadTokens : usage.cachedTokens) || 0,
        write: count(usage.cacheWriteTokens) || 0,
      },
    });
  }
  return rows;
}

function textOfContent(content) {
  if (typeof content === 'string') return content.trim();
  if (!Array.isArray(content)) return '';
  return content
    .filter((part) => part && part.type === 'text' && typeof part.text === 'string')
    .map((part) => part.text)
    .join('\n')
    .trim();
}

/**
 * Search the whole session log (not just the turns the UI has lazily loaded).
 * @param buffer - the raw `.jsonl.zstd` bytes.
 * @param needle - the literal query, already lower-cased by the caller.
 * @param cap - maximum number of matches to return.
 * @returns `{ total, matches }` where `matches` carries display metadata.
 */
export function searchSession(buffer, needle, cap = 1000) {
  const events = parseSessionEvents(buffer);
  const matches = [];
  let total = 0;
  for (const event of events) {
    if (!event || typeof event.type !== 'string') continue;
    const data = event.data || {};
    let role = '';
    let text = '';
    let model = '';
    if (event.type === 'user/message') {
      const source = data.source;
      if (!source || source.kind !== 'user') continue;
      text = textOfContent(data.content);
      if (text === '' || text.startsWith('<system-reminder>')) continue;
      role = 'user';
    } else if (event.type === 'assistant/message') {
      const message = data.message;
      if (!message || message.role !== 'assistant') continue;
      text = textOfContent(message.content);
      if (text === '') continue;
      role = 'assistant';
      model = message.source && typeof message.source.model === 'string' ? message.source.model : '';
    } else {
      continue;
    }
    const haystack = text.toLowerCase();
    let from = 0;
    let at;
    while ((at = haystack.indexOf(needle, from)) !== -1) {
      total += 1;
      if (matches.length < cap) {
        const start = Math.max(0, at - 24);
        const end = Math.min(text.length, at + needle.length + 80);
        matches.push({
          role,
          model,
          when: typeof event.time === 'number' ? event.time : 0,
          snippet: (start > 0 ? '…' : '') + text.slice(start, end) + (end < text.length ? '…' : ''),
        });
      }
      from = at + needle.length;
    }
  }
  return { total, matches };
}

function formatStamp(ms) {
  const date = new Date(ms);
  const pad = (value) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} `
    + `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/**
 * Render a readable transcript from session events.
 * @param events - parsed session events in log order.
 * @param options - `sessionId` and the export timestamp.
 * @returns the transcript text plus the session title it found.
 */
export function buildTranscript(events, options) {
  const sessionId = options && options.sessionId ? options.sessionId : '';
  const exportedAt = options && options.exportedAt ? options.exportedAt : Date.now();
  const blocks = [];
  let title = '';

  for (const event of events) {
    if (!event || typeof event.type !== 'string') continue;
    const data = event.data || {};
    if (event.type === 'session/title' && typeof data.title === 'string' && data.title.trim() !== '') {
      title = data.title.trim();
      continue;
    }
    if (event.type === 'user/message') {
      const source = data.source;
      if (!source || source.kind !== 'user') continue;
      const text = textOfContent(data.content);
      if (text === '' || text.startsWith('<system-reminder>')) continue;
      blocks.push({ when: typeof event.time === 'number' ? event.time : exportedAt, role: 'user', text });
      continue;
    }
    if (event.type === 'assistant/message') {
      const message = data.message;
      if (!message || message.role !== 'assistant') continue;
      const text = textOfContent(message.content);
      if (text === '') continue;
      const model = message.source && typeof message.source.model === 'string' ? message.source.model : '';
      blocks.push({ when: typeof event.time === 'number' ? event.time : exportedAt, role: 'assistant', text, model });
    }
  }

  const users = blocks.filter((block) => block.role === 'user').length;
  const assistants = blocks.length - users;
  const en = String((options && options.lang) || '').toLowerCase().startsWith('en');
  const sep = en ? ': ' : '：';
  const lines = [en ? 'Conversation transcript' : '会话记录'];
  if (title !== '') lines.push(`${en ? 'Title' : '标题'}${sep}${title}`);
  if (sessionId !== '') lines.push(`Session${sep}${sessionId}`);
  lines.push(`${en ? 'Exported' : '导出时间'}${sep}${formatStamp(exportedAt)}`);
  lines.push(en
    ? `Messages: ${users} from the user, ${assistants} from the assistant`
    : `消息：用户 ${users} 条 / 助手 ${assistants} 条`);
  lines.push('─'.repeat(48));
  for (const block of blocks) {
    lines.push('');
    const who = block.role === 'user' ? (en ? 'User' : '用户') : (en ? 'Assistant' : '助手');
    const suffix = block.model ? (en ? ` (${block.model})` : `（${block.model}）`) : '';
    lines.push(`[${formatStamp(block.when)}] ${who}${suffix}`);
    lines.push(block.text);
  }
  lines.push('');
  return { title, text: lines.join('\n') };
}

function transcriptFilename(title, exportedAt, lang) {
  const date = new Date(exportedAt);
  const pad = (value) => String(value).padStart(2, '0');
  const stamp = `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}`
    + `-${pad(date.getHours())}${pad(date.getMinutes())}`;
  const base = (title || 'session').replace(/[\\/:*?"<>|\r\n\t]/g, '_').slice(0, 60);
  const prefix = String(lang || '').toLowerCase().startsWith('en') ? 'conversation' : '对话记录';
  return `${prefix}-${base}-${stamp}.txt`;
}

/**
 * Locate one session's log file under the sessions directory.
 * @param sessionId - the validated session id.
 * @returns the absolute log path, or undefined when the session is unknown.
 */
export function findSessionLog(sessionId) {
  try {
    for (const workspace of readdirSync(SESSIONS_DIR)) {
      const file = join(SESSIONS_DIR, workspace, sessionId, 'session.v4.jsonl.zstd');
      if (existsSync(file)) return file;
    }
  } catch {
    /* no sessions directory yet */
  }
  return undefined;
}

const KEEPER_TASK = 'DSH OneWordGold Window Keeper';
/** Earliest time the next failed keeper start may be retried. */
let keeperRetryAt = 0;

/**
 * Keep the desktop window's position and size across restarts.
 *
 * The Electron main process lives inside app.asar and hard-codes 1280x820 with no
 * persistence, and the DSH host plugin cannot reach Electron's BrowserWindow, so a
 * small external keeper watches the window through the Win32 API. The keeper is a
 * per-user logon scheduled task pointing at THIS copy's script: that is what makes
 * it outlive the app it watches, and it is also why another user gets a working
 * keeper without installing anything - the task runs in their own session.
 */
function keeperScriptPath() {
  return join(dirname(fileURLToPath(import.meta.url)), 'bin', 'window-keeper.ps1');
}

function keeperStatePaths() {
  const stateDir = join(DSH_HOME, 'one-word-gold');
  return {
    stateDir,
    state: join(stateDir, 'window.json'),
    pidFile: join(stateDir, 'window.pid'),
    off: join(stateDir, 'keeper.off'),
  };
}

/** Append to the same log the keeper writes, so both halves are diagnosable. */
function keeperLog(message) {
  try {
    const { stateDir } = keeperStatePaths();
    mkdirSync(stateDir, { recursive: true });
    appendFileSync(join(stateDir, 'keeper.log'), `${new Date().toISOString()} host ${message}\n`, 'utf8');
  } catch {
    /* logging must never break the plugin */
  }
}

/** Read the keeper pid when it belongs to a live PowerShell process. */
function liveKeeperPid(pidFile) {
  try {
    const pid = Number.parseInt(readFileSync(pidFile, 'utf8').trim(), 10);
    if (!Number.isInteger(pid) || pid <= 0) return 0;
    process.kill(pid, 0);
    return pid;
  } catch {
    return 0;
  }
}

/**
 * Make sure a keeper is running and a logon task points at this copy's script.
 *
 * Two things can go wrong with a long-lived scheduled task: its command line can
 * keep pointing at a script path from an older install, and Task Scheduler can be
 * left reporting "Running" after the process was killed, which then blocks every
 * later /run. Recreating the task whenever no keeper is alive fixes both in one
 * step - it re-points the task and resets the stuck instance state - and it costs
 * nothing on the common path, because a live keeper short-circuits first.
 *
 * A failed attempt backs off for five minutes: the watchdog calls this every
 * 30 s, and spawning schtasks that often on a machine where Task Scheduler is
 * unavailable would be worse than not trying at all.
 */
function ensureWindowKeeper() {
  if (process.platform !== 'win32') return false;
  // An uninstall leaves a marker behind. Without it, any host that still has the
  // plugin loaded (a second app instance, an old watchdog timer that survived a
  // reload) would happily reinstall the task seconds after the user removed it.
  // The marker is cleared when the plugin is applied again.
  if (existsSync(keeperStatePaths().off)) return false;
  try {
    const script = keeperScriptPath();
    if (!existsSync(script)) {
      keeperLog(`keeper-script-missing ${script}`);
      return false;
    }
    const { pidFile } = keeperStatePaths();
    if (liveKeeperPid(pidFile) !== 0) return true;
    if (Date.now() < keeperRetryAt) return false;
    const options = { windowsHide: true, stdio: 'ignore' };
    const tr = `powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "${script}"`;
    const create = spawn('schtasks.exe', [
      '/create', '/tn', KEEPER_TASK,
      '/tr', tr,
      '/sc', 'onlogon',
      '/f',
    ], options);
    create.on('error', (error) => {
      keeperRetryAt = Date.now() + 5 * 60 * 1000;
      keeperLog(`task-create-error ${error.message}`);
    });
    create.on('exit', (code) => {
      if (code !== 0) {
        keeperRetryAt = Date.now() + 5 * 60 * 1000;
        keeperLog(`task-create-failed code=${code} script=${script}`);
        return;
      }
      // Registration is what "internalised into the host" means: the task now
      // lives in Task Scheduler and points at the installed script, so it
      // survives this process and every later app start.
      keeperLog(`task-registered script=${script}`);
      spawn('schtasks.exe', ['/run', '/tn', KEEPER_TASK], options).unref();
    });
    create.unref();
    return true;
  } catch (error) {
    keeperRetryAt = Date.now() + 5 * 60 * 1000;
    keeperLog(`task-create-threw ${error instanceof Error ? error.message : String(error)}`);
    // window memory is best effort and must never break the plugin
    return false;
  }
}

/**
 * Undo everything the keeper installed: the logon task, the watcher process and
 * its pid file. Unloading the plugin must leave the machine as it was, otherwise
 * a leftover task keeps a PowerShell process alive forever after the package is
 * gone and its script path no longer exists.
 */
export function stopWindowKeeper() {
  if (process.platform !== 'win32') return;
  const { pidFile, off } = keeperStatePaths();
  keeperRetryAt = 0;
  try {
    // Write the marker first: from this instant on no ensure call in any host can
    // bring the task back, even if the delete below races with a watchdog tick.
    writeFileSync(off, new Date().toISOString());
  } catch {
    /* state dir gone, nothing to protect */
  }
  try {
    const pid = liveKeeperPid(pidFile);
    if (pid !== 0) {
      process.kill(pid);
      keeperLog(`keeper-stopped pid=${pid}`);
    }
  } catch {
    /* already gone */
  }
  try {
    spawn('schtasks.exe', ['/delete', '/tn', KEEPER_TASK, '/f'], { windowsHide: true, stdio: 'ignore' }).unref();
    keeperLog('task-deleted');
  } catch {
    /* task never existed */
  }
  try {
    rmSync(pidFile, { force: true });
  } catch {
    /* nothing to remove */
  }
}

/**
 * Host half: serve the parsed table and warm it once per process start.
 */
/**
 * Chinese public holidays that shift the off-peak window, plus the make-up
 * workdays that fall on a weekend. Source: 国务院办公厅 国办发明电〔2025〕7号
 * (https://www.gov.cn/zhengce/zhengceku/202511/content_7047091.htm). Extend the
 * lists when the next year's notice lands; unknown years fall back to weekends.
 */
const CN_HOLIDAYS = {
  2026: {
    holidays: [
      '2026-01-01', '2026-01-02', '2026-01-03',
      '2026-02-15', '2026-02-16', '2026-02-17', '2026-02-18', '2026-02-19',
      '2026-02-20', '2026-02-21', '2026-02-22', '2026-02-23',
      '2026-04-04', '2026-04-05', '2026-04-06',
      '2026-05-01', '2026-05-02', '2026-05-03', '2026-05-04', '2026-05-05',
      '2026-06-19', '2026-06-20', '2026-06-21',
      '2026-09-25', '2026-09-26', '2026-09-27',
      '2026-10-01', '2026-10-02', '2026-10-03', '2026-10-04', '2026-10-05',
      '2026-10-06', '2026-10-07',
    ],
    workdays: ['2026-01-04', '2026-02-14', '2026-02-28', '2026-05-09', '2026-09-20', '2026-10-10'],
  },
};

/** Beijing wall clock for `now`, as a date key plus weekday and minute-of-day. */
function beijingClock(now = Date.now()) {
  const shifted = new Date(now + 8 * 3600 * 1000);
  return {
    date: shifted.toISOString().slice(0, 10),
    year: shifted.getUTCFullYear(),
    weekday: shifted.getUTCDay(),
    minutes: shifted.getUTCHours() * 60 + shifted.getUTCMinutes(),
  };
}

/** Whether `now` sits inside a peak (higher-price) window, holidays excluded. */
function isPeakNow(windows, now = Date.now()) {
  const { date, year, weekday, minutes } = beijingClock(now);
  const calendar = CN_HOLIDAYS[year];
  const holiday = calendar !== undefined && calendar.holidays.includes(date);
  const makeUp = calendar !== undefined && calendar.workdays.includes(date);
  if (holiday && !makeUp) return false;
  if (!makeUp && (weekday === 0 || weekday === 6)) return false;
  if (!Array.isArray(windows)) return false;
  return windows.some((window) => Array.isArray(window) && minutes >= window[0] && minutes < window[1]);
}

export function apply(ctx) {
  void ensurePricing(true);
  // Loading the plugin means "the keeper should be running": drop the uninstall
  // marker a previous removal left, or ensureWindowKeeper would refuse to work.
  try {
    rmSync(keeperStatePaths().off, { force: true });
  } catch {
    /* nothing to clear */
  }
  // A keeper that dies mid-session (OOM, a stray taskkill, an antivirus) would
  // otherwise stay dead until the next app start, losing the window memory of
  // everything the user did in between. The watchdog is a 30 s timer that costs
  // one pid read on the happy path and only spawns schtasks when the process is
  // really gone.
  //
  // It hangs off ctx.effect rather than ctx.on('dispose') on purpose: measured on
  // this build, disabling the bundle ran the effect cleanups (the routes answered
  // 404 again) but never the dispose listener, so every reload left its watchdog
  // behind and those old timers kept reinstalling the task after the plugin was
  // gone. An effect cleanup is the only teardown this build actually runs.
  ctx.effect(() => {
    ensureWindowKeeper();
    const keeperWatchdog = setInterval(() => {
      ensureWindowKeeper();
    }, 30000);
    keeperWatchdog.unref?.();
    return () => {
      clearInterval(keeperWatchdog);
      stopWindowKeeper();
    };
  });

  ctx.inject(['webServer'], (scope) => {
    scope.effect(() => scope.webServer.register({
      kind: 'exact',
      path: ROUTE_PATH,
      handler: async (req, res) => {
        const snapshot = await ensurePricing(false);
        const calendar = CN_HOLIDAYS[beijingClock().year];
        const body = JSON.stringify({
          fetchedAt: snapshot.fetchedAt,
          error: snapshot.error,
          source: PRICES_URL,
          models: snapshot.models,
          peakWindows: snapshot.peakWindows,
          peakNow: isPeakNow(snapshot.peakWindows),
          holidays: calendar === undefined ? [] : calendar.holidays,
          workdays: calendar === undefined ? [] : calendar.workdays,
        });
        res.writeHead(200, {
          'content-type': 'application/json; charset=utf-8',
          'cache-control': 'no-store',
          'content-length': Buffer.byteLength(body),
        });
        res.end(body);
      },
    }), 'one-word-gold: pricing route');

    scope.effect(() => scope.webServer.register({
      kind: 'exact',
      path: ROUTE_TRANSCRIPT,
      handler: (req, res) => {
        const reply = (status, body, headers) => {
          res.writeHead(status, { 'cache-control': 'no-store', ...headers });
          res.end(body);
        };
        let sessionId = '';
        let save = false;
        try {
          const params = new URL(req.url, 'http://127.0.0.1').searchParams;
          sessionId = params.get('session') || '';
          save = params.get('save') === '1';
        } catch {
          sessionId = '';
          save = false;
        }
        if (!SESSION_ID_PATTERN.test(sessionId)) {
          reply(400, 'invalid session id', { 'content-type': 'text/plain; charset=utf-8' });
          return;
        }
        const file = findSessionLog(sessionId);
        if (file === undefined) {
          reply(404, 'session log not found', { 'content-type': 'text/plain; charset=utf-8' });
          return;
        }
        try {
          const events = parseSessionEvents(readFileSync(file));
          const lang = String(req.headers['accept-language'] || '');
          const exportedAt = Date.now();
          const { title, text } = buildTranscript(events, { sessionId, exportedAt, lang });
          const filename = transcriptFilename(title, exportedAt, lang);
          if (save) {
            // Keep a copy in the workspace so deleting a session never loses
            // the conversation: the folder itself moves to sessions-trash.
            const target = join(workspaceRoot(sessionId), filename);
            writeFileSync(target, text, 'utf8');
            reply(200, JSON.stringify({ ok: true, path: target, filename }), {
              'content-type': 'application/json; charset=utf-8',
            });
            return;
          }
          reply(200, text, {
            'content-type': 'text/plain; charset=utf-8',
            'content-disposition': `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`,
            'x-session-title': encodeURIComponent(title),
            'content-length': Buffer.byteLength(text),
          });
        } catch (error) {
          const reason = error instanceof Error ? error.message : String(error);
          reply(500, `session log unreadable: ${reason}`, { 'content-type': 'text/plain; charset=utf-8' });
        }
      },
    }), 'one-word-gold: transcript route');

    scope.effect(() => scope.webServer.register({
      kind: 'exact',
      path: ROUTE_USAGE,
      handler: (req, res) => {
        const reply = (status, body) => {
          res.writeHead(status, { 'cache-control': 'no-store', 'content-type': 'application/json; charset=utf-8' });
          res.end(body);
        };
        let sessionId = '';
        try {
          sessionId = new URL(req.url, 'http://127.0.0.1').searchParams.get('session') || '';
        } catch {
          sessionId = '';
        }
        if (!SESSION_ID_PATTERN.test(sessionId)) {
          reply(400, JSON.stringify({ ok: false, error: 'invalid session id' }));
          return;
        }
        const file = findSessionLog(sessionId);
        if (file === undefined) {
          reply(404, JSON.stringify({ ok: false, error: 'session log not found' }));
          return;
        }
        try {
          const stats = statSync(file);
          const cached = usageMemo.get(file);
          if (cached && cached.mtimeMs === stats.mtimeMs && cached.size === stats.size) {
            reply(200, JSON.stringify({ ok: true, sessionId, rows: cached.rows }));
            return;
          }
          const rows = sessionUsage(parseSessionEvents(readFileSync(file)));
          usageMemo.set(file, { mtimeMs: stats.mtimeMs, size: stats.size, rows });
          reply(200, JSON.stringify({ ok: true, sessionId, rows }));
        } catch (error) {
          const reason = error instanceof Error ? error.message : String(error);
          reply(500, JSON.stringify({ ok: false, error: reason }));
        }
      },
    }), 'one-word-gold: usage route');

    scope.effect(() => scope.webServer.register({
      kind: 'exact',
      path: '/one-word-gold/session-delete',
      handler: async (request, response) => {
        if (request.method !== 'POST') {
          sendJson(response, 405, { ok: false, error: 'POST required' });
          return;
        }
        // The app posts JSON from its own origin. Requiring JSON also rules
        // out cross-site form posts, since they cannot set this content type.
        const contentType = String(request.headers['content-type'] || '').toLowerCase();
        if (!contentType.startsWith('application/json')) {
          sendJson(response, 415, { ok: false, error: 'application/json required' });
          return;
        }
        const body = await readJsonBody(request);
        const sessionId = typeof body.sessionId === 'string' ? body.sessionId.trim() : '';
        if (!SESSION_ID_PATTERN.test(sessionId)) {
          sendJson(response, 400, { ok: false, error: 'invalid session id' });
          return;
        }
        const dir = findSessionDir(sessionId);
        if (dir === undefined) {
          sendJson(response, 404, { ok: false, error: 'session not found' });
          return;
        }
        try {
          const target = join(TRASH_DIR, `${trashStamp()}-${sessionId}`);
          mkdirSync(TRASH_DIR, { recursive: true });
          renameSync(dir, target);
          try {
            rmSync(join(PROJ_CACHE, `${sessionId}.json`), { force: true });
          } catch {
            /* cache entry is best effort */
          }
          sendJson(response, 200, { ok: true, movedTo: target });
        } catch (error) {
          sendJson(response, 500, { ok: false, error: error instanceof Error ? error.message : String(error) });
        }
      },
    }), 'one-word-gold: session delete route');

    scope.effect(() => scope.webServer.register({
      kind: 'exact',
      path: '/one-word-gold/trash',
      handler: (request, response) => {
        if (request.method !== 'GET') {
          sendJson(response, 405, { ok: false, error: 'GET required' });
          return;
        }
        sendJson(response, 200, { ok: true, items: listTrash() });
      },
    }), 'one-word-gold: trash list route');

    scope.effect(() => scope.webServer.register({
      kind: 'exact',
      path: '/one-word-gold/autostart',
      handler: async (request, response) => {
        if (request.method === 'GET') {
          try {
            sendJson(response, 200, await autostartState());
          } catch (error) {
            sendJson(response, 500, { ok: false, error: error instanceof Error ? error.message : String(error) });
          }
          return;
        }
        if (request.method !== 'POST') {
          sendJson(response, 405, { ok: false, error: 'GET or POST required' });
          return;
        }
        // Same JSON gate as the delete route: only the app's own origin can
        // flip a login hook, since a cross-site form post cannot set it.
        const contentType = String(request.headers['content-type'] || '').toLowerCase();
        if (!contentType.startsWith('application/json')) {
          sendJson(response, 415, { ok: false, error: 'application/json required' });
          return;
        }
        const body = await readJsonBody(request);
        if (typeof body.enabled !== 'boolean') {
          sendJson(response, 400, { ok: false, error: 'enabled must be a boolean' });
          return;
        }
        try {
          sendJson(response, 200, await setAutostart(body.enabled));
        } catch (error) {
          sendJson(response, 500, { ok: false, error: error instanceof Error ? error.message : String(error) });
        }
      },
    }), 'one-word-gold: autostart route');

    scope.effect(() => scope.webServer.register({
      kind: 'exact',
      path: '/one-word-gold/trash-open',
      handler: (request, response) => {
        if (request.method !== 'POST' && request.method !== 'GET') {
          sendJson(response, 405, { ok: false, error: 'POST required' });
          return;
        }
        try {
          sendJson(response, 200, { ok: true, path: openTrashFolder() });
        } catch (error) {
          sendJson(response, 500, { ok: false, error: error instanceof Error ? error.message : String(error) });
        }
      },
    }), 'one-word-gold: trash folder route');

    scope.effect(() => scope.webServer.register({
      kind: 'exact',
      path: '/one-word-gold/trash-restore',
      handler: async (request, response) => {
        if (request.method !== 'POST') {
          sendJson(response, 405, { ok: false, error: 'POST required' });
          return;
        }
        // Same JSON gate as the delete route: a cross-site form post cannot
        // set this content type, so the endpoint stays same-origin only.
        const contentType = String(request.headers['content-type'] || '').toLowerCase();
        if (!contentType.startsWith('application/json')) {
          sendJson(response, 415, { ok: false, error: 'application/json required' });
          return;
        }
        const body = await readJsonBody(request);
        const name = typeof body.name === 'string' ? body.name.trim() : '';
        const match = TRASH_ENTRY_PATTERN.exec(name);
        if (match === null) {
          sendJson(response, 400, { ok: false, error: 'invalid trash entry' });
          return;
        }
        const source = join(TRASH_DIR, name);
        if (!existsSync(source)) {
          sendJson(response, 404, { ok: false, error: 'entry not found' });
          return;
        }
        const sessionId = match[7];
        let project = projectOf(typeof body.sessionId === 'string' ? body.sessionId : '');
        if (project === undefined) {
          // Fall back to the most recently touched workspace group so a
          // restore never lands in an unrelated folder.
          let best; let bestTime = -Infinity;
          try {
            for (const entry of readdirSync(SESSIONS_DIR, { withFileTypes: true })) {
              if (!entry.isDirectory()) continue;
              const path = join(SESSIONS_DIR, entry.name);
              const time = statSync(path).mtimeMs;
              if (time > bestTime) { bestTime = time; best = path; }
            }
          } catch {
            /* no sessions folder */
          }
          project = best;
        }
        if (project === undefined) {
          sendJson(response, 500, { ok: false, error: 'no workspace folder' });
          return;
        }
        mkdirSync(project, { recursive: true });
        const target = join(project, sessionId);
        if (existsSync(target)) {
          sendJson(response, 409, { ok: false, error: 'session already exists' });
          return;
        }
        try {
          renameSync(source, target);
          sendJson(response, 200, { ok: true, sessionId, restoredTo: target });
        } catch (error) {
          sendJson(response, 500, { ok: false, error: error instanceof Error ? error.message : String(error) });
        }
      },
    }), 'one-word-gold: trash restore route');

    // Organize the workspace that owns the caller's session: move stray
    // non-deliverable files at the root into 归档/<类别>/, keep the rest.
    scope.effect(() => scope.webServer.register({
      kind: 'exact',
      path: '/one-word-gold/workspace-organize',
      handler: async (request, response) => {
        if (request.method !== 'POST') {
          sendJson(response, 405, { ok: false, error: 'POST required' });
          return;
        }
        // Same JSON gate as the delete/restore routes: a cross-site form post
        // cannot set this content type, so the endpoint stays same-origin only.
        const contentType = String(request.headers['content-type'] || '').toLowerCase();
        if (!contentType.startsWith('application/json')) {
          sendJson(response, 415, { ok: false, error: 'application/json required' });
          return;
        }
        const body = await readJsonBody(request);
        const sessionId = typeof body.sessionId === 'string' ? body.sessionId.trim() : '';
        if (!SESSION_ID_PATTERN.test(sessionId)) {
          sendJson(response, 400, { ok: false, error: 'invalid session id' });
          return;
        }
        if (findSessionDir(sessionId) === undefined) {
          sendJson(response, 404, { ok: false, error: 'session not found' });
          return;
        }
        const root = workspaceRoot(sessionId);
        const result = organizeWorkspace(root);
        sendJson(response, 200, { ok: true, workspace: root, archive: join(root, ARCHIVE_DIR), ...result });
      },
    }), 'one-word-gold: workspace organize route');

    // Diagnostics: the client reports a section that failed to mount, so a
    // silent try/catch in the page does not hide a broken section from the
    // user (or from us). The file lives next to the window state.
    scope.effect(() => scope.webServer.register({
      kind: 'exact',
      path: '/one-word-gold/client-error',
      handler: (request, response) => {
        try {
          const url = new URL(request.url || '/', 'http://localhost');
          const where = url.searchParams.get('where') || 'unknown';
          const message = url.searchParams.get('message') || '';
          const line = `${new Date().toISOString()} ${where} ${message}\n`;
          const dir = join(DSH_HOME, 'one-word-gold');
          mkdirSync(dir, { recursive: true });
          const file = join(dir, 'client-error.log');
          // 超过 1MB 轮转一份 .1，长期运行不会把磁盘写满。
          try {
            if (statSync(file).size > MAX_LOG_BYTES) renameSync(file, `${file}.1`);
          } catch { /* 文件还不存在 */ }
          appendFileSync(file, line, 'utf8');
        } catch { /* diagnostics must never throw */ }
        sendJson(response, 200, { ok: true });
      },
    }), 'one-word-gold: client error route');

    // Full-transcript search: the UI only renders a lazy window of turns, so
    // counting matches from the DOM misses everything the user has scrolled
    // away from. This endpoint reads the session log on disk and returns the
    // authoritative total plus a bounded list of snippets for display.
    scope.effect(() => scope.webServer.register({
      kind: 'exact',
      path: '/one-word-gold/search',
      handler: (request, response) => {
        let sessionId = '';
        let query = '';
        try {
          const params = new URL(request.url || '/', 'http://127.0.0.1').searchParams;
          sessionId = params.get('session') || '';
          query = params.get('q') || '';
        } catch {
          sessionId = '';
          query = '';
        }
        const needle = query.trim().toLowerCase();
        if (needle === '') {
          sendJson(response, 200, { ok: true, total: 0, matches: [] });
          return;
        }
        if (!SESSION_ID_PATTERN.test(sessionId)) {
          sendJson(response, 400, { ok: false, error: 'invalid session id' });
          return;
        }
        const file = findSessionLog(sessionId);
        if (file === undefined) {
          sendJson(response, 404, { ok: false, error: 'session log not found' });
          return;
        }
        try {
          const { total, matches } = searchSession(readFileSync(file), needle);
          sendJson(response, 200, { ok: true, total, matches });
        } catch (error) {
          sendJson(response, 500, { ok: false, error: error instanceof Error ? error.message : String(error) });
        }
      },
    }), 'one-word-gold: search route');

    // Window-geometry diagnostics. The plugin itself cannot call Win32 (it is
    // plain JS) and a sandboxed shell cannot compile a P/Invoke shim, so this
    // route shells out to the keeper script, which the app runs unsandboxed:
    // `?probe=1` lists monitors and app windows, `?move=x,y,w,h` repositions the
    // frame (proves the save path), `?restart=1` bounces the keeper, and the bare
    // URL returns pid liveness, the state file and the log tail.
    scope.effect(() => scope.webServer.register({
      kind: 'exact',
      path: '/one-word-gold/keeper',
      handler: (request, response) => {
        const { pidFile, state } = keeperStatePaths();
        let probe = false;
        let restart = false;
        let move = '';
        let windowAction = '';
        let metrics = false;
        let crash = false;
        let reset = false;
        let uninstall = false;
        try {
          const params = new URL(request.url || '/', 'http://127.0.0.1').searchParams;
          probe = params.get('probe') === '1';
          restart = params.get('restart') === '1';
          move = params.get('move') || '';
          windowAction = params.get('window') || '';
          metrics = params.get('metrics') === '1';
          crash = params.get('crash') === '1';
          reset = params.get('reset') === '1';
          uninstall = params.get('uninstall') === '1';
        } catch {
          probe = false;
          restart = false;
          move = '';
          windowAction = '';
          metrics = false;
          crash = false;
          reset = false;
          uninstall = false;
        }
        if (reset) {
          stopWindowKeeper();
          const started = ensureWindowKeeper();
          sendJson(response, 200, { ok: true, reset: true, restarted: started, pid: liveKeeperPid(pidFile) });
          return;
        }
        if (uninstall) {
          // Leave the machine exactly as if the plugin had never run, so the
          // next plugin load can be checked for "installs itself on first use".
          stopWindowKeeper();
          try { rmSync(pidFile, { force: true }); } catch { /* already gone */ }
          sendJson(response, 200, { ok: true, uninstalled: true, pid: 0 });
          return;
        }
        if (crash) {
          // Kill the watcher without any cleanup: this is the only way to prove
          // the in-host watchdog brings it back after a real crash.
          const pid = liveKeeperPid(pidFile);
          if (pid === 0) {
            sendJson(response, 200, { ok: false, error: 'no live keeper to crash' });
            return;
          }
          const killer = spawn('powershell.exe', [
            '-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command',
            `Stop-Process -Id ${pid} -Force -ErrorAction SilentlyContinue`,
          ], { windowsHide: true, stdio: 'ignore' });
          killer.on('exit', () => {
            keeperLog(`crash-simulated pid=${pid}`);
            sendJson(response, 200, { ok: true, crashed: pid, pid: liveKeeperPid(pidFile) });
          });
          return;
        }
        if (restart) {
          stopWindowKeeper();
          const started = ensureWindowKeeper();
          sendJson(response, 200, { ok: true, restarted: started, pid: liveKeeperPid(pidFile) });
          return;
        }
        if (probe !== true && move !== '' && !/^\d{1,5},\d{1,5},\d{1,5},\d{1,5}$/.test(move)) {
          sendJson(response, 400, { ok: false, error: 'move expects x,y,width,height' });
          return;
        }
        if (windowAction !== '' && !/^(maximize|restore|minimize)$/.test(windowAction)) {
          sendJson(response, 400, { ok: false, error: 'window expects maximize|restore|minimize' });
          return;
        }
        const script = keeperScriptPath();
        const pid = liveKeeperPid(pidFile);
        if (!probe && move === '' && windowAction === '' && !metrics) {
          let stateText = '';
          let tail = '';
          try { stateText = readFileSync(state, 'utf8'); } catch { stateText = ''; }
          try {
            const logFile = join(dirname(state), 'keeper.log');
            const lines = readFileSync(logFile, 'utf8').split(/\r?\n/).filter((line) => line !== '');
            tail = lines.slice(-12).join('\n');
          } catch { tail = ''; }
          sendJson(response, 200, {
            ok: true,
            script,
            scriptExists: existsSync(script),
            pidFile,
            pid,
            alive: pid !== 0,
            state: stateText === '' ? null : JSON.parse(stateText.replace(/^\uFEFF/, '')),
            log: tail,
          });
          return;
        }
        const child = spawn('powershell.exe', [
          '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', script,
          ...(probe === true
            ? ['-Probe']
            : metrics
              ? ['-Metrics', '-Seconds', '30']
              : windowAction !== ''
                ? ['-Window', windowAction]
                : ['-Move', String(move)]),
        ], { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
        let out = '';
        let err = '';
        child.stdout.on('data', (chunk) => { out += String(chunk); });
        child.stderr.on('data', (chunk) => { err += String(chunk); });
        child.on('error', (error) => {
          sendJson(response, 500, { ok: false, error: error.message });
        });
        child.on('exit', (code) => {
          sendJson(response, 200, { ok: code === 0, code, stdout: out, stderr: err });
        });
      },
    }), 'one-word-gold: keeper diagnostics route');
  });
}

