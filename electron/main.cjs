const { app, BrowserWindow, ipcMain, Menu, shell, Tray } = require('electron');
const { execFile } = require('child_process');
const path = require('path');
const fs = require('fs');

const isDev = process.env.NODE_ENV === 'development';
const gotSingleInstanceLock = app.requestSingleInstanceLock();

let mainWindow = null;
let tray = null;

function createWindow() {
  const iconPath = path.join(__dirname, '..', 'build', 'icon.ico');
  const fallbackIcon = path.join(__dirname, '..', 'public', 'pwa-512x512.png');

  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 960,
    minHeight: 640,
    title: 'حارس الشبكة — إدارة الوايفاي والجدار الناري',
    icon: fs.existsSync(iconPath) ? iconPath : fallbackIcon,
    backgroundColor: '#f8fafc',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  if (isDev) {
    mainWindow.loadURL('http://localhost:3000');
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    try {
      const parsed = new URL(url);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        shell.openExternal(url);
      }
    } catch {
      // Ignore invalid URLs
    }
    return { action: 'deny' };
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function createTray() {
  try {
    const iconPath = path.join(__dirname, '..', 'build', 'icon.ico');
    const fallbackIcon = path.join(__dirname, '..', 'public', 'pwa-192x192.png');
    tray = new Tray(fs.existsSync(iconPath) ? iconPath : fallbackIcon);
    const contextMenu = Menu.buildFromTemplate([
      {
        label: 'فتح حارس الشبكة',
        click: () => {
          if (mainWindow) {
            mainWindow.show();
            mainWindow.focus();
          } else {
            createWindow();
          }
        },
      },
      { type: 'separator' },
      {
        label: 'خروج',
        click: () => app.quit(),
      },
    ]);
    tray.setToolTip('حارس الشبكة — إدارة الوايفاي');
    tray.setContextMenu(contextMenu);
    tray.on('double-click', () => {
      if (mainWindow) {
        mainWindow.show();
        mainWindow.focus();
      }
    });
  } catch {
    // Tray optional if icon unavailable
  }
}

function runSystemCommand(bin, args) {
  return new Promise((resolve) => {
    execFile(bin, args, { windowsHide: true, timeout: 4500, encoding: 'utf8' }, (err, stdout) => {
      if (err) {
        resolve('');
        return;
      }
      resolve(stdout || '');
    });
  });
}

function parseArpTable(output) {
  const results = [];
  const lineRegex = /(\d{1,3}(?:\.\d{1,3}){3})\s+([0-9a-fA-F]{2}[:-][0-9a-fA-F]{2}[:-][0-9a-fA-F]{2}[:-][0-9a-fA-F]{2}[:-][0-9a-fA-F]{2}[:-][0-9a-fA-F]{2})\s+(\w+)/g;
  let match;
  while ((match = lineRegex.exec(output)) !== null) {
    const ip = match[1];
    const mac = match[2].replace(/-/g, ':').toUpperCase();
    const type = match[3].toLowerCase();
    // Skip broadcast / multicast entries
    if (ip.endsWith('.255') || ip.startsWith('224.') || ip.startsWith('239.') || mac === 'FF:FF:FF:FF:FF:FF') {
      continue;
    }
    results.push({ ip, mac, type });
  }
  return results;
}

function parseWindowsWifi(output) {
  const ssidMatch = output.match(/^\s*SSID\s*:\s*(.+)$/m);
  const bssidMatch = output.match(/^\s*BSSID\s*:\s*(.+)$/m);
  const signalMatch = output.match(/^\s*Signal\s*:\s*(\d+)%/m);
  const bandMatch = output.match(/^\s*Band\s*:\s*(.+)$/m);
  const rxMatch = output.match(/^\s*Receive rate \(Mbps\)\s*:\s*([\d.]+)/m);
  const txMatch = output.match(/^\s*Transmit rate \(Mbps\)\s*:\s*([\d.]+)/m);

  const signalPct = signalMatch ? Number(signalMatch[1]) : null;
  // Approximate Windows signal % (0-100) to dBm (-100 to -50)
  const rssiDbm = signalPct !== null ? Math.round(signalPct / 2 - 100) : null;
  const bandRaw = bandMatch ? bandMatch[1].trim() : '';
  const band = bandRaw.includes('5') ? '5GHz' : '2.4GHz';

  return {
    ssid: ssidMatch ? ssidMatch[1].trim() : null,
    bssid: bssidMatch ? bssidMatch[1].trim().toUpperCase() : null,
    signalPercent: signalPct,
    rssiDbm,
    band,
    rxMbps: rxMatch ? Number(rxMatch[1]) : null,
    txMbps: txMatch ? Number(txMatch[1]) : null,
  };
}

ipcMain.handle('netguard:scan-lan', async () => {
  if (process.platform !== 'win32') {
    return { supported: false, hosts: [], wifi: null };
  }
  const [arpRaw, wifiRaw] = await Promise.all([
    runSystemCommand('arp', ['-a']),
    runSystemCommand('netsh', ['wlan', 'show', 'interfaces']),
  ]);
  return {
    supported: true,
    hosts: parseArpTable(arpRaw),
    wifi: parseWindowsWifi(wifiRaw),
    scannedAt: new Date().toISOString(),
  };
});

ipcMain.handle('netguard:get-app-info', () => ({
  isElectron: true,
  platform: process.platform,
  version: app.getVersion(),
  arch: process.arch,
}));

if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    createWindow();
    createTray();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}
