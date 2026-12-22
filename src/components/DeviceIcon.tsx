import {
  Cpu,
  Gamepad2,
  Laptop,
  Monitor,
  Smartphone,
  Tablet,
  Tv,
} from 'lucide-react';
import type { DeviceType } from '../types/network';

export const DEVICE_TYPE_LABELS: Record<DeviceType, string> = {
  phone: 'هاتف ذكي',
  laptop: 'حاسوب محمول',
  tv: 'تلفاز ذكي',
  tablet: 'جهاز لوحي',
  console: 'جهاز ألعاب',
  iot: 'جهاز منزلي ذكي',
  desktop: 'حاسوب مكتبي',
};

export function DeviceIcon({
  type,
  className = 'w-5 h-5',
}: {
  type: DeviceType;
  className?: string;
}) {
  switch (type) {
    case 'phone':
      return <Smartphone className={className} />;
    case 'laptop':
      return <Laptop className={className} />;
    case 'tv':
      return <Tv className={className} />;
    case 'tablet':
      return <Tablet className={className} />;
    case 'console':
      return <Gamepad2 className={className} />;
    case 'desktop':
      return <Monitor className={className} />;
    case 'iot':
    default:
      return <Cpu className={className} />;
  }
}

export function SignalBars({ bars, dimmed = false }: { bars: 1 | 2 | 3 | 4; dimmed?: boolean }) {
  const heights = ['h-1.5', 'h-2.5', 'h-3.5', 'h-4.5'];
  const activeColor =
    bars >= 3
      ? 'bg-teal-600 dark:bg-teal-400'
      : bars === 2
        ? 'bg-amber-500 dark:bg-amber-400'
        : 'bg-rose-500 dark:bg-rose-400';

  return (
    <span
      className="inline-flex items-end gap-0.5 h-5 shrink-0"
      aria-label={`قوة الإشارة ${bars} من 4`}
    >
      {heights.map((h, i) => {
        const filled = !dimmed && i < bars;
        return (
          <span
            key={h}
            className={`w-1 rounded-xs transition-colors ${h} ${
              filled ? activeColor : 'bg-slate-200 dark:bg-slate-700'
            }`}
          />
        );
      })}
    </span>
  );
}
