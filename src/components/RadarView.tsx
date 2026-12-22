import { Calculator, Router, SlidersHorizontal } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { NetworkDevice, RFCalibration, WifiBand } from '../types/network';
import {
  ENVIRONMENT_PRESETS,
  calculateFSPLMeters,
  estimateDistanceMeters,
  getSignalQuality,
} from '../utils/rfDistance';
import { DeviceIcon, SignalBars } from './DeviceIcon';

interface RadarViewProps {
  devices: NetworkDevice[];
  calibration: RFCalibration;
  routerName: string;
  focusedDeviceId: string | null;
  onSelectDevice: (device: NetworkDevice) => void;
  onUpdateCalibration: (patch: Partial<RFCalibration>) => void;
}

const MAX_RADAR_METERS = 22;
const RINGS = [3, 6, 10, 15, 20];

export function RadarView({
  devices,
  calibration,
  routerName,
  focusedDeviceId,
  onSelectDevice,
  onUpdateCalibration,
}: RadarViewProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(focusedDeviceId);
  const [calcRssi, setCalcRssi] = useState(-62);
  const [calcBand, setCalcBand] = useState<WifiBand>('5GHz');

  const plottedDevices = useMemo(() => {
    return devices
      .map((d) => {
        const distance = estimateDistanceMeters(d.rssi, d.band, calibration);
        const clampedRatio = Math.min(1, distance / MAX_RADAR_METERS);
        const rad = (d.angleDeg * Math.PI) / 180;
        const r = clampedRatio * 43; // SVG viewBox radius percentage from center (50,50)
        const x = 50 + Math.cos(rad) * r;
        const y = 50 + Math.sin(rad) * r;
        return {
          device: d,
          distance,
          quality: getSignalQuality(d.rssi),
          x,
          y,
        };
      })
      .sort((a, b) => a.distance - b.distance);
  }, [devices, calibration]);

  const activeItem = useMemo(() => {
    const targetId = hoveredId || focusedDeviceId;
    return plottedDevices.find((p) => p.device.id === targetId) || plottedDevices[0] || null;
  }, [plottedDevices, hoveredId, focusedDeviceId]);

  const manualLogDistance = estimateDistanceMeters(calcRssi, calcBand, calibration);
  const manualFspl = calculateFSPLMeters(calcRssi, calcBand);

  return (
    <div className="space-y-6 animate-panel-in">
      {/* Main Split: Radar Map + Sorted List & Calibration */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Interactive Modem Radar */}
        <section className="xl:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                رادار المسافة من المودم
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                المركز يمثل المودم ({routerName}) · المسافة محسوبة بمعادلة فقدان الإشارة (Log-Distance)
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-teal-600" />
                متصل
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                موقوف
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-600" />
                محظور
              </span>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-[600px] aspect-square select-none">
            <svg viewBox="0 0 100 100" className="w-[600px] h-[600px] max-w-full max-h-full">
              <defs>
                <radialGradient id="radar-bg" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="rgba(15,118,110,0.10)" />
                  <stop offset="60%" stopColor="rgba(15,118,110,0.03)" />
                  <stop offset="100%" stopColor="rgba(15,118,110,0.0)" />
                </radialGradient>
                <linearGradient id="sweep-grad" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="rgba(15,118,110,0)" />
                  <stop offset="100%" stopColor="rgba(15,118,110,0.20)" />
                </linearGradient>
              </defs>

              {/* Soft radial field */}
              <circle cx="50" cy="50" r="45" fill="url(#radar-bg)" />

              {/* Crosshairs */}
              <line x1="5" y1="50" x2="95" y2="50" stroke="rgba(148,163,184,0.28)" strokeWidth="0.25" />
              <line x1="50" y1="5" x2="50" y2="95" stroke="rgba(148,163,184,0.28)" strokeWidth="0.25" />

              {/* Distance rings */}
              {RINGS.map((m) => {
                const radius = (m / MAX_RADAR_METERS) * 43;
                return (
                  <g key={m}>
                    <circle
                      cx="50"
                      cy="50"
                      r={radius}
                      fill="none"
                      stroke="rgba(100,116,139,0.28)"
                      strokeWidth="0.3"
                      strokeDasharray={m === 20 ? '1 1' : undefined}
                    />
                    <text
                      x="50"
                      y={50 - radius + 2.6}
                      textAnchor="middle"
                      fill="#64748B"
                      fontSize="2.2"
                      fontFamily="IBM Plex Mono, monospace"
                    >
                      {m}m
                    </text>
                  </g>
                );
              })}

              {/* Animated sweep wedge */}
              <g className="animate-radar-sweep" style={{ transformOrigin: '50px 50px' }}>
                <path d="M50,50 L50,6 A44,44 0 0,1 80,19 Z" fill="url(#sweep-grad)" />
              </g>

              {/* Line to active device */}
              {activeItem && (
                <line
                  x1="50"
                  y1="50"
                  x2={activeItem.x}
                  y2={activeItem.y}
                  stroke="#0F766E"
                  strokeWidth="0.45"
                  strokeDasharray="1.2 1.2"
                />
              )}
            </svg>

            {/* Center Router node */}
            <div
              className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-slate-900 dark:bg-teal-600 text-white flex items-center justify-center shadow-sm border-2 border-white dark:border-slate-900 z-10 pointer-events-none"
              title={routerName}
            >
              <Router className="w-4 h-4" />
            </div>

            {/* Device markers */}
            {plottedDevices.map(({ device, distance, x, y }) => {
              const isSelected = activeItem?.device.id === device.id;
              const markerColor =
                device.status === 'connected'
                  ? 'bg-teal-700 border-white dark:border-slate-900 text-white'
                  : device.status === 'paused'
                    ? 'bg-amber-500 border-white dark:border-slate-900 text-white'
                    : 'bg-rose-600 border-white dark:border-slate-900 text-white';

              return (
                <button
                  key={device.id}
                  type="button"
                  onMouseEnter={() => setHoveredId(device.id)}
                  onFocus={() => setHoveredId(device.id)}
                  onClick={() => {
                    setHoveredId(device.id);
                    onSelectDevice(device);
                  }}
                  style={{
                    left: `${x}%`,
                    top: `${y}%`,
                    transition: 'left 260ms ease, top 260ms ease, transform 180ms ease',
                  }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 z-20 flex flex-col items-center cursor-pointer group ${
                    isSelected ? 'scale-110 z-30' : 'hover:scale-110'
                  }`}
                  aria-label={`${device.name} على بعد ${distance} متر`}
                >
                  <span
                    className={`w-8 h-8 rounded-full border-2 shadow-sm flex items-center justify-center ${markerColor} ${
                      isSelected ? 'ring-3 ring-teal-500/35' : ''
                    }`}
                  >
                    <DeviceIcon type={device.type} className="w-3.5 h-3.5" />
                  </span>
                  <span className="mt-0.5 px-1.5 py-0.5 rounded bg-white/90 dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-700 text-[10px] font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap shadow-xs">
                    {distance.toFixed(1)}m
                  </span>
                </button>
              );
            })}
          </div>

          {/* Focused Device Strip */}
          {activeItem && (
            <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400 flex items-center justify-center shrink-0">
                  <DeviceIcon type={activeItem.device.type} className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    {activeItem.device.name}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {activeItem.quality.estimatedWalls} · {activeItem.device.band} ·{' '}
                    <span className="font-mono" dir="ltr">
                      {activeItem.device.rssi} dBm
                    </span>
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-4 shrink-0">
                <div className="text-left">
                  <span className="block font-mono tabular-nums text-xl font-bold text-teal-700 dark:text-teal-400">
                    {activeItem.distance.toFixed(1)} م
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    جودة {activeItem.quality.label}
                  </span>
                </div>
                <SignalBars bars={activeItem.quality.bars} dimmed={activeItem.device.status !== 'connected'} />
              </div>
            </div>
          )}
        </section>

        {/* Right column: Environment calibration + Manual calculator */}
        <div className="xl:col-span-5 space-y-5">
          {/* Calibration */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-teal-700 dark:text-teal-400" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                معايرة بيئة المبنى والجدران
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {ENVIRONMENT_PRESETS.map((preset) => {
                const active = Math.abs(calibration.pathLossExponent - preset.exponent) < 0.08;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      onUpdateCalibration({
                        pathLossExponent: preset.exponent,
                        environmentLabel: preset.label,
                      })
                    }
                    className={`p-3 rounded-lg border text-right transition-colors cursor-pointer ${
                      active
                        ? 'border-teal-600 bg-teal-50/70 dark:bg-teal-950/40'
                        : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <span className="block text-xs font-bold text-slate-900 dark:text-white">
                      {preset.label}
                    </span>
                    <span className="block text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                      معامل {preset.exponent.toFixed(2)}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="space-y-3 pt-1">
              <label className="block">
                <div className="flex justify-between text-xs text-slate-600 dark:text-slate-400 mb-1">
                  <span>معامل فقدان المسار (n)</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                    {calibration.pathLossExponent.toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min={2.0}
                  max={4.0}
                  step={0.05}
                  value={calibration.pathLossExponent}
                  onChange={(e) =>
                    onUpdateCalibration({
                      pathLossExponent: Number(e.target.value),
                      environmentLabel: 'مخصص',
                    })
                  }
                  className="w-full accent-teal-700 cursor-pointer"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                    قوة المودم عند 1م (2.4G)
                  </span>
                  <input
                    type="number"
                    min={-60}
                    max={-25}
                    value={calibration.txPower1m24}
                    onChange={(e) => onUpdateCalibration({ txPower1m24: Number(e.target.value) })}
                    dir="ltr"
                    className="w-full min-h-[38px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-xs text-slate-900 dark:text-white"
                  />
                </label>
                <label className="block">
                  <span className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                    قوة المودم عند 1م (5G)
                  </span>
                  <input
                    type="number"
                    min={-65}
                    max={-30}
                    value={calibration.txPower1m5}
                    onChange={(e) => onUpdateCalibration({ txPower1m5: Number(e.target.value) })}
                    dir="ltr"
                    className="w-full min-h-[38px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-xs text-slate-900 dark:text-white"
                  />
                </label>
              </div>
            </div>
          </section>

          {/* Manual RSSI -> Distance Calculator */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3.5">
            <div className="flex items-center gap-2">
              <Calculator className="w-4 h-4 text-teal-700 dark:text-teal-400" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                حاسبة المسافة من قراءة هاتفك (RSSI)
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              أدخل قيمة قوة الإشارة (dBm) الظاهرة في تطبيق Wi-Fi Analyzer على هاتفك لحساب المسافة الفعلية عن المودم.
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                  قوة الإشارة (dBm)
                </label>
                <input
                  type="number"
                  min={-100}
                  max={-25}
                  value={calcRssi}
                  onChange={(e) => setCalcRssi(Number(e.target.value))}
                  dir="ltr"
                  className="w-full min-h-[40px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-sm text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                  التردد
                </label>
                <select
                  value={calcBand}
                  onChange={(e) => setCalcBand(e.target.value as WifiBand)}
                  className="w-full min-h-[40px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white"
                >
                  <option value="5GHz">5GHz</option>
                  <option value="2.4GHz">2.4GHz</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div>
                <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                  داخل المنزل (مُعايَر)
                </span>
                <span className="font-mono tabular-nums text-xl font-bold text-teal-700 dark:text-teal-400">
                  {manualLogDistance.toFixed(1)} م
                </span>
              </div>
              <div>
                <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                  الفضاء الحر (FSPL)
                </span>
                <span className="font-mono tabular-nums text-xl font-bold text-slate-800 dark:text-slate-200">
                  {manualFspl.toFixed(1)} م
                </span>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Sorted Nearest -> Farthest Table */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            ترتيب الأجهزة من الأقرب إلى الأبعد عن المودم
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            البيئة: {calibration.environmentLabel}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4">#</th>
                <th className="py-3 px-4">الجهاز</th>
                <th className="py-3 px-4">المسافة</th>
                <th className="py-3 px-4">الإشارة (RSSI)</th>
                <th className="py-3 px-4">التردد</th>
                <th className="py-3 px-4">الحواجز المتوقعة</th>
                <th className="py-3 px-4">الحالة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {plottedDevices.map(({ device, distance, quality }, i) => (
                <tr
                  key={device.id}
                  onClick={() => onSelectDevice(device)}
                  className={`hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer transition-colors ${
                    activeItem?.device.id === device.id ? 'bg-teal-50/40 dark:bg-teal-950/20' : ''
                  }`}
                >
                  <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-500">
                    {i + 1}
                  </td>
                  <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                    {device.name}
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums font-bold text-teal-700 dark:text-teal-400 whitespace-nowrap">
                    {distance.toFixed(1)} متر
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-700 dark:text-slate-300" dir="ltr">
                    {device.rssi} dBm
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-600 dark:text-slate-400" dir="ltr">
                    {device.band}
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                    {quality.estimatedWalls}
                  </td>
                  <td className="py-3 px-4 text-xs font-semibold whitespace-nowrap">
                    <span className={quality.textClass}>{quality.label}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
