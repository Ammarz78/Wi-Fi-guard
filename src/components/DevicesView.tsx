import {
  Ban,
  ChevronLeft,
  Pause,
  Play,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type {
  ConnectionStatus,
  DeviceType,
  FirewallRule,
  NetworkDevice,
  RFCalibration,
  WifiBand,
} from '../types/network';
import { estimateDistanceMeters, getSignalQuality } from '../utils/rfDistance';
import { DEVICE_TYPE_LABELS, DeviceIcon, SignalBars } from './DeviceIcon';

interface DevicesViewProps {
  devices: NetworkDevice[];
  rules: FirewallRule[];
  calibration: RFCalibration;
  isScanning: boolean;
  onSelectDevice: (device: NetworkDevice) => void;
  onStatusChange: (deviceId: string, status: ConnectionStatus) => void;
  onAddDevice: (payload: {
    name: string;
    owner: string;
    type: DeviceType;
    band: WifiBand;
    rssi: number;
  }) => void;
}

type StatusFilter = 'all' | 'connected' | 'paused' | 'blocked';

export function DevicesView({
  devices,
  rules,
  calibration,
  isScanning,
  onSelectDevice,
  onStatusChange,
  onAddDevice,
}: DevicesViewProps) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [bandFilter, setBandFilter] = useState<'all' | WifiBand>('all');
  const [showAddModal, setShowAddModal] = useState(false);

  const [newName, setNewName] = useState('');
  const [newOwner, setNewOwner] = useState('');
  const [newType, setNewType] = useState<DeviceType>('phone');
  const [newBand, setNewBand] = useState<WifiBand>('5GHz');
  const [newRssi, setNewRssi] = useState(-58);

  const stats = useMemo(() => {
    const connected = devices.filter((d) => d.status === 'connected').length;
    const restricted = devices.filter((d) => d.status !== 'connected').length;
    const activeRules = rules.filter((r) => r.enabled).length;
    const avgDist =
      devices.length > 0
        ? devices.reduce(
            (sum, d) => sum + estimateDistanceMeters(d.rssi, d.band, calibration),
            0
          ) / devices.length
        : 0;
    const totalDown = devices.reduce((sum, d) => sum + (d.status === 'connected' ? d.downloadMbps : 0), 0);
    return { connected, restricted, activeRules, avgDist, totalDown };
  }, [devices, rules, calibration]);

  const filteredDevices = useMemo(() => {
    const q = query.trim().toLowerCase();
    return devices
      .filter((d) => (statusFilter === 'all' ? true : d.status === statusFilter))
      .filter((d) => (bandFilter === 'all' ? true : d.band === bandFilter))
      .filter((d) => {
        if (!q) return true;
        return (
          d.name.toLowerCase().includes(q) ||
          d.owner.toLowerCase().includes(q) ||
          d.ip.includes(q) ||
          d.mac.toLowerCase().includes(q) ||
          d.vendor.toLowerCase().includes(q)
        );
      });
  }, [devices, query, statusFilter, bandFilter]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    onAddDevice({
      name: newName,
      owner: newOwner,
      type: newType,
      band: newBand,
      rssi: newRssi,
    });
    setNewName('');
    setNewOwner('');
    setNewRssi(-58);
    setShowAddModal(false);
  };

  const statusText = (s: ConnectionStatus) => {
    if (s === 'connected') return { label: 'متصل', cls: 'text-teal-700 dark:text-teal-400' };
    if (s === 'paused') return { label: 'متوقف مؤقتاً', cls: 'text-amber-700 dark:text-amber-400' };
    return { label: 'محظور', cls: 'text-rose-700 dark:text-rose-400' };
  };

  return (
    <div className="space-y-6 animate-panel-in">
      {/* KPI Strip: Flat hairline summary row */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">الأجهزة المتصلة</p>
          <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
            {stats.connected}
            <span className="text-xs font-sans font-normal text-slate-500 dark:text-slate-400 mr-1.5">
              من {devices.length}
            </span>
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">موقوف أو محظور</p>
          <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
            {stats.restricted}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">قواعد الجدار الناري</p>
          <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
            {stats.activeRules}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">متوسط المسافة من المودم</p>
          <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
            {stats.avgDist.toFixed(1)}
            <span className="text-xs font-sans font-normal text-slate-500 dark:text-slate-400 mr-1.5">
              متر
            </span>
          </p>
        </div>
      </section>

      {/* Toolbar */}
      <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث بالاسم أو IP أو MAC أو الشركة..."
            className="w-full min-h-[42px] pr-10 pl-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center p-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-800">
            {(
              [
                ['all', 'الكل'],
                ['connected', 'متصل'],
                ['paused', 'موقوف'],
                ['blocked', 'محظور'],
              ] as Array<[StatusFilter, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={`px-3 py-1.5 min-h-[32px] rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  statusFilter === key
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <select
            value={bandFilter}
            onChange={(e) => setBandFilter(e.target.value as 'all' | WifiBand)}
            aria-label="تصفية حسب التردد"
            className="min-h-[40px] px-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-600/30 cursor-pointer"
          >
            <option value="all">كل الترددات</option>
            <option value="5GHz">5GHz فقط</option>
            <option value="2.4GHz">2.4GHz فقط</option>
          </select>

          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="min-h-[40px] px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة جهاز</span>
          </button>
        </div>
      </section>

      {/* Devices list container */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
          <span>
            عرض <strong className="font-mono tabular-nums text-slate-800 dark:text-slate-200">{filteredDevices.length}</strong> أجهزة
          </span>
          <span className="font-mono tabular-nums" dir="ltr">
            {isScanning ? 'Scanning...' : `Total ↓ ${stats.totalDown.toFixed(1)} Mbps`}
          </span>
        </div>

        {filteredDevices.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              لا توجد أجهزة مطابقة للبحث الحالي
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setStatusFilter('all');
                setBandFilter('all');
              }}
              className="mt-3 text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
            >
              إعادة ضبط التصفية
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredDevices.map((device) => {
              const dist = estimateDistanceMeters(device.rssi, device.band, calibration);
              const quality = getSignalQuality(device.rssi);
              const st = statusText(device.status);
              const isOnline = device.status === 'connected';

              return (
                <div
                  key={device.id}
                  onClick={() => onSelectDevice(device)}
                  className="group flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 sm:px-5 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
                >
                  {/* Device identity */}
                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        isOnline
                          ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      <DeviceIcon type={device.type} className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {device.name}
                        </h3>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        <span className={`font-medium ${st.cls}`}>{st.label}</span>
                        {' · '}
                        <span className="font-mono tabular-nums" dir="ltr">
                          {device.ip}
                        </span>
                        {' · '}
                        <span className="font-mono tabular-nums" dir="ltr">
                          {device.band}
                        </span>
                        {device.speedLimitMbps > 0 && (
                          <>
                            {' · '}
                            <span className="font-mono tabular-nums">حد {device.speedLimitMbps}M</span>
                          </>
                        )}
                      </p>
                    </div>
                  </div>

                  {/* Metrics + Quick Controls */}
                  <div className="flex items-center justify-between sm:justify-end gap-4 sm:gap-5 pr-13 sm:pr-0">
                    {/* Distance & Signal */}
                    <div className="flex items-center gap-3">
                      <div className="text-left sm:text-right">
                        <div className="font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-white">
                          {dist.toFixed(1)} م
                        </div>
                        <div className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400" dir="ltr">
                          {device.rssi} dBm
                        </div>
                      </div>
                      <SignalBars bars={quality.bars} dimmed={!isOnline} />
                    </div>

                    {/* Speed */}
                    <div className="hidden md:block text-left w-24">
                      <div className="font-mono tabular-nums text-xs font-medium text-slate-800 dark:text-slate-200" dir="ltr">
                        ↓ {isOnline ? device.downloadMbps.toFixed(1) : '0.0'} Mbps
                      </div>
                      <div className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400" dir="ltr">
                        ↑ {isOnline ? device.uploadMbps.toFixed(1) : '0.0'} Mbps
                      </div>
                    </div>

                    {/* Action buttons */}
                    <div
                      className="flex items-center gap-1.5 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {isOnline ? (
                        <button
                          type="button"
                          onClick={() => onStatusChange(device.id, 'paused')}
                          title="إيقاف مؤقت للاتصال"
                          aria-label={`إيقاف ${device.name}`}
                          className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-amber-50 hover:text-amber-700 hover:border-amber-200 dark:hover:bg-amber-950/50 dark:hover:text-amber-300 transition-colors cursor-pointer"
                        >
                          <Pause className="w-4 h-4" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onStatusChange(device.id, 'connected')}
                          title="إعادة تشغيل الاتصال"
                          aria-label={`تشغيل ${device.name}`}
                          className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg border border-teal-200 dark:border-teal-800 bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 hover:bg-teal-100 transition-colors cursor-pointer"
                        >
                          <Play className="w-4 h-4" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          onStatusChange(
                            device.id,
                            device.status === 'blocked' ? 'connected' : 'blocked'
                          )
                        }
                        title={device.status === 'blocked' ? 'إلغاء حظر الجهاز' : 'حظر الجهاز'}
                        aria-label={device.status === 'blocked' ? `إلغاء حظر ${device.name}` : `حظر ${device.name}`}
                        className={`min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                          device.status === 'blocked'
                            ? 'bg-rose-600 border-rose-600 text-white hover:bg-rose-700'
                            : 'border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 dark:hover:bg-rose-950/50 dark:hover:text-rose-300'
                        }`}
                      >
                        <Ban className="w-4 h-4" />
                      </button>

                      <ChevronLeft className="hidden sm:block w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-slate-500 transition-colors" />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Add Device Modal */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-xs p-4"
          onClick={() => setShowAddModal(false)}
        >
          <form
            onSubmit={handleCreate}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 animate-panel-in"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                إضافة جهاز إلى الشبكة
              </h2>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  اسم الجهاز
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="مثال: هاتف عمر"
                  className="w-full min-h-[42px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600/30"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    المالك
                  </label>
                  <input
                    type="text"
                    value={newOwner}
                    onChange={(e) => setNewOwner(e.target.value)}
                    placeholder="مثال: عمر"
                    className="w-full min-h-[42px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600/30"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    نوع الجهاز
                  </label>
                  <select
                    value={newType}
                    onChange={(e) => setNewType(e.target.value as DeviceType)}
                    className="w-full min-h-[42px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white"
                  >
                    {Object.entries(DEVICE_TYPE_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    نطاق التردد
                  </label>
                  <select
                    value={newBand}
                    onChange={(e) => setNewBand(e.target.value as WifiBand)}
                    className="w-full min-h-[42px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white"
                  >
                    <option value="5GHz">5GHz</option>
                    <option value="2.4GHz">2.4GHz</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    قوة الإشارة (RSSI)
                  </label>
                  <div className="flex items-center gap-2 min-h-[42px]">
                    <span className="font-mono tabular-nums text-xs text-slate-800 dark:text-slate-200 w-16" dir="ltr">
                      {newRssi} dBm
                    </span>
                    <span className="font-mono tabular-nums text-xs font-semibold text-teal-700 dark:text-teal-400">
                      ≈ {estimateDistanceMeters(newRssi, newBand, calibration)} م
                    </span>
                  </div>
                </div>
              </div>

              <input
                type="range"
                min={-92}
                max={-35}
                value={newRssi}
                onChange={(e) => setNewRssi(Number(e.target.value))}
                className="w-full accent-teal-700 cursor-pointer"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="px-4 py-2 min-h-[42px] rounded-lg text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="px-5 py-2 min-h-[42px] rounded-lg text-sm font-semibold bg-teal-700 text-white hover:bg-teal-800 cursor-pointer"
              >
                إضافة الجهاز
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
