const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('netguardDesktop', {
  isElectron: true,
  platform: process.platform,
  scanWindowsLan: () => ipcRenderer.invoke('netguard:scan-lan'),
  getAppInfo: () => ipcRenderer.invoke('netguard:get-app-info'),
});
