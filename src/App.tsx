/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  BarChart3,
  MonitorDown,
  Moon,
  Radar,
  RefreshCw,
  RotateCcw,
  Router,
  Shield,
  Sun,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { AndroidBlueprintView } from './components/AndroidBlueprintView';
import { DeviceDetailDrawer } from './components/DeviceDetailDrawer';
import { DevicesView } from './components/DevicesView';
import { FirewallView } from './components/FirewallView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { RadarView } from './components/RadarView';
import { ReportsView } from './components/ReportsView';
import { useNetworkStore } from './hooks/useNetworkStore';
import type { AppTab, ConnectionStatus, FirewallAction, NetworkDevice, SiteCategory } from './types/network';
import { formatRelativeArabic } from './utils/firewallEngine';

const NAV_ITEMS: Array<{
  id: AppTab;
  label: string;
  shortLabel: string;
  icon: typeof Wifi;
}> = [
  { id: 'devices', label: 'الأجهزة المتصلة', shortLabel: 'الأجهزة', icon: Wifi },
  { id: 'firewall', label: 'الجدار الناري', shortLabel: 'الجدار', icon: Shield },
  { id: 'reports', label: 'تقرير المواقع', shortLabel: 'التقارير', icon: BarChart3 },
  { id: 'radar', label: 'رادار المسافات', shortLabel: 'الرادار', icon: Radar },
  { id: 'android', label: 'التنصيب (ويندوز)', shortLabel: 'التنصيب', icon: MonitorDown },
];

