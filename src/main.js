const { app, BrowserWindow, Tray, Menu, screen, ipcMain, powerMonitor } = require('electron');
const path = require('path');
const store = require('./store');
const fs = require('fs');
const { shell } = require('electron');
let welcome;
const smoke = process.argv.includes('--smoke');
const t = (en, fa) => cfg.lang === 'en' ? en : fa;
const logFile = () => path.join(app.getPath('userData'), 'cat.log');
function log(msg) {
  try {
    if (fs.existsSync(logFile()) && fs.statSync(logFile()).size > 200000) fs.unlinkSync(logFile());
    fs.appendFileSync(logFile(), `${new Date().toISOString()} ${app.getVersion()} ${msg}\n`);
  } catch {}
}
process.on('uncaughtException', e => { log(e.stack || e); if (smoke) { console.error(e); app.exit(1); } });
function report() {
  log('User opened a problem report');
  shell.showItemInFolder(logFile());
  try { // owner and repo are written by the release build
    const y = fs.readFileSync(path.join(process.resourcesPath, 'app-update.yml'), 'utf8');
    const get = k => y.match(new RegExp(`^${k}: (.+)$`, 'm'))[1].trim();
    shell.openExternal(`https://github.com/${get('owner')}/${get('repo')}/issues/new`);
  } catch (e) { log('No repository info: ' + e.message); }
}
function openWelcome() {
  if (alive(welcome)) return welcome.focus();
  welcome = new BrowserWindow({ width: 460, height: 520, autoHideMenuBar: true, backgroundColor: '#0b0a24', icon: path.join(__dirname, 'icon.ico'), webPreferences: web });
  welcome.loadFile(path.join(__dirname, 'welcome.html'), { query: { lang: cfg.lang } });
}
function startUpdates() {
  if (!app.isPackaged || smoke || process.env.PORTABLE_EXECUTABLE_FILE) return;
  const { autoUpdater } = require('electron-updater');
  autoUpdater.on('error', e => log('Update: ' + e.message));
  const check = () => autoUpdater.checkForUpdatesAndNotify().catch(e => log('Update: ' + e.message));
  check(); setInterval(check, 6 * 3600 * 1000);
}

let cat, settings, tray, toy, cfg, file, pos;
let quitting = false, timer, last = '';
let held = false, ctrl = false, keys = [], win = null, full = false;
const web = { preload: path.join(__dirname, 'preload.js'), backgroundThrottling: false, autoplayPolicy: 'no-user-gesture-required' };
const winSize = () => Math.round(360 * cfg.size);
function probeFactory() {
  if (process.platform !== 'win32') return null;
  const koffi = require('koffi'), u = koffi.load('user32.dll');
  koffi.struct('RECT', { l: 'long', t: 'long', r: 'long', b: 'long' });
  const fg = u.func('void* __stdcall GetForegroundWindow()');
  const rect = u.func('bool __stdcall GetWindowRect(void* h, _Out_ RECT* r)');
  const cls = u.func('int __stdcall GetClassNameW(void* h, _Out_ uint8_t* s, int n)');
  return () => {
    const h = fg(), r = {}, buf = Buffer.alloc(512);
    win = null; full = false;
    if (!h || !rect(h, r)) return;
    const name = buf.toString('utf16le', 0, cls(h, buf, 256) * 2);
    if (/^(Progman|WorkerW|Shell_TrayWnd)$/.test(name)) return;
    const d = screen.screenToDipRect(null, { x: r.l, y: r.t, width: r.r - r.l, height: r.b - r.t });
    const b = screen.getDisplayMatching(d).bounds;
    full = d.x <= b.x && d.y <= b.y && d.x + d.width >= b.x + b.width && d.y + d.height >= b.y + b.height;
    if (!full && d.width > 200) win = d;
  };
}
const hidden = () => cfg.paused || (cfg.hideFull && full);
function throwToy(kind) {
  const p = screen.getCursorScreenPoint();
  cat.webContents.send('toy', { kind, x: p.x, y: p.y });
}
function moveToy(t) {
  // The toy window only exists while a toy does, to save memory.
  if (!t || hidden() || !alive(cat)) { if (alive(toy)) toy.destroy(); toy = null; return; }
  if (!toy) {
    toy = new BrowserWindow({ width: 60, height: 60, transparent: true, frame: false, focusable: false, skipTaskbar: true, show: false });
    toy.setIgnoreMouseEvents(true); toy.setAlwaysOnTop(true, 'screen-saver');
  }
  if (toy.kind !== t.kind) { toy.kind = t.kind; toy.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(`<body style="margin:0;overflow:hidden;font-size:40px">${t.kind === 'fish' ? '🐟' : '🧶'}</body>`)); }
  toy.setBounds({ x: Math.round(t.x - 30), y: Math.round(t.y - 50), width: 60, height: 60 }); toy.showInactive();
}
const alive = w => !quitting && w && !w.isDestroyed();
const send = (ch, v) => [cat, settings].forEach(w => alive(w) && w.webContents.send(ch, v));

