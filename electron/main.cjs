const { app, BrowserWindow, Tray, Menu, shell, clipboard, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const { fork, execSync } = require('child_process');
const http = require('http');
const net = require('net');
const os = require('os');

// -------------------------------------------------------------
// 1. Strict Single Instance Enforcement
// -------------------------------------------------------------
// If another instance of the application is already running, quit immediately
// to prevent duplicate processes and orphaned background tasks.
const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
  app.quit();
  process.exit(0);
}

let mainWindow = null;
let tray = null;
let serverProcess = null;
let isQuitting = false;
let hasShownTrayBalloon = false;
let activePort = Number(process.env.PORT) || 3000;

// Determine persistent data directory in AppData for SQLite
const dataDir = app.isPackaged
  ? path.join(app.getPath('userData'), 'data')
  : path.join(__dirname, '..', 'data');

process.env.DEGUAN_DATA_DIR = dataDir;

if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

// Helper to find LAN IP addresses
function getLocalIps() {
  const interfaces = os.networkInterfaces();
  const ips = [];
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if ('IPv4' === iface.family && !iface.internal) {
        ips.push(iface.address);
      }
    }
  }
  return ips;
}

// Cleanup stale server lingering on port 3000 from previous abnormal exit
function cleanupStaleServerOnPort(port) {
  return new Promise((resolve) => {
    const req = http.get(`http://127.0.0.1:${port}/api/health`, (res) => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          if (parsed.status === 'ok') {
            console.log(`[ProcessManager] Stale server detected on port ${port}. Terminating stale instance...`);
            if (process.platform === 'win32') {
              try {
                const netstat = execSync(`netstat -ano | findstr :${port}`, { encoding: 'utf8' });
                const lines = netstat.trim().split('\n');
                for (const line of lines) {
                  if (line.includes('LISTENING')) {
                    const parts = line.trim().split(/\s+/);
                    const pid = parts[parts.length - 1];
                    if (pid && pid !== '0' && pid !== String(process.pid)) {
                      execSync(`taskkill /F /PID ${pid}`, { stdio: 'ignore' });
                      console.log(`[ProcessManager] Successfully killed stale server PID ${pid}`);
                    }
                  }
                }
              } catch (e) {}
            }
          }
        } catch (e) {}
        setTimeout(resolve, 600);
      });
    });
    req.on('error', () => {
      // Port is clean and free
      resolve();
    });
    req.setTimeout(800, () => {
      req.destroy();
      resolve();
    });
  });
}

// Check whether a TCP port is available to bind on 0.0.0.0
function isPortAvailable(port) {
  return new Promise((resolve) => {
    const tester = net.createServer();
    tester.once('error', () => resolve(false));
    tester.once('listening', () => {
      tester.close(() => resolve(true));
    });
    tester.listen(port, '0.0.0.0');
  });
}

// Find the first available port starting from preferredPort (falls back to 3001, 3002, ...)
async function findAvailablePort(preferredPort, maxAttempts = 20) {
  for (let offset = 0; offset < maxAttempts; offset++) {
    const candidate = preferredPort + offset;
    if (await isPortAvailable(candidate)) {
      return candidate;
    }
  }
  throw new Error(`포트 ${preferredPort}~${preferredPort + maxAttempts - 1}가 모두 사용 중입니다.`);
}

// Start Node Express Backend Server
async function startServer() {
  const preferredPort = Number(process.env.PORT) || 3000;
  await cleanupStaleServerOnPort(preferredPort);
  activePort = await findAvailablePort(preferredPort);

  return new Promise((resolve, reject) => {
    const serverScript = path.join(__dirname, '..', 'server', 'index.js');
    const bundledNode = path.join(__dirname, '..', 'server', 'bin', 'node.exe');

    const forkOptions = {
      env: {
        ...process.env,
        PORT: String(activePort),
        DEGUAN_DATA_DIR: dataDir,
        PARENT_PID: String(process.pid),
      },
      stdio: ['pipe', 'pipe', 'pipe', 'ipc'],
    };

    // Prefer standalone bundled Node runtime if present (guarantees native module SQLite ABI match)
    if (fs.existsSync(bundledNode)) {
      forkOptions.execPath = bundledNode;
    } else if (app.isPackaged) {
      forkOptions.execPath = process.execPath;
      forkOptions.env.ELECTRON_RUN_AS_NODE = '1';
    }

    try {
      serverProcess = fork(serverScript, [], forkOptions);
    } catch (err) {
      console.error('Failed to fork server:', err);
      return reject(err);
    }

    serverProcess.stdout?.on('data', data => {
      console.log('[Server]', data.toString());
    });

    serverProcess.stderr?.on('data', data => {
      console.error('[Server Error]', data.toString());
    });

    serverProcess.on('error', err => {
      console.error('Server process error:', err);
      reject(err);
    });

    serverProcess.on('exit', (code, signal) => {
      console.log(`[Server] Exited with code ${code}, signal ${signal}`);
      serverProcess = null;
    });

    // Poll until server is responding on health endpoint
    let attempts = 0;
    const interval = setInterval(() => {
      attempts++;
      http.get(`http://localhost:${activePort}/api/health`, res => {
        if (res.statusCode === 200) {
          clearInterval(interval);
          resolve();
        }
      }).on('error', () => {
        if (attempts > 40) {
          clearInterval(interval);
          reject(new Error('서버가 시간 내에 응답하지 않습니다 (Timeout).'));
        }
      });
    }, 300);
  });
}

