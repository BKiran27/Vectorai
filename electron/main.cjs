const { app, BrowserWindow, dialog, ipcMain, shell } = require('electron');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const SERVER_PORT = Number(process.env.VECTORAI_PORT || 4321);
const STATE_FILE = path.join(app.getPath('userData'), 'window-state.json');

let mainWindow = null;
let serverProc = null;

function loadWindowState() {
  try {
    if (fs.existsSync(STATE_FILE)) {
      return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
    }
  } catch {
    // ignore
  }
  return { width: 1440, height: 900 };
}

function saveWindowState(win) {
  try {
    const bounds = win.getBounds();
    fs.writeFileSync(STATE_FILE, JSON.stringify({ ...bounds, maximized: win.isMaximized() }));
  } catch {
    // ignore
  }
}

function startEmbeddedServer() {
  const distServer = path.join(__dirname, '..', 'dist-server', 'index.js');
  if (!fs.existsSync(distServer)) return;

  serverProc = spawn(process.execPath, [distServer], {
    env: { ...process.env, VECTORAI_PORT: String(SERVER_PORT), VECTORAI_HOST: '127.0.0.1' },
    stdio: 'pipe',
    windowsHide: true,
  });
  serverProc.stdout?.on('data', (d) => process.stdout.write(`[server] ${d}`));
  serverProc.stderr?.on('data', (d) => process.stderr.write(`[server] ${d}`));
}

async function waitForServer(url, timeoutMs = 8000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${url}/api/health`);
      if (res.ok) return true;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  return false;
}

async function createWindow() {
  const state = loadWindowState();
  mainWindow = new BrowserWindow({
    width: state.width || 1440,
    height: state.height || 900,
    x: state.x,
    y: state.y,
    minWidth: 980,
    minHeight: 640,
    backgroundColor: '#09090b',
    title: 'Vectorai',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  if (state.maximized) mainWindow.maximize();

  mainWindow.on('close', () => saveWindowState(mainWindow));
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  const prodUrl = `http://127.0.0.1:${SERVER_PORT}`;

  if (devUrl) {
    await mainWindow.loadURL(devUrl);
  } else {
    startEmbeddedServer();
    await waitForServer(prodUrl);
    await mainWindow.loadURL(prodUrl);
  }
}

ipcMain.handle('dialog:openFolder', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory'],
    title: 'Open Project Folder',
  });
  if (result.canceled || result.filePaths.length === 0) return null;
  return result.filePaths[0];
});

ipcMain.handle('app:getInfo', () => ({
  name: 'Vectorai',
  version: app.getVersion(),
  platform: process.platform,
  serverPort: SERVER_PORT,
}));

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (serverProc) {
    try {
      serverProc.kill('SIGTERM');
    } catch {
      // ignore
    }
    serverProc = null;
  }
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
