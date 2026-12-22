export interface WindowsLanHost {
  ip: string;
  mac: string;
  type: string;
}

export interface WindowsWifiInfo {
  ssid: string | null;
  bssid: string | null;
  signalPercent: number | null;
  rssiDbm: number | null;
  band: '2.4GHz' | '5GHz';
  rxMbps: number | null;
  txMbps: number | null;
}

export interface WindowsLanScanResult {
  supported: boolean;
  hosts: WindowsLanHost[];
  wifi: WindowsWifiInfo | null;
  scannedAt?: string;
}

export interface NetGuardDesktopBridge {
  isElectron: boolean;
  platform: string;
  scanWindowsLan: () => Promise<WindowsLanScanResult>;
  getAppInfo: () => Promise<{
    isElectron: boolean;
    platform: string;
    version: string;
    arch: string;
  }>;
}

declare global {
  interface Window {
    netguardDesktop?: NetGuardDesktopBridge;
  }
}

export {};