// Stop Node Server Process safely with Windows tree kill
function stopServerProcess() {
  if (serverProcess) {
    try {
      if (serverProcess.connected) {
        try {
          serverProcess.disconnect();
        } catch (e) {}
      }
      try {
        serverProcess.kill('SIGTERM');
      } catch (e) {}
      if (process.platform === 'win32' && serverProcess.pid) {
        try {
          execSync(`taskkill /F /T /PID ${serverProcess.pid}`, { stdio: 'ignore' });
        } catch (e) {}
      }
    } catch (e) {}
    serverProcess = null;
  }
}

// Helper to get app icon from local candidates
function getAppIconPath() {
  const isWin = process.platform === 'win32';
  const candidates = isWin
    ? [
        path.join(__dirname, 'icon.ico'),
        path.join(__dirname, '..', 'build', 'icon.ico'),
        path.join(__dirname, 'icon.png'),
        path.join(__dirname, '..', 'build', 'icon.png'),
        path.join(__dirname, '..', 'public', 'icon.png'),
      ]
    : [
        path.join(__dirname, 'icon.png'),
        path.join(__dirname, '..', 'build', 'icon.png'),
        path.join(__dirname, 'icon.ico'),
        path.join(__dirname, '..', 'public', 'icon.png'),
      ];

  for (const c of candidates) {
    if (fs.existsSync(c)) {
      return c;
    }
  }
  return process.execPath;
}

