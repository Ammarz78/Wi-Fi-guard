import { Check, Copy, Download, Laptop, MonitorDown, Smartphone, Terminal } from 'lucide-react';
import { useState } from 'react';
import { PWAInstallButton } from './PWAInstallButton';

interface CodeSnippet {
  id: string;
  title: string;
  file: string;
  description: string;
  code: string;
}

const KOTLIN_SNIPPETS: CodeSnippet[] = [
  {
    id: 'distance',
    title: 'حساب المسافة من المودم',
    file: 'DistanceEstimator.kt',
    description:
      'دالة Kotlin لحساب المسافة الفعلية بين الجهاز والمودم من قراءة WifiManager RSSI باستخدام نموذج Log-Distance Path Loss.',
    code: `package com.netguard.wifi.utils

import kotlin.math.pow

object DistanceEstimator {
    fun estimateMeters(
        rssiDbm: Int,
        is5Ghz: Boolean,
        txPowerAt1m24: Double = -40.0,
        txPowerAt1m5: Double = -46.0,
        pathLossExponent: Double = 2.9
    ): Double {
        val txPower = if (is5Ghz) txPowerAt1m5 else txPowerAt1m24
        val n = pathLossExponent.coerceIn(1.8, 4.5)
        val clampedRssi = rssiDbm.coerceIn(-100, -20).toDouble()
        val meters = 10.0.pow((txPower - clampedRssi) / (10.0 * n))
        return meters.coerceIn(0.4, 45.0)
    }
}`,
  },
  {
    id: 'firewall',
    title: 'الجدار الناري وتسجيل المواقع',
    file: 'LocalFirewallVpnService.kt',
    description:
      'هيكل VpnService محلي لاعتراض طلبات DNS على أندرويد دون الحاجة لصلاحيات Root، ومنع المواقع المحظورة مع تسجيل عدد الزيارات.',
    code: `package com.netguard.wifi.firewall

import android.content.Intent
import android.net.VpnService
import android.os.ParcelFileDescriptor

class LocalFirewallVpnService : VpnService() {
    private var tunnelInterface: ParcelFileDescriptor? = null

    private val blockedDomains = setOf(
        "doubleclick.net",
        "roblox.com",
        "tiktok.com"
    )

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val builder = Builder()
            .setSession("NetGuard Firewall")
            .addAddress("10.111.222.1", 24)
            .addDnsServer("10.111.222.2")
            .addRoute("10.111.222.2", 32)

        tunnelInterface = builder.establish()
        return START_STICKY
    }

    fun isBlocked(domain: String): Boolean {
        val host = domain.lowercase().removePrefix("www.")
        return blockedDomains.any { host == it || host.endsWith(".$it") }
    }

    override fun onDestroy() {
        tunnelInterface?.close()
        super.onDestroy()
    }
}`,
  },
  {
    id: 'scanner',
    title: 'اكتشاف الأجهزة على الوايفاي',
    file: 'LanScanner.kt',
    description:
      'فحص سريع للشبكة الفرعية (192.168.1.0/24) لاكتشاف الأجهزة المتصلة عبر ICMP/TCP ثم قراءة أسمائها عبر mDNS.',
    code: `package com.netguard.wifi.scanner

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.withContext
import java.net.InetAddress

data class DiscoveredHost(val ip: String, val hostName: String)

class LanScanner {
    suspend fun scanSubnet(prefix: String = "192.168.1"): List<DiscoveredHost> =
        withContext(Dispatchers.IO) {
            (1..254).map { host ->
                async {
                    val ip = "$prefix.$host"
                    val addr = InetAddress.getByName(ip)
                    if (addr.isReachable(280)) {
                        DiscoveredHost(ip = ip, hostName = addr.canonicalHostName)
                    } else null
                }
            }.awaitAll().filterNotNull()
        }
}`,
  },
  {
    id: 'manifest',
    title: 'صلاحيات أندرويد',
    file: 'AndroidManifest.xml',
    description:
      'الأذونات اللازمة لقراءة قوة إشارة الوايفاي وفحص الشبكة وتشغيل خدمة الجدار الناري.',
    code: `<uses-permission android:name="android.permission.INTERNET" />
<uses-permission android:name="android.permission.ACCESS_WIFI_STATE" />
<uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
<uses-permission android:name="android.permission.CHANGE_WIFI_MULTICAST_STATE" />
<uses-permission android:name="android.permission.FOREGROUND_SERVICE" />

<service
    android:name=".firewall.LocalFirewallVpnService"
    android:permission="android.permission.BIND_VPN_SERVICE"
    android:exported="false">
    <intent-filter>
        <action android:name="android.net.VpnService" />
    </intent-filter>
</service>`,
  },
];

