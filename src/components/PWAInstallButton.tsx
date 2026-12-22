import { Download, X } from 'lucide-react';
import { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton({ variant = 'header' }: { variant?: 'header' | 'card' }) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return variant === 'card' ? (
      <span className="text-sm font-medium text-teal-700 dark:text-teal-400">
        التطبيق مثبت على هذا الجهاز
      </span>
    ) : null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`inline-flex items-center justify-center gap-2 rounded-lg font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
          variant === 'card'
            ? 'bg-teal-700 text-white hover:bg-teal-800 px-5 py-2.5 text-sm min-h-[44px]'
            : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 px-3 py-2 text-xs min-h-[38px]'
        }`}
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>تثبيت التطبيق</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 px-3 py-2 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-4 h-4 shrink-0" />
          <span>تثبيت على iOS</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
            <div className="w-full max-w-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
              <div className="flex items-center justify-between gap-4 mb-4">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  تثبيت على آيفون أو آيباد
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  aria-label="إغلاق"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="space-y-2.5 text-sm text-slate-600 dark:text-slate-300 list-decimal list-inside leading-relaxed">
                <li>اضغط على زر المشاركة في شريط متصفح Safari.</li>
                <li>اختر «إضافة إلى الشاشة الرئيسية» من القائمة.</li>
                <li>اضغط «إضافة» ليظهر التطبيق كأيقونة مستقلة.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full rounded-lg bg-slate-900 dark:bg-teal-700 py-2.5 text-sm font-medium text-white hover:opacity-90 cursor-pointer"
              >
                حسناً
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return variant === 'card' ? (
    <span className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed block max-w-xs">
      على ويندوز (Chrome أو Edge): اضغط أيقونة التثبيت في شريط العنوان أعلى المتصفح لإضافة التطبيق إلى قائمة ابدأ وسطح المكتب.
    </span>
  ) : null;
}
