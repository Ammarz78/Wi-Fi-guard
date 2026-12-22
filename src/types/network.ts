export type DeviceType =
  | 'phone'
  | 'laptop'
  | 'tv'
  | 'tablet'
  | 'console'
  | 'iot'
  | 'desktop';

export type WifiBand = '2.4GHz' | '5GHz';

export type ConnectionStatus = 'connected' | 'paused' | 'blocked';

export type SiteCategory =
  | 'social'
  | 'video'
  | 'search'
  | 'news'
  | 'gaming'
  | 'shopping'
  | 'work'
  | 'ads'
  | 'adult';

export interface NetworkDevice {
  id: string;
  name: string;
  owner: string;
  type: DeviceType;
  ip: string;
  mac: string;
  vendor: string;
  band: WifiBand;
  rssi: number; // dBm, e.g. -38 to -88
  angleDeg: number; // 0-359 radar azimuth
  status: ConnectionStatus;
  speedLimitMbps: number; // 0 = unlimited
  downloadMbps: number;
  uploadMbps: number;
  totalDataMB: number;
  connectedSince: string; // HH:mm
  lastSeen: string; // relative Arabic label or ISO
}

export type FirewallAction = 'block' | 'allow';

export interface FirewallRule {
  id: string;
  domain: string; // normalized e.g. tiktok.com
  action: FirewallAction;
  scope: 'all' | string; // 'all' or device.id
  category: SiteCategory;
  enabled: boolean;
  reason?: string;
  createdAt: string;
}

export interface CategoryPolicy {
  category: SiteCategory;
  label: string;
  blocked: boolean;
  sampleDomains: string[];
}

export interface WebsiteVisit {
  id: string;
  domain: string;
  title: string;
  category: SiteCategory;
  visits: number;
  blockedAttempts: number;
  dataMB: number;
  durationMinutes: number;
  lastVisited: string; // ISO string
  deviceVisits: Record<string, number>; // deviceId -> count
}

export interface RFCalibration {
  txPower1m24: number; // reference RSSI at 1m on 2.4GHz (typically -40 to -45 dBm)
  txPower1m5: number; // reference RSSI at 1m on 5GHz (typically -45 to -52 dBm)
  pathLossExponent: number; // 2.0 open space, 2.5-3.0 indoor home, 3.5-4.0 thick concrete
  environmentLabel: string;
}

export interface RouterProfile {
  name: string;
  ssid24: string;
  ssid5: string;
  gatewayIp: string;
  isp: string;
  uptime: string;
  wanSpeedMbps: number;
}

export interface FirewallEvaluation {
  action: FirewallAction;
  matchedBy: 'rule' | 'category' | 'default';
  rule?: FirewallRule;
  category?: SiteCategory;
  reason: string;
}

export type AppTab = 'devices' | 'firewall' | 'reports' | 'radar' | 'android';

export interface NetworkState {
  router: RouterProfile;
  devices: NetworkDevice[];
  rules: FirewallRule[];
  categories: CategoryPolicy[];
  visits: WebsiteVisit[];
  calibration: RFCalibration;
  lastScanAt: string;
}