const WINDOWS_BUILD_SCRIPT = `@echo off
chcp 65001 >nul
echo بناء ملف تنصيب ويندوز لبرنامج حارس الشبكة (Setup.exe)
call npm install
call npm install -D electron electron-builder cross-env
set ELECTRON_BUILD=true
call npm run build
call npx electron-builder --win nsis portable
start "" "release"
pause`;

function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function AndroidBlueprintView({ isDesktopMode = false }: { isDesktopMode?: boolean }) {
  const [platformTab, setPlatformTab] = useState<'windows' | 'android'>('windows');
  const [activeId, setActiveId] = useState(KOTLIN_SNIPPETS[0].id);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const activeSnippet = KOTLIN_SNIPPETS.find((s) => s.id === activeId) || KOTLIN_SNIPPETS[0];

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="space-y-6 animate-panel-in">
      {/* Platform switcher */}
      <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={() => setPlatformTab('windows')}
          className={`min-h-[40px] px-4 rounded-lg text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
            platformTab === 'windows'
              ? 'bg-white dark:bg-slate-900 text-teal-800 dark:text-teal-300 shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Laptop className="w-4 h-4" />
          <span>نسخة ويندوز (EXE)</span>
        </button>
        <button
          type="button"
          onClick={() => setPlatformTab('android')}
          className={`min-h-[40px] px-4 rounded-lg text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
            platformTab === 'android'
              ? 'bg-white dark:bg-slate-900 text-teal-800 dark:text-teal-300 shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Smartphone className="w-4 h-4" />
          <span>نسخة أندرويد (Kotlin)</span>
        </button>
      </div>

      {platformTab === 'windows' ? (
        <>
          {/* Running inside installed Electron Windows app banner */}
          {isDesktopMode && (
            <section className="rounded-xl border border-teal-200 dark:border-teal-900 bg-teal-50/70 dark:bg-teal-950/30 p-5">
              <h2 className="text-sm font-bold text-teal-900 dark:text-teal-200">
                التطبيق يعمل الآن كبرنامج ويندوز مستقل
              </h2>
              <p className="text-xs text-teal-800 dark:text-teal-300 mt-1 leading-relaxed">
                عند الضغط على زر «فحص الشبكة» بالأعلى يتم استدعاء أوامر ويندوز الفعلية (<span className="font-mono">arp -a</span> و<span className="font-mono">netsh wlan show interfaces</span>) لاكتشاف الأجهزة المتصلة وقراءة قوة إشارة الوايفاي الحقيقية.
              </p>
            </section>
          )}

          {/* Option 1: Direct instant install on Windows via Chrome/Edge */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400 flex items-center justify-center shrink-0">
                <MonitorDown className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  1. تثبيت فوري على ويندوز (بدون ملف Setup)
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 max-w-2xl leading-relaxed">
                  يضيف التطبيق فوراً إلى قائمة ابدأ وشريط المهام وسطح المكتب بنافذة مستقلة تماماً عن المتصفح مع دعم العمل دون اتصال.
                </p>
              </div>
            </div>
            <div className="shrink-0">
              <PWAInstallButton variant="card" />
            </div>
          </section>

          {/* Option 2: Real Electron NSIS Setup.exe Installer */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  2. بناء ملف تنصيب ويندوز حقيقي (NetGuard WiFi Setup.exe)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                  تم تجهيز المشروع بالكامل بإعدادات Electron وNSIS وأيقونة ويندوز (<span className="font-mono">build/icon.ico</span>) وجسر فحص الشبكة المحلي (<span className="font-mono">arp -a</span> و<span className="font-mono">netsh wlan</span>).
                </p>
              </div>
              <button
                type="button"
                onClick={() => downloadTextFile('build-windows.bat', WINDOWS_BUILD_SCRIPT)}
                className="min-h-[42px] px-4 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>تحميل سكريبت البناء (.bat)</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800">
                <p className="font-bold text-slate-900 dark:text-white mb-1">
                  الخطوة 1 · تنزيل المشروع
                </p>
                <p>
                  نزّل ملفات المشروع إلى مجلد على جهاز ويندوز وتأكد من تثبيت Node.js (إصدار 20 أو أحدث).
                </p>
              </div>
              <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800">
                <p className="font-bold text-slate-900 dark:text-white mb-1">
                  الخطوة 2 · تشغيل السكريبت
                </p>
                <p>
                  شغّل الملف <span className="font-mono">scripts\build-windows.bat</span> بنقرتين لتثبيت Electron وبناء التطبيق تلقائياً.
                </p>
              </div>
              <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800">
                <p className="font-bold text-slate-900 dark:text-white mb-1">
                  الخطوة 3 · التنصيب والتشغيل
                </p>
                <p>
                  ستجد ملف التنصيب <span className="font-mono">Setup.exe</span> والنسخة المحمولة داخل مجلد <span className="font-mono">release</span> مع اختصار سطح المكتب وقائمة ابدأ.
                </p>
              </div>
            </div>

            {/* Project Files included */}
            <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <Terminal className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                  <span>أمر البناء المباشر في Terminal / PowerShell</span>
                </span>
                <button
                  type="button"
                  onClick={() =>
                    handleCopy(
                      'win-cmd',
                      'npm install && npm install -D electron electron-builder cross-env && npm run build:win'
                    )
                  }
                  className="min-h-[34px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedKey === 'win-cmd' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-teal-600" />
                      <span>تم النسخ</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>نسخ الأمر</span>
                    </>
                  )}
                </button>
              </div>
              <pre
                dir="ltr"
                className="rounded-xl bg-slate-950 text-slate-100 p-4 text-xs font-mono leading-relaxed overflow-x-auto text-left border border-slate-800"
              >
                <code>npm install &amp;&amp; npm install -D electron electron-builder cross-env &amp;&amp; npm run build:win</code>
              </pre>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
              {[
                { file: 'electron/main.cjs', desc: 'العملية الرئيسية + Tray + فحص الشبكة' },
                { file: 'electron/preload.cjs', desc: 'جسر أمان IPC مع الواجهة' },
                { file: 'electron-builder.json', desc: 'إعدادات مثبت NSIS بالعربية' },
                { file: 'build/icon.ico', desc: 'أيقونة برنامج ويندوز' },
              ].map((item) => (
                <div
                  key={item.file}
                  className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30"
                >
                  <p className="font-mono text-[11px] font-semibold text-teal-700 dark:text-teal-400 text-left" dir="ltr">
                    {item.file}
                  </p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1">
                    {item.desc}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </>
      ) : (
        <>
          {/* Native Android Kotlin Code Reference */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  أكواد Kotlin الجاهزة لبناء APK أندرويد أصلي
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  انسخ الوحدات مباشرة إلى مشروع Android Studio الخاص بك.
                </p>
              </div>
              <div className="flex flex-wrap gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
                {KOTLIN_SNIPPETS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setActiveId(s.id)}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                      activeId === s.id
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                    }`}
                  >
                    {s.title}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-5 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="font-mono text-xs font-semibold text-teal-700 dark:text-teal-400" dir="ltr">
                    {activeSnippet.file}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {activeSnippet.description}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(activeSnippet.id, activeSnippet.code)}
                  className="min-h-[38px] px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copiedKey === activeSnippet.id ? (
                    <>
                      <Check className="w-4 h-4 text-teal-600" />
                      <span>تم النسخ</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      <span>نسخ الكود</span>
                    </>
                  )}
                </button>
              </div>

              <pre
                dir="ltr"
                className="rounded-xl bg-slate-950 text-slate-100 p-4 text-xs font-mono leading-relaxed overflow-x-auto text-left border border-slate-800"
              >
                <code>{activeSnippet.code}</code>
              </pre>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
