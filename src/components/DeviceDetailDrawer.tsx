import {
  Ban,
  ChevronLeft,
  Gauge,
  Pause,
  Play,
  Radar,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { useMemo } from 'react';
import type {
  CategoryPolicy,
  ConnectionStatus,
  FirewallAction,
  FirewallRule,
  NetworkDevice,
  RFCalibration,
  SiteCategory,
  WebsiteVisit,
} from '../types/network';
import { evaluateDomain, formatRelativeArabic } from '../utils/firewallEngine';
import { estimateDistanceMeters, getSignalQuality } from '../utils/rfDistance';
import { DEVICE_TYPE_LABELS, DeviceIcon, SignalBars } from './DeviceIcon';

interface DeviceDetailDrawerProps {
  device: NetworkDevice | null;
  calibration: RFCalibration;
  rules: FirewallRule[];
  categories: CategoryPolicy[];
  visits: WebsiteVisit[];
  onClose: () => void;
  onStatusChange: (deviceId: string, status: ConnectionStatus) => void;
  onSpeedLimitChange: (deviceId: string, limitMbps: number) => void;
  onUpdateRssi: (deviceId: string, rssi: number) => void;
  onQuickRule: (payload: {
    domain: string;
    action: FirewallAction;
    scope: string;
    category: SiteCategory;
    reason?: string;
  }) => void;
  onRemoveDevice: (deviceId: string) => void;
  onJumpToRadar: (deviceId: string) => void;
}

export function DeviceDetailDrawer({
  device,
  calibration,
  rules,
  categories,
  visits,
  onClose,
  onStatusChange,
  onSpeedLimitChange,
  onUpdateRssi,
  onQuickRule,
  onRemoveDevice,
  onJumpToRadar,
}: DeviceDetailDrawerProps) {
  const deviceTopSites = useMemo(() => {
    if (!device) return [];
    return visits
      .map((v) => ({
        visit: v,
        count: v.deviceVisits[device.id] || 0,
        evaluation: evaluateDomain(v.domain, device.id, rules, categories, v.category),
      }))
      .filter((item) => item.count > 0)
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
  }, [device, visits, rules, categories]);

  if (!device) return null;

  const distance = estimateDistanceMeters(device.rssi, device.band, calibration);
  const quality = getSignalQuality(device.rssi);
  const isOnline = device.status === 'connected';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end lg:items-stretch lg:justify-end bg-slate-950/55 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full lg:max-w-lg max-h-[88vh] lg:max-h-full flex flex-col rounded-t-2xl lg:rounded-none bg-white dark:bg-slate-900 border-t lg:border-t-0 lg:border-r border-slate-200 dark:border-slate-800 overflow-hidden animate-panel-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile grab handle */}
        <div className="lg:hidden flex justify-center pt-3 pb-1 shrink-0">
          <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-teal-700 dark:text-teal-400 shrink-0">
              <DeviceIcon type={device.type} className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 dark:text-white truncate">
                {device.name}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {DEVICE_TYPE_LABELS[device.type]} · {device.owner} · {device.vendor}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
            aria-label="إغلاق التفاصيل"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* Connection status controls */}
          <section>
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2.5">
              التحكم باتصال الجهاز
            </h3>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => onStatusChange(device.id, 'connected')}
                className={`min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                  device.status === 'connected'
                    ? 'bg-teal-700 border-teal-700 text-white'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <Play className="w-3.5 h-3.5" />
                <span>السماح</span>
              </button>
              <button
                type="button"
                onClick={() => onStatusChange(device.id, 'paused')}
                className={`min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                  device.status === 'paused'
                    ? 'bg-amber-600 border-amber-600 text-white'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <Pause className="w-3.5 h-3.5" />
                <span>إيقاف مؤقت</span>
              </button>
              <button
                type="button"
                onClick={() => onStatusChange(device.id, 'blocked')}
                className={`min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                  device.status === 'blocked'
                    ? 'bg-rose-600 border-rose-600 text-white'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <Ban className="w-3.5 h-3.5" />
                <span>حظر كلي</span>
              </button>
            </div>
          </section>

          {/* Network identity */}
          <section className="grid grid-cols-2 gap-x-6 gap-y-3 py-4 border-y border-slate-200 dark:border-slate-800 text-sm">
            <div>
              <span className="block text-xs text-slate-500 dark:text-slate-400">عنوان IP</span>
              <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100" dir="ltr">
                {device.ip}
              </span>
            </div>
            <div>
              <span className="block text-xs text-slate-500 dark:text-slate-400">عنوان MAC</span>
              <span className="font-mono tabular-nums text-xs font-medium text-slate-900 dark:text-slate-100" dir="ltr">
                {device.mac}
              </span>
            </div>
            <div>
              <span className="block text-xs text-slate-500 dark:text-slate-400">نطاق التردد</span>
              <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100" dir="ltr">
                {device.band}
              </span>
            </div>
            <div>
              <span className="block text-xs text-slate-500 dark:text-slate-400">آخر نشاط</span>
              <span className="font-medium text-slate-900 dark:text-slate-100">
                {formatRelativeArabic(device.lastSeen)}
              </span>
            </div>
            <div>
              <span className="block text-xs text-slate-500 dark:text-slate-400">التنزيل / الرفع</span>
              <span className="font-mono tabular-nums text-xs font-medium text-slate-900 dark:text-slate-100" dir="ltr">
                {isOnline ? `${device.downloadMbps.toFixed(1)} / ${device.uploadMbps.toFixed(1)} Mbps` : '0.0 / 0.0 Mbps'}
              </span>
            </div>
            <div>
              <span className="block text-xs text-slate-500 dark:text-slate-400">إجمالي الاستهلاك</span>
              <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100" dir="ltr">
                {(device.totalDataMB / 1024).toFixed(2)} GB
              </span>
            </div>
          </section>

          {/* Distance to modem section */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                المسافة المقدرة من المودم
              </h3>
              <button
                type="button"
                onClick={() => {
                  onJumpToRadar(device.id);
                  onClose();
                }}
                className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
              >
                <Radar className="w-3.5 h-3.5" />
                <span>عرض على الرادار</span>
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="flex items-center justify-between gap-4 py-3 px-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
              <div>
                <div className="flex items-baseline gap-1.5">
                  <span className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
                    {distance.toFixed(1)}
                  </span>
                  <span className="text-sm text-slate-500 dark:text-slate-400">متر</span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {quality.estimatedWalls} · {quality.label}
                </p>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300" dir="ltr">
                  {device.rssi} dBm
                </span>
                <SignalBars bars={quality.bars} dimmed={!isOnline} />
              </div>
            </div>
            <label className="block">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-1.5">
                <span>تعديل قوة الإشارة يدوياً (معايرة RSSI)</span>
                <span className="font-mono tabular-nums" dir="ltr">
                  {device.rssi} dBm
                </span>
              </div>
              <input
                type="range"
                min={-92}
                max={-35}
                step={1}
                value={device.rssi}
                onChange={(e) => onUpdateRssi(device.id, Number(e.target.value))}
                className="w-full accent-teal-700 cursor-pointer"
              />
            </label>
          </section>

          {/* Bandwidth limit */}
          <section className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-500 dark:text-slate-400">
                <Gauge className="w-3.5 h-3.5" />
                <span>تحديد الحد الأقصى للسرعة</span>
              </span>
              <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                {device.speedLimitMbps === 0 ? 'مفتوح بدون حد' : `${device.speedLimitMbps} Mbps`}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={device.speedLimitMbps}
              onChange={(e) => onSpeedLimitChange(device.id, Number(e.target.value))}
              className="w-full accent-teal-700 cursor-pointer"
            />
            <div className="flex justify-between text-[11px] text-slate-400 font-mono tabular-nums">
              <span>مفتوح</span>
              <span>25</span>
              <span>50</span>
              <span>75</span>
              <span>100 Mbps</span>
            </div>
          </section>

          {/* Per-device top visited websites */}
          <section>
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-3">
              أكثر المواقع زيارة من هذا الجهاز
            </h3>
            {deviceTopSites.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-lg">
                لا يوجد نشاط تصفح مسجل لهذا الجهاز بعد.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-b border-slate-200 dark:border-slate-800">
                {deviceTopSites.map(({ visit, count, evaluation }) => {
                  const blocked = evaluation.action === 'block';
                  return (
                    <div
                      key={visit.id}
                      className="flex items-center justify-between gap-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {visit.title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          <span className="font-mono" dir="ltr">
                            {visit.domain}
                          </span>{' '}
                          · <span className="tabular-nums">{count} زيارة</span> ·{' '}
                          <span className={blocked ? 'text-rose-600 dark:text-rose-400' : 'text-teal-700 dark:text-teal-400'}>
                            {blocked ? 'محظور' : 'مسموح'}
                          </span>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onQuickRule({
                            domain: visit.domain,
                            action: blocked ? 'allow' : 'block',
                            scope: device.id,
                            category: visit.category,
                            reason: blocked
                              ? `استثناء من لوحة ${device.name}`
                              : `حظر سريع من لوحة ${device.name}`,
                          })
                        }
                        className={`min-h-[36px] px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                          blocked
                            ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 hover:bg-teal-100 dark:hover:bg-teal-900/60'
                            : 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/50'
                        }`}
                      >
                        {blocked ? <ShieldCheck className="w-3.5 h-3.5" /> : <Ban className="w-3.5 h-3.5" />}
                        <span>{blocked ? 'سماح' : 'منع'}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0 bg-slate-50/70 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => {
              onRemoveDevice(device.id);
              onClose();
            }}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline min-h-[40px] cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            <span>حذف الجهاز من القائمة</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 min-h-[40px] rounded-lg text-sm font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90 cursor-pointer"
          >
            إغلاق
          </button>
        </div>
      </div>
    </div>
  );
}