export default function App() {
  const {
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
  } = useNetworkStore();

  const [activeTab, setActiveTab] = useState<AppTab>('devices');
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>(null);
  const [radarFocusDeviceId, setRadarFocusDeviceId] = useState<string | null>(null);
  const [showDemoNotice, setShowDemoNotice] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('netguard_theme');
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
      return false;
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('netguard_theme', darkMode ? 'dark' : 'light');
    } catch {
      // Ignore
    }
  }, [darkMode]);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 2400);
  };

  const selectedDevice: NetworkDevice | null = selectedDeviceId
    ? state.devices.find((d) => d.id === selectedDeviceId) || null
    : null;

  const activeNav = NAV_ITEMS.find((n) => n.id === activeTab) || NAV_ITEMS[0];

  const handleStatusChange = (deviceId: string, status: ConnectionStatus) => {
    const target = state.devices.find((d) => d.id === deviceId);
    setDeviceStatus(deviceId, status);
    if (target) {
      const label =
        status === 'connected' ? 'تم السماح باتصال' : status === 'paused' ? 'تم إيقاف' : 'تم حظر';
      showToast(`${label} ${target.name}`);
    }
  };

  const handleQuickRule = (payload: {
    domain: string;
    action: FirewallAction;
    scope: 'all' | string;
    category: SiteCategory;
    reason?: string;
  }) => {
    addRule(payload);
    showToast(
      payload.action === 'block'
        ? `تم منع الموقع ${payload.domain}`
        : `تم السماح بالموقع ${payload.domain}`
    );
  };

  const handleScan = async () => {
    const result = await scanNetwork();
    if (result?.mode === 'windows') {
      showToast(`تم فحص الشبكة الفعلية عبر ويندوز — تم العثور على ${result.found} أجهزة`);
    } else {
      showToast('تم تحديث إشارات وأجهزة الشبكة');
    }
  };

  return (
    <div
      dir="rtl"
      className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 flex"
    >
      {/* Desktop Sidebar (RTL Right Side) */}
      <aside className="hidden lg:flex flex-col w-64 shrink-0 border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 sticky top-0 h-screen">
        <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setActiveTab('devices')}
            className="flex items-center gap-2.5 text-right cursor-pointer"
          >
            <span className="w-9 h-9 rounded-xl bg-teal-700 text-white flex items-center justify-center shrink-0">
              <Shield className="w-5 h-5" />
            </span>
            <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
              حارس الشبكة
            </span>
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="التنقل الرئيسي">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full min-h-[44px] px-3.5 rounded-lg flex items-center gap-3 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-4.5 h-4.5 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Router summary footer */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 p-3.5 space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-100">
              <Router className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
              <span className="truncate">{state.router.name}</span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono" dir="ltr">
              {state.router.gatewayIp} · {state.router.ssid5}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              آخر فحص: {formatRelativeArabic(state.lastScanAt)}
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              resetToDefault();
              showToast('تمت استعادة البيانات الافتراضية');
            }}
            className="w-full min-h-[38px] px-3 rounded-lg text-xs font-medium text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>استعادة البيانات الافتراضية</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar (compact 52-56px height to keep mobile sticky <= 15%) */}
        <header className="sticky top-0 z-30 h-14 px-4 sm:px-6 border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="lg:hidden w-8 h-8 rounded-lg bg-teal-700 text-white flex items-center justify-center shrink-0">
              <Shield className="w-4 h-4" />
            </span>
            <h1 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate">
              {activeNav.label}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:flex">
              <PWAInstallButton variant="header" />
            </div>

            <button
              type="button"
              onClick={() => setDarkMode((prev) => !prev)}
              aria-label={darkMode ? 'تفعيل الوضع الفاتح' : 'تفعيل الوضع الداكن'}
              className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={handleScan}
              disabled={isScanning}
              className="min-h-[38px] px-3.5 rounded-lg bg-teal-700 hover:bg-teal-800 disabled:opacity-70 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isScanning ? 'animate-spin' : ''}`} />
              <span>{isScanning ? 'جاري الفحص...' : 'فحص الشبكة'}</span>
            </button>
          </div>
        </header>

        {/* Scrollable Workspace */}
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-5 pb-24 lg:pb-8 space-y-5">
          {/* Quiet transparency strip */}
          {showDemoNotice && !isDesktopMode && (
            <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs text-slate-600 dark:text-slate-300 no-print">
              <p className="leading-relaxed">
                وضع المعاينة التفاعلي: يتم استخدام بيانات تجريبية في المتصفح. لتشغيل التطبيق كبرنامج ويندوز مستقل (Setup.exe) مع فحص فعلي للشبكة افتح تبويب{' '}
                <button
                  type="button"
                  onClick={() => setActiveTab('android')}
                  className="font-semibold text-teal-700 dark:text-teal-400 underline underline-offset-2 cursor-pointer"
                >
                  التنصيب (ويندوز)
                </button>
                .
              </p>
              <button
                type="button"
                onClick={() => setShowDemoNotice(false)}
                aria-label="إخفاء الملاحظة"
                className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {activeTab === 'devices' && (
            <DevicesView
              devices={state.devices}
              rules={state.rules}
              calibration={state.calibration}
              isScanning={isScanning}
              onSelectDevice={(d) => setSelectedDeviceId(d.id)}
              onStatusChange={handleStatusChange}
              onAddDevice={(payload) => {
                const created = addDevice(payload);
                showToast(`تمت إضافة ${created.name}`);
              }}
            />
          )}

          {activeTab === 'firewall' && (
            <FirewallView
              devices={state.devices}
              rules={state.rules}
              categories={state.categories}
              onAddRule={(payload) => {
                addRule(payload);
                showToast(`تم حفظ قاعدة الموقع ${payload.domain}`);
              }}
              onToggleRuleEnabled={toggleRuleEnabled}
              onToggleRuleAction={toggleRuleAction}
              onDeleteRule={(id) => {
                deleteRule(id);
                showToast('تم حذف القاعدة');
              }}
              onToggleCategoryBlock={(cat) => {
                toggleCategoryBlock(cat);
                showToast('تم تحديث سياسة حظر الفئة');
              }}
            />
          )}

          {activeTab === 'reports' && (
            <ReportsView
              devices={state.devices}
              rules={state.rules}
              categories={state.categories}
              visits={state.visits}
              onQuickRule={handleQuickRule}
              onSimulateTraffic={() => {
                simulateTrafficBurst();
                showToast('تم تسجيل زيارات جديدة وتطبيق قواعد الجدار الناري');
              }}
            />
          )}

          {activeTab === 'radar' && (
            <RadarView
              devices={state.devices}
              calibration={state.calibration}
              routerName={state.router.name}
              focusedDeviceId={radarFocusDeviceId}
              onSelectDevice={(d) => setSelectedDeviceId(d.id)}
              onUpdateCalibration={updateCalibration}
            />
          )}

          {activeTab === 'android' && <AndroidBlueprintView isDesktopMode={isDesktopMode} />}
        </main>
      </div>

      {/* Mobile Bottom Tab Bar (60px height, thumb zone) */}
      <nav
        aria-label="تنقل الهاتف"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md pb-safe"
      >
        <div className="grid grid-cols-5 h-15">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[10px] font-medium transition-colors cursor-pointer ${
                  active
                    ? 'text-teal-700 dark:text-teal-400 font-bold'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="truncate max-w-full px-1">{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Device Details Drawer / Bottom Sheet */}
      <DeviceDetailDrawer
        device={selectedDevice}
        calibration={state.calibration}
        rules={state.rules}
        categories={state.categories}
        visits={state.visits}
        onClose={() => setSelectedDeviceId(null)}
        onStatusChange={handleStatusChange}
        onSpeedLimitChange={setDeviceSpeedLimit}
        onUpdateRssi={(id, rssi) => updateDeviceDetails(id, { rssi })}
        onQuickRule={handleQuickRule}
        onRemoveDevice={(id) => {
          removeDevice(id);
          showToast('تم حذف الجهاز');
        }}
        onJumpToRadar={(id) => {
          setRadarFocusDeviceId(id);
          setActiveTab('radar');
        }}
      />

      {/* Offline Banner */}
      {!isOnline && (
        <div className="fixed bottom-20 lg:bottom-5 left-4 z-50 flex items-center gap-2 rounded-lg bg-amber-600 text-white px-3.5 py-2 text-xs font-medium shadow-lg">
          <WifiOff className="w-4 h-4" />
          <span>أنت غير متصل بالإنترنت — يتم استخدام البيانات المحلية</span>
        </div>
      )}

      {/* Subtle Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 lg:bottom-6 right-4 lg:right-72 z-50 px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium shadow-lg animate-panel-in"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
