import type { RFCalibration, WifiBand } from '../types/network';

export interface EnvironmentPreset {
  id: string;
  label: string;
  description: string;
  exponent: number;
}

export const ENVIRONMENT_PRESETS: EnvironmentPreset[] = [
  {
    id: 'open',
    label: 'فضاء مفتوح',
    description: 'بدون جدران، خط رؤية مباشر مع المودم',
    exponent: 2.0,
  },
  {
    id: 'light',
    label: 'غرف مفتوحة',
    description: 'جدران خفيفة أو جبس بورد',
    exponent: 2.45,
  },
  {
    id: 'apartment',
    label: 'شقة منزلية',
    description: 'جدران طوب عادية (الإعداد الموصى به)',
    exponent: 2.9,
  },
  {
    id: 'concrete',
    label: 'خرسانة سميكة',
    description: 'أكثر من جدار خرساني أو طابق آخر',
    exponent: 3.55,
  },
];

/**
 * Computes estimated physical distance (in meters) between a Wi-Fi device
 * and the modem/router using the Log-Distance Path Loss model:
 *
 *   RSSI = TxPower_1m - 10 * n * log10(d)
 *   d = 10 ^ ((TxPower_1m - RSSI) / (10 * n))
 */
export function estimateDistanceMeters(
  rssi: number,
  band: WifiBand,
  calibration: RFCalibration
): number {
  const txPower = band === '5GHz' ? calibration.txPower1m5 : calibration.txPower1m24;
  const n = Math.max(1.8, Math.min(4.5, calibration.pathLossExponent));
  const clampedRssi = Math.max(-100, Math.min(-20, rssi));
  const exponent = (txPower - clampedRssi) / (10 * n);
  const rawDistance = Math.pow(10, exponent);
  return Math.max(0.4, Math.min(45, Number(rawDistance.toFixed(1))));
}

/**
 * Alternative textbook Free-Space Path Loss (FSPL) helper for 2.4GHz / 5GHz
 */
export function calculateFSPLMeters(rssi: number, band: WifiBand, txPowerDbm = 20): number {
  const freqMHz = band === '5GHz' ? 5180 : 2437;
  const fspl = txPowerDbm - rssi;
  const exp = (27.55 - 20 * Math.log10(freqMHz) + Math.abs(fspl)) / 20.0;
  return Math.max(0.3, Math.min(60, Number(Math.pow(10, exp).toFixed(1))));
}

export interface SignalQuality {
  label: string;
  bars: 1 | 2 | 3 | 4;
  textClass: string;
  estimatedWalls: string;
}

export function getSignalQuality(rssi: number): SignalQuality {
  if (rssi >= -50) {
    return {
      label: 'ممتازة',
      bars: 4,
      textClass: 'text-emerald-700 dark:text-emerald-400',
      estimatedWalls: 'نفس الغرفة',
    };
  }
  if (rssi >= -64) {
    return {
      label: 'جيدة جداً',
      bars: 3,
      textClass: 'text-teal-700 dark:text-teal-400',
      estimatedWalls: 'جدار واحد تقريباً',
    };
  }
  if (rssi >= -74) {
    return {
      label: 'متوسطة',
      bars: 2,
      textClass: 'text-amber-700 dark:text-amber-400',
      estimatedWalls: 'جداران تقريباً',
    };
  }
  return {
    label: 'ضعيفة',
    bars: 1,
    textClass: 'text-rose-700 dark:text-rose-400',
    estimatedWalls: 'عدة جدران / مسافة بعيدة',
  };
}