function place() {
  if (!alive(cat) || !pos) return;
  const s = winSize();
  // Always pass width and height: moving across DPI scales can otherwise resize the window.
  const key = [Math.round(pos.x), Math.round(pos.y), s].join();
  if (key === last) return;
  last = key;
  cat.setBounds({ x: Math.round(pos.x - s / 2), y: Math.round(pos.y - s * 0.75), width: s, height: s });
}
function apply(patch) {
  cfg = store.clean({ ...cfg, ...patch });
  store.save(file, cfg);
  if ('startup' in patch && app.isPackaged)
    app.setLoginItemSettings({ openAtLogin: cfg.startup, path: process.env.PORTABLE_EXECUTABLE_FILE || process.execPath });
  hidden() ? cat.hide() : cat.showInactive();
  place(); send('config', cfg); menu();
}
function openSettings() {
  if (settings && !settings.isDestroyed()) { settings.show(); return settings.focus(); }
  settings = new BrowserWindow({ width: 440, height: 720, resizable: true, backgroundColor: '#0b0a24', autoHideMenuBar: true, title: 'Cat Cursor', icon: path.join(__dirname, 'icon.ico'), webPreferences: web });
  settings.loadFile(path.join(__dirname, 'settings.html'));
}
function menu() {
  const color = (label, c, pattern) => ({ label, type: 'radio', checked: cfg.color === c && cfg.pattern === pattern, click: () => apply({ color: c, pattern }) });
  const check = (label, key) => ({ label, type: 'checkbox', checked: cfg[key], click: i => apply({ [key]: i.checked }) });
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: `${t('Happiness', 'خوشحالی')}: ${Math.round(cfg.joy)}%`, enabled: false },
    { label: t('Guide', 'راهنما'), click: openWelcome }, { label: t('Report a problem', 'گزارش مشکل'), click: report },
    { label: cfg.paused ? t('Resume', 'ادامه') : t('Pause', 'توقف'), click: () => apply({ paused: !cfg.paused }) },
    { label: t('Cat color', 'رنگ گربه'), submenu: [color(t('Black', 'مشکی'), '#050505', 'solid'), color(t('Orange striped', 'نارنجی راه‌راه'), '#e8892b', 'stripes'), { label: t('Custom…', 'دلخواه…'), click: openSettings }] },
    { label: t('Size', 'اندازه'), submenu: [0.6, 0.8, 1, 1.3, 1.6].map(v => ({ label: `${v * 100}%`, type: 'radio', checked: cfg.size === v, click: () => apply({ size: v }) })) },
    { label: t('Throw yarn ball', 'پرتاب کاموا'), click: () => throwToy('yarn') }, { label: t('Throw fish', 'پرتاب ماهی'), click: () => throwToy('fish') },
    check(t('Focus mode', 'حالت تمرکز'), 'focus'), check(t('Hide in fullscreen', 'پنهان در تمام‌صفحه'), 'hideFull'),
    check(t('Sound', 'صدا'), 'sound'), check(t('Start with Windows', 'اجرا با ویندوز'), 'startup'),
    { label: t('Settings…', 'تنظیمات…'), click: openSettings },
    { type: 'separator' }, { label: t('Quit', 'خروج'), click: () => app.quit() },
  ]));
}
app.on('before-quit', () => { quitting = true; clearInterval(timer); });
// Software rendering drops the GPU process memory; a small 2D canvas does not need it.
app.disableHardwareAcceleration();
if (!app.requestSingleInstanceLock()) app.quit();
else app.whenReady().then(() => {
  app.on('second-instance', openSettings);
  file = path.join(app.getPath('userData'), 'settings.json');
  cfg = store.load(file);
  cat = new BrowserWindow({ width: winSize(), height: winSize(), transparent: true, frame: false, resizable: false, movable: false,
    focusable: false, skipTaskbar: true, hasShadow: false, show: false, webPreferences: web });
  cat.setIgnoreMouseEvents(true);
  cat.setAlwaysOnTop(true, 'screen-saver');
  cat.loadFile(path.join(__dirname, 'overlay.html'));
  tray = new Tray(path.join(__dirname, 'icon.ico'));
  tray.setToolTip('Cat Cursor'); tray.on('double-click', openSettings);
  cat.webContents.once('did-finish-load', () => {
    apply({});
    if (!cfg.seen) { openWelcome(); apply({ seen: true }); }
    startUpdates();
    if (smoke) setTimeout(() => {
      const mb = Math.round(app.getAppMetrics().reduce((n, p) => n + p.memory.workingSetSize, 0) / 1024);
      if (process.env.SMOKE_OUT) fs.writeFileSync(process.env.SMOKE_OUT, `RAM: ${mb} MB`);
      app.quit();
    }, 10000);
    let probe = null, n = 0, was = false;
    try { probe = probeFactory(); } catch (e) { log('Window detection unavailable: ' + e.message); }
    timer = setInterval(() => {
      if (!alive(cat)) return;
      if (probe && ++n % 15 === 0) { probe(); if (hidden() !== was) { was = hidden(); was ? (cat.hide(), moveToy(null)) : cat.showInactive(); } }
      if (hidden()) return;
      const cursor = screen.getCursorScreenPoint(), now = Date.now();
      // Ctrl over the cat makes its window catch the click, so nothing underneath gets dragged.
      const near = pos && Math.hypot(cursor.x - pos.x, cursor.y - (pos.y - 55 * cfg.size)) < 75 * cfg.size;
      cat.setIgnoreMouseEvents(!(held || (ctrl && near)));
      keys = keys.filter(t => now - t < 1500);
      cat.webContents.send('cursor', { ...cursor, env: { win, held, keys: keys.length, area: screen.getDisplayNearestPoint(cursor).workArea } });
    }, 16);
  });
  ipcMain.on('joy', (_, v) => { cfg = store.clean({ ...cfg, joy: v }); store.save(file, cfg); menu(); });
  ipcMain.on('action', (_, a) => a === 'report' ? report() : openWelcome());
  cat.webContents.on('render-process-gone', (_, d) => { log('Renderer gone: ' + d.reason); if (alive(cat)) cat.reload(); });
  ipcMain.on('toy', (_, t) => moveToy(t));
  ipcMain.on('move', (_, x, y) => { if (Number.isFinite(x + y)) { pos = { x, y }; place(); } });
  ipcMain.on('set', (_, patch) => apply(patch));
  ipcMain.on('ready', e => e.sender.send('config', cfg));
  const reassert = () => { cat.setAlwaysOnTop(true, 'screen-saver'); place(); };
  screen.on('display-metrics-changed', reassert); screen.on('display-removed', reassert); screen.on('display-added', reassert);
  powerMonitor.on('resume', reassert); powerMonitor.on('unlock-screen', reassert);
  try {
    const { uIOhook } = require('uiohook-napi');
    uIOhook.on('mousedown', e => {
      if (!alive(cat)) return;
      const p = screen.getCursorScreenPoint();
      if (e.ctrlKey && pos && Math.hypot(p.x - pos.x, p.y - (pos.y - 55 * cfg.size)) < 75 * cfg.size) held = true;
      else cat.webContents.send('click', p);
    });
    uIOhook.on('mouseup', () => { held = false; });
    // Only the rhythm and the Ctrl flag are used. Key codes are never read or stored.
    uIOhook.on('keydown', e => { ctrl = e.ctrlKey; if (cfg.typing && !e.ctrlKey) keys.push(Date.now()); });
    uIOhook.on('keyup', e => { ctrl = e.ctrlKey; });
    uIOhook.start(); app.on('will-quit', () => uIOhook.stop());
  } catch (e) { log('Click detection unavailable: ' + e.message); }
});
app.on('window-all-closed', () => {});
