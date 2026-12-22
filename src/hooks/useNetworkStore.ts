import { useCallback, useEffect, useState } from 'react';
import { INITIAL_NETWORK_STATE } from '../data/initialNetwork';
import type {
  ConnectionStatus,
  DeviceType,
  FirewallAction,
  NetworkDevice,
  NetworkState,
  RFCalibration,
  SiteCategory,
  WifiBand,
} from '../types/network';
import { evaluateDomain, normalizeDomain } from '../utils/firewallEngine';

const STORAGE_KEY = 'netguard_wifi_state_v1';

function loadInitialState(): NetworkState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as NetworkState;
      if (parsed && Array.isArray(parsed.devices) && Array.isArray(parsed.rules)) {
        return parsed;
      }
    }
  } catch {
    // Fallback to initial seed
  }
  return INITIAL_NETWORK_STATE;
}

export function useNetworkStore() {
  const [state, setState] = useState<NetworkState>(loadInitialState);
  const [isScanning, setIsScanning] = useState(false);
  const isDesktopMode =
    typeof window !== 'undefined' && Boolean(window.netguardDesktop?.isElectron);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  const scanNetwork = useCallback(async () => {
    setIsScanning(true);

    if (typeof window !== 'undefined' && window.netguardDesktop?.isElectron) {
      try {
        const result = await window.netguardDesktop.scanWindowsLan();
        const nowIso = result.scannedAt || new Date().toISOString();
        if (result.supported && (result.hosts.length > 0 || result.wifi)) {
          setState((prev) => {
            const nextDevices = [...prev.devices];
            const wifiRssi = result.wifi?.rssiDbm ?? -58;
            const wifiBand = result.wifi?.band ?? '5GHz';

            result.hosts.forEach((host, idx) => {
              const existing = nextDevices.find(
                (d) => d.mac.toUpperCase() === host.mac.toUpperCase() || d.ip === host.ip
              );
              if (existing) {
                existing.ip = host.ip;
                existing.status = 'connected';
                existing.lastSeen = nowIso;
                if (result.wifi?.bssid && host.mac === result.wifi.bssid) {
                  existing.rssi = wifiRssi;
                  existing.band = wifiBand;
                }
              } else {
                nextDevices.push({
                  id: `win-${host.mac.replace(/:/g, '')}`,
                  name: host.ip.endsWith('.1') ? 'بوابة الراوتر / المودم' : `جهاز مكتشف (${host.ip})`,
                  owner: 'شبكة محلية',
                  type: host.ip.endsWith('.1') ? 'iot' : 'desktop',
                  ip: host.ip,
                  mac: host.mac,
                  vendor: host.type === 'static' ? 'عنوان ثابت' : 'جهاز DHCP',
                  band: wifiBand,
                  rssi: host.ip.endsWith('.1') ? wifiRssi : Math.max(-85, Math.min(-42, wifiRssi - (idx % 5) * 4)),
                  angleDeg: (idx * 53 + 25) % 360,
                  status: 'connected',
                  speedLimitMbps: 0,
                  downloadMbps: 0,
                  uploadMbps: 0,
                  totalDataMB: 0,
                  connectedSince: new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
                  lastSeen: nowIso,
                });
              }
            });

            return {
              ...prev,
              router: {
                ...prev.router,
                ssid5: result.wifi?.ssid || prev.router.ssid5,
                wanSpeedMbps: result.wifi?.rxMbps || prev.router.wanSpeedMbps,
              },
              devices: nextDevices,
              lastScanAt: nowIso,
            };
          });
          setIsScanning(false);
          return { mode: 'windows' as const, found: result.hosts.length };
        }
      } catch {
        // Fall through to simulated scan if Windows command failed
      }
    }

    await new Promise<void>((resolve) => window.setTimeout(resolve, 900));
    setState((prev) => {
      const nowIso = new Date().toISOString();
      const refreshedDevices = prev.devices.map((dev) => {
        const jitter = Math.floor(Math.random() * 5) - 2; // -2 to +2 dBm fluctuation
        const nextRssi = Math.max(-92, Math.min(-35, dev.rssi + jitter));
        const isOnline = dev.status === 'connected';
        const nextDown = isOnline
          ? Number(Math.max(0.02, dev.downloadMbps + (Math.random() * 4 - 2)).toFixed(2))
          : 0;
        const nextUp = isOnline
          ? Number(Math.max(0.01, dev.uploadMbps + (Math.random() * 1.4 - 0.7)).toFixed(2))
          : 0;
        return {
          ...dev,
          rssi: nextRssi,
          downloadMbps: dev.speedLimitMbps > 0 ? Math.min(dev.speedLimitMbps, nextDown) : nextDown,
          uploadMbps: nextUp,
          lastSeen: isOnline ? nowIso : dev.lastSeen,
        };
      });
      return {
        ...prev,
        devices: refreshedDevices,
        lastScanAt: nowIso,
      };
    });
    setIsScanning(false);
    return { mode: 'preview' as const, found: 0 };
  }, []);

  const setDeviceStatus = useCallback((deviceId: string, status: ConnectionStatus) => {
    setState((prev) => ({
      ...prev,
      devices: prev.devices.map((d) =>
        d.id === deviceId
          ? {
              ...d,
              status,
              downloadMbps: status === 'connected' ? Math.max(1.2, d.downloadMbps || 8.4) : 0,
              uploadMbps: status === 'connected' ? Math.max(0.3, d.uploadMbps || 1.2) : 0,
              lastSeen: new Date().toISOString(),
            }
          : d
      ),
    }));
  }, []);

  const setDeviceSpeedLimit = useCallback((deviceId: string, limitMbps: number) => {
    setState((prev) => ({
      ...prev,
      devices: prev.devices.map((d) =>
        d.id === deviceId
          ? {
              ...d,
              speedLimitMbps: limitMbps,
              downloadMbps: limitMbps > 0 ? Math.min(d.downloadMbps, limitMbps) : d.downloadMbps,
            }
          : d
      ),
    }));
  }, []);

  const updateDeviceDetails = useCallback(
    (
      deviceId: string,
      patch: Partial<Pick<NetworkDevice, 'name' | 'owner' | 'rssi' | 'band' | 'angleDeg'>>
    ) => {
      setState((prev) => ({
        ...prev,
        devices: prev.devices.map((d) => (d.id === deviceId ? { ...d, ...patch } : d)),
      }));
    },
    []
  );

  const addDevice = useCallback(
    (payload: {
      name: string;
      owner: string;
      type: DeviceType;
      band: WifiBand;
      rssi: number;
    }) => {
      const id = `dev-${Date.now()}`;
      const randomLastOctet = Math.floor(160 + Math.random() * 80);
      const macPart = () => Math.floor(Math.random() * 255).toString(16).padStart(2, '0').toUpperCase();
      const newDevice: NetworkDevice = {
        id,
        name: payload.name.trim(),
        owner: payload.owner.trim() || 'مستخدم',
        type: payload.type,
        ip: `192.168.1.${randomLastOctet}`,
        mac: `${macPart()}:${macPart()}:${macPart()}:${macPart()}:${macPart()}:${macPart()}`,
        vendor: 'جهاز مضاف يدوياً',
        band: payload.band,
        rssi: payload.rssi,
        angleDeg: Math.floor(Math.random() * 360),
        status: 'connected',
        speedLimitMbps: 0,
        downloadMbps: 3.4,
        uploadMbps: 0.9,
        totalDataMB: 45,
        connectedSince: new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
        lastSeen: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        devices: [newDevice, ...prev.devices],
      }));
      return newDevice;
    },
    []
  );

  const removeDevice = useCallback((deviceId: string) => {
    setState((prev) => ({
      ...prev,
      devices: prev.devices.filter((d) => d.id !== deviceId),
      rules: prev.rules.filter((r) => r.scope !== deviceId),
    }));
  }, []);

  const addRule = useCallback(
    (payload: {
      domain: string;
      action: FirewallAction;
      scope: 'all' | string;
      category: SiteCategory;
      reason?: string;
    }) => {
      const normalized = normalizeDomain(payload.domain);
      if (!normalized) return;
      setState((prev) => {
        const existingIdx = prev.rules.findIndex(
          (r) => r.domain === normalized && r.scope === payload.scope
        );
        if (existingIdx >= 0) {
          const updated = [...prev.rules];
          updated[existingIdx] = {
            ...updated[existingIdx],
            action: payload.action,
            category: payload.category,
            enabled: true,
            reason: payload.reason?.trim() || updated[existingIdx].reason,
          };
          return { ...prev, rules: updated };
        }
        return {
          ...prev,
          rules: [
            {
              id: `rule-${Date.now()}`,
              domain: normalized,
              action: payload.action,
              scope: payload.scope,
              category: payload.category,
              enabled: true,
              reason: payload.reason?.trim() || undefined,
              createdAt: new Date().toISOString(),
            },
            ...prev.rules,
          ],
        };
      });
    },
    []
  );

  const toggleRuleEnabled = useCallback((ruleId: string) => {
    setState((prev) => ({
      ...prev,
      rules: prev.rules.map((r) => (r.id === ruleId ? { ...r, enabled: !r.enabled } : r)),
    }));
  }, []);

  const toggleRuleAction = useCallback((ruleId: string) => {
    setState((prev) => ({
      ...prev,
      rules: prev.rules.map((r) =>
        r.id === ruleId ? { ...r, action: r.action === 'block' ? 'allow' : 'block' } : r
      ),
    }));
  }, []);

  const deleteRule = useCallback((ruleId: string) => {
    setState((prev) => ({
      ...prev,
      rules: prev.rules.filter((r) => r.id !== ruleId),
    }));
  }, []);

  const toggleCategoryBlock = useCallback((category: SiteCategory) => {
    setState((prev) => ({
      ...prev,
      categories: prev.categories.map((c) =>
        c.category === category ? { ...c, blocked: !c.blocked } : c
      ),
    }));
  }, []);

  const updateCalibration = useCallback((patch: Partial<RFCalibration>) => {
    setState((prev) => ({
      ...prev,
      calibration: { ...prev.calibration, ...patch },
    }));
  }, []);

  const simulateTrafficBurst = useCallback(() => {
    setState((prev) => {
      const onlineDevices = prev.devices.filter((d) => d.status === 'connected');
      if (onlineDevices.length === 0) return prev;
      const nowIso = new Date().toISOString();
      const updatedVisits = prev.visits.map((v) => {
        if (Math.random() > 0.45) return v;
        const dev = onlineDevices[Math.floor(Math.random() * onlineDevices.length)];
        const inc = Math.floor(1 + Math.random() * 8);
        const evalResult = evaluateDomain(v.domain, dev.id, prev.rules, prev.categories, v.category);
        const isBlocked = evalResult.action === 'block';
        return {
          ...v,
          visits: v.visits + inc,
          blockedAttempts: isBlocked ? v.blockedAttempts + inc : v.blockedAttempts,
          dataMB: isBlocked ? v.dataMB : Number((v.dataMB + inc * 2.4).toFixed(1)),
          durationMinutes: isBlocked ? v.durationMinutes : v.durationMinutes + inc,
          lastVisited: nowIso,
          deviceVisits: {
            ...v.deviceVisits,
            [dev.id]: (v.deviceVisits[dev.id] || 0) + inc,
          },
        };
      });
      return { ...prev, visits: updatedVisits };
    });
  }, []);

  const resetToDefault = useCallback(() => {
    setState(INITIAL_NETWORK_STATE);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  }, []);

  return {
    state,
    isScanning,
    isDesktopMode,
    scanNetwork,
    setDeviceStatus,
    setDeviceSpeedLimit,
    updateDeviceDetails,
    addDevice,
    removeDevice,
    addRule,
    toggleRuleEnabled,
    toggleRuleAction,
    deleteRule,
    toggleCategoryBlock,
    updateCalibration,
    simulateTrafficBurst,
    resetToDefault,
  };
}