// Create Main Desktop Window
function createWindow(shouldShow = true) {
  if (mainWindow) {
    if (shouldShow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      if (!mainWindow.isVisible()) mainWindow.show();
      mainWindow.setAlwaysOnTop(true);
      mainWindow.show();
      mainWindow.focus();
      mainWindow.setAlwaysOnTop(false);
    }
    return;
  }

  const iconPath = getAppIconPath();

  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1080,
    minHeight: 700,
    title: '강의실 대관 관리 시스템',
    icon: iconPath,
    autoHideMenuBar: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
    backgroundColor: '#F5F5F7',
    show: false,
  });

  mainWindow.loadURL(`http://localhost:${activePort}`);

  mainWindow.once('ready-to-show', () => {
    if (shouldShow) {
      mainWindow.show();
    }
  });

  // Intercept window close (X button): minimize to tray instead of quitting
  mainWindow.on('close', event => {
    if (!isQuitting) {
      event.preventDefault();
      mainWindow.hide();

      if (!hasShownTrayBalloon && tray && process.platform === 'win32') {
        tray.displayBalloon({
          title: '강의실 대관 관리 시스템',
          content: '시스템이 백그라운드(트레이)에서 계속 가동 중입니다. 웹 접속이 정상 유지됩니다.',
        });
        hasShownTrayBalloon = true;
      }
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// Setup System Tray
function createTray() {
  if (tray) return;

  const iconPath = getAppIconPath();

  try {
    tray = new Tray(iconPath);
  } catch (err) {
    console.error('Failed to create tray with icon:', err);
    return;
  }

  const updateContextMenu = () => {
    const isAutoStart = app.getLoginItemSettings().openAtLogin;
    const currentIps = getLocalIps();
    const currentPrimaryUrl = currentIps.length > 0 ? `http://${currentIps[0]}:${activePort}` : `http://localhost:${activePort}`;

    const contextMenu = Menu.buildFromTemplate([
      {
        label: '🏛️ 관리자 콘솔 열기',
        click: () => {
          if (mainWindow) {
            if (mainWindow.isMinimized()) mainWindow.restore();
            if (!mainWindow.isVisible()) mainWindow.show();
            mainWindow.setAlwaysOnTop(true);
            mainWindow.show();
            mainWindow.focus();
            mainWindow.setAlwaysOnTop(false);
          } else {
            createWindow(true);
          }
        },
      },
      {
        label: '🌐 웹 브라우저에서 열기 (로컬)',
        click: () => shell.openExternal(`http://localhost:${activePort}`),
      },
      {
        label: `📋 네트워크 접속 주소 복사 (${currentPrimaryUrl})`,
        click: () => {
          const activeIps = getLocalIps();
          const activeUrl = activeIps.length > 0 ? `http://${activeIps[0]}:${activePort}` : `http://localhost:${activePort}`;
          clipboard.writeText(activeUrl);
          if (tray && process.platform === 'win32') {
            tray.displayBalloon({
              title: '주소 복사 완료',
              content: `네트워크 웹 접속 주소가 클립보드에 복사되었습니다: ${activeUrl}`,
            });
          }
        },
      },
      { type: 'separator' },
      {
        label: `🟢 서버 상태: 정상 가동 중 (포트 ${activePort})`,
        enabled: false,
      },
      {
        label: '🚀 윈도우 부팅 시 자동 시작 (백그라운드)',
        type: 'checkbox',
        checked: isAutoStart,
        click: menuItem => {
          app.setLoginItemSettings({
            openAtLogin: menuItem.checked,
            args: ['--hidden'],
          });
          updateContextMenu();
        },
      },
      { type: 'separator' },
      {
        label: '🚪 시스템 완전 종료',
        click: () => {
          isQuitting = true;
          stopServerProcess();
          app.quit();
        },
      },
    ]);

    tray.setContextMenu(contextMenu);
  };

  tray.setToolTip('강의실 대관 관리 시스템 (백그라운드 서버 가동 중)');
  updateContextMenu();

  tray.on('right-click', () => {
    updateContextMenu();
  });

  tray.on('double-click', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      if (!mainWindow.isVisible()) mainWindow.show();
      mainWindow.setAlwaysOnTop(true);
      mainWindow.show();
      mainWindow.focus();
      mainWindow.setAlwaysOnTop(false);
    } else {
      createWindow(true);
    }
  });
}

// -------------------------------------------------------------
// Application Lifecycle & Event Handling
// -------------------------------------------------------------
app.on('second-instance', () => {
  // Focus and bring existing window to top if user launches the app again
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    if (!mainWindow.isVisible()) mainWindow.show();
    mainWindow.setAlwaysOnTop(true);
    mainWindow.show();
    mainWindow.focus();
    mainWindow.setAlwaysOnTop(false);
  } else {
    createWindow(true);
  }
});

app.whenReady().then(async () => {
  try {
    // Automatically enable auto-start on Windows boot if not already set
    const loginSettings = app.getLoginItemSettings();
    if (!loginSettings.openAtLogin) {
      app.setLoginItemSettings({
        openAtLogin: true,
        args: ['--hidden'],
      });
    }

    // Start local server
    await startServer();

    // Create System Tray
    createTray();

    // Check if started with --hidden or on Windows boot
    const isHiddenLaunch = process.argv.includes('--hidden') || app.getLoginItemSettings().wasOpenedAsHidden;
    createWindow(!isHiddenLaunch);

  } catch (err) {
    dialog.showErrorBox(
      '시스템 구동 오류',
      '내부 서버 시작 중 오류가 발생했습니다: ' + (err.message || err)
    );
    app.quit();
  }
});

app.on('before-quit', () => {
  isQuitting = true;
  stopServerProcess();
});

app.on('will-quit', () => {
  isQuitting = true;
  stopServerProcess();
});

process.on('exit', () => {
  stopServerProcess();
});

process.on('SIGINT', () => {
  isQuitting = true;
  stopServerProcess();
  process.exit(0);
});

process.on('SIGTERM', () => {
  isQuitting = true;
  stopServerProcess();
  process.exit(0);
});

process.on('uncaughtException', (err) => {
  console.error('[Electron Uncaught Exception]', err);
  stopServerProcess();
});

app.on('window-all-closed', () => {
  // Do NOT quit on Windows - keep server running in tray!
  if (process.platform === 'darwin') {
    app.quit();
  }
});
