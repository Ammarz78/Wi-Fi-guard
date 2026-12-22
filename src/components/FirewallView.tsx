import {
  Ban,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type {
  CategoryPolicy,
  FirewallAction,
  FirewallRule,
  NetworkDevice,
  SiteCategory,
} from '../types/network';
import {
  CATEGORY_LABELS,
  evaluateDomain,
  isValidDomain,
  normalizeDomain,
} from '../utils/firewallEngine';

interface FirewallViewProps {
  devices: NetworkDevice[];
  rules: FirewallRule[];
  categories: CategoryPolicy[];
  onAddRule: (payload: {
    domain: string;
    action: FirewallAction;
    scope: 'all' | string;
    category: SiteCategory;
    reason?: string;
  }) => void;
  onToggleRuleEnabled: (ruleId: string) => void;
  onToggleRuleAction: (ruleId: string) => void;
  onDeleteRule: (ruleId: string) => void;
  onToggleCategoryBlock: (category: SiteCategory) => void;
}

export function FirewallView({
  devices,
  rules,
  categories,
  onAddRule,
  onToggleRuleEnabled,
  onToggleRuleAction,
  onDeleteRule,
  onToggleCategoryBlock,
}: FirewallViewProps) {
  const [domainInput, setDomainInput] = useState('');
  const [action, setAction] = useState<FirewallAction>('block');
  const [scope, setScope] = useState<'all' | string>('all');
  const [category, setCategory] = useState<SiteCategory>('social');
  const [reason, setReason] = useState('');
  const [formError, setFormError] = useState('');

  const [testUrl, setTestUrl] = useState('https://m.tiktok.com/@user');
  const [testDeviceId, setTestDeviceId] = useState<string>('dev-4');

  const [ruleSearch, setRuleSearch] = useState('');
  const [actionFilter, setActionFilter] = useState<'all' | FirewallAction>('all');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = normalizeDomain(domainInput);
    if (!cleaned || !isValidDomain(cleaned)) {
      setFormError('يرجى إدخال نطاق صالح مثل tiktok.com أو example.net');
      return;
    }
    setFormError('');
    onAddRule({
      domain: cleaned,
      action,
      scope,
      category,
      reason: reason.trim() || undefined,
    });
    setDomainInput('');
    setReason('');
  };

  const testResult = useMemo(() => {
    const cleaned = normalizeDomain(testUrl);
    if (!cleaned) return null;
    return {
      domain: cleaned,
      evaluation: evaluateDomain(cleaned, testDeviceId, rules, categories),
    };
  }, [testUrl, testDeviceId, rules, categories]);

  const filteredRules = useMemo(() => {
    const q = ruleSearch.trim().toLowerCase();
    return rules
      .filter((r) => (actionFilter === 'all' ? true : r.action === actionFilter))
      .filter((r) => {
        if (!q) return true;
        return (
          r.domain.toLowerCase().includes(q) ||
          (r.reason || '').toLowerCase().includes(q) ||
          CATEGORY_LABELS[r.category].includes(q)
        );
      });
  }, [rules, ruleSearch, actionFilter]);

  const deviceName = (scopeId: string) => {
    if (scopeId === 'all') return 'كل الشبكة';
    return devices.find((d) => d.id === scopeId)?.name || 'جهاز محذوف';
  };

  return (
    <div className="space-y-6 animate-panel-in">
      {/* Top Split: Add Rule Form + Live Firewall Tester */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Add Rule */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4"
        >
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              إضافة قاعدة منع أو سماح لموقع
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              يتم تطبيق القاعدة على النطاق الأساسي وجميع نطاقاته الفرعية تلقائياً.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                رابط أو نطاق الموقع
              </label>
              <input
                type="text"
                dir="ltr"
                value={domainInput}
                onChange={(e) => {
                  setDomainInput(e.target.value);
                  if (formError) setFormError('');
                }}
                placeholder="example.com"
                className="w-full min-h-[42px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-sm text-slate-900 dark:text-white text-left focus:outline-none focus:ring-2 focus:ring-teal-600/30"
              />
              {formError && (
                <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">{formError}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                الإجراء
              </label>
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setAction('block')}
                  className={`min-h-[34px] rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                    action === 'block'
                      ? 'bg-rose-600 text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                  }`}
                >
                  منع الموقع
                </button>
                <button
                  type="button"
                  onClick={() => setAction('allow')}
                  className={`min-h-[34px] rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                    action === 'allow'
                      ? 'bg-teal-700 text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                  }`}
                >
                  سماح استثنائي
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                نطاق التطبيق
              </label>
              <select
                value={scope}
                onChange={(e) => setScope(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white"
              >
                <option value="all">جميع الأجهزة على الشبكة</option>
                {devices.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                الفئة
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as SiteCategory)}
                className="w-full min-h-[42px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white"
              >
                {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                ملاحظة (اختياري)
              </label>
              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="مثال: وقت المذاكرة"
                className="w-full min-h-[42px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600/30"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="min-h-[42px] px-5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>حفظ القاعدة</span>
            </button>
          </div>
        </form>

        {/* Live Tester */}
        <section className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              اختبار الجدار الناري فوراً
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              تحقق من نتيجة زيارة أي موقع من أي جهاز قبل تطبيق القواعد على الشبكة.
            </p>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                الرابط المراد اختباره
              </label>
              <input
                type="text"
                dir="ltr"
                value={testUrl}
                onChange={(e) => setTestUrl(e.target.value)}
                placeholder="https://youtube.com"
                className="w-full min-h-[42px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-sm text-slate-900 dark:text-white text-left focus:outline-none focus:ring-2 focus:ring-teal-600/30"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                الجهاز المصدر
              </label>
              <select
                value={testDeviceId}
                onChange={(e) => setTestDeviceId(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white"
              >
                <option value="all">أي جهاز على الشبكة</option>
                {devices.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {testResult ? (
            <div
              className={`rounded-xl border p-4 ${
                testResult.evaluation.action === 'block'
                  ? 'border-rose-200 dark:border-rose-900 bg-rose-50/70 dark:bg-rose-950/30'
                  : 'border-teal-200 dark:border-teal-900 bg-teal-50/70 dark:bg-teal-950/30'
              }`}
            >
              <div className="flex items-center gap-2">
                {testResult.evaluation.action === 'block' ? (
                  <ShieldAlert className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0" />
                ) : (
                  <ShieldCheck className="w-5 h-5 text-teal-700 dark:text-teal-400 shrink-0" />
                )}
                <span
                  className={`text-sm font-bold ${
                    testResult.evaluation.action === 'block'
                      ? 'text-rose-800 dark:text-rose-300'
                      : 'text-teal-800 dark:text-teal-300'
                  }`}
                >
                  {testResult.evaluation.action === 'block'
                    ? 'تم المنع — الوصول محظور'
                    : 'مسموح — يمكن فتح الموقع'}
                </span>
              </div>
              <p className="text-xs text-slate-700 dark:text-slate-300 mt-1.5 leading-relaxed">
                {testResult.evaluation.reason}
              </p>
              <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-1" dir="ltr">
                Host: {testResult.domain}
              </p>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-700 p-4 text-xs text-slate-500 text-center">
              اكتب رابطاً لبدء الاختبار
            </div>
          )}
        </section>
      </div>

      {/* Category Blocking Grid */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <div className="mb-4">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            حظر الفئات السريع
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            أوقف أو اسمح بفئة كاملة من المواقع على مستوى الشبكة بنقرة واحدة (يمكن تجاوزها بقواعد الاستثناء).
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {categories.map((cat) => (
            <div
              key={cat.category}
              className="flex items-center justify-between gap-3 px-4 py-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30"
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                  {cat.label}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate font-mono" dir="ltr">
                  {cat.sampleDomains.slice(0, 2).join(', ')}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={cat.blocked}
                onClick={() => onToggleCategoryBlock(cat.category)}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  cat.blocked
                    ? 'bg-rose-600 text-white hover:bg-rose-700'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100'
                }`}
              >
                {cat.blocked ? 'محظور' : 'مسموح'}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Active Rules List */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              القواعد النشطة ({filteredRules.length})
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={ruleSearch}
                onChange={(e) => setRuleSearch(e.target.value)}
                placeholder="بحث في القواعد..."
                className="min-h-[36px] pr-8 pl-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600/30"
              />
            </div>
            <div className="inline-flex p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800">
              {(
                [
                  ['all', 'الكل'],
                  ['block', 'منع'],
                  ['allow', 'سماح'],
                ] as const
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setActionFilter(k)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                    actionFilter === k
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredRules.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            لا توجد قواعد مطابقة. أضف قاعدة جديدة بالأعلى.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredRules.map((rule) => (
              <div
                key={rule.id}
                className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3.5 transition-opacity ${
                  rule.enabled ? '' : 'opacity-55'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-sm font-semibold text-slate-900 dark:text-white" dir="ltr">
                      {rule.domain}
                    </span>
                    <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
                    <span
                      className={`text-xs font-semibold ${
                        rule.action === 'block'
                          ? 'text-rose-700 dark:text-rose-400'
                          : 'text-teal-700 dark:text-teal-400'
                      }`}
                    >
                      {rule.action === 'block' ? 'منع' : 'سماح'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                    {deviceName(rule.scope)} · {CATEGORY_LABELS[rule.category]}
                    {rule.reason ? ` · ${rule.reason}` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onToggleRuleAction(rule.id)}
                    className="min-h-[36px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    {rule.action === 'block' ? (
                      <>
                        <ShieldCheck className="w-3.5 h-3.5 text-teal-600" />
                        <span>تحويل لسماح</span>
                      </>
                    ) : (
                      <>
                        <Ban className="w-3.5 h-3.5 text-rose-600" />
                        <span>تحويل لمنع</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleRuleEnabled(rule.id)}
                    className={`min-h-[36px] px-3 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap transition-colors ${
                      rule.enabled
                        ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                        : 'border border-slate-200 dark:border-slate-700 text-slate-500'
                    }`}
                  >
                    {rule.enabled ? 'مفعّلة' : 'معطّلة'}
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteRule(rule.id)}
                    aria-label={`حذف قاعدة ${rule.domain}`}
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
