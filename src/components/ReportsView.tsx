import {
  Activity,
  Ban,
  Download,
  Printer,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  CategoryPolicy,
  FirewallAction,
  FirewallRule,
  NetworkDevice,
  SiteCategory,
  WebsiteVisit,
} from '../types/network';
import {
  CATEGORY_LABELS,
  downloadVisitsCSV,
  evaluateDomain,
  formatDurationArabic,
  formatRelativeArabic,
} from '../utils/firewallEngine';

interface ReportsViewProps {
  devices: NetworkDevice[];
  rules: FirewallRule[];
  categories: CategoryPolicy[];
  visits: WebsiteVisit[];
  onQuickRule: (payload: {
    domain: string;
    action: FirewallAction;
    scope: 'all' | string;
    category: SiteCategory;
    reason?: string;
  }) => void;
  onSimulateTraffic: () => void;
}

type SortKey = 'visits-desc' | 'visits-asc' | 'data-desc' | 'duration-desc' | 'blocked-desc';

const CATEGORY_COLORS = [
  '#0F766E',
  '#0284C7',
  '#D97706',
  '#475569',
  '#0D9488',
  '#E11D48',
  '#6366F1',
  '#64748B',
  '#94A3B8',
];

export function ReportsView({
  devices,
  rules,
  categories,
  visits,
  onQuickRule,
  onSimulateTraffic,
}: ReportsViewProps) {
  const [selectedDeviceId, setSelectedDeviceId] = useState<'all' | string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'allow' | 'block'>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | SiteCategory>('all');
  const [sortBy, setSortBy] = useState<SortKey>('visits-desc');
  const [query, setQuery] = useState('');

  const computedRows = useMemo(() => {
    const base = visits
      .map((v) => {
        const visitsCount =
          selectedDeviceId === 'all' ? v.visits : v.deviceVisits[selectedDeviceId] || 0;
        const evaluation = evaluateDomain(
          v.domain,
          selectedDeviceId,
          rules,
          categories,
          v.category
        );
        return {
          visit: v,
          visitsCount,
          evaluation,
        };
      })
      .filter((item) => item.visitsCount > 0);

    const totalForShare = base.reduce((sum, item) => sum + item.visitsCount, 0) || 1;
    const q = query.trim().toLowerCase();

    const filtered = base
      .filter((item) => (statusFilter === 'all' ? true : item.evaluation.action === statusFilter))
      .filter((item) => (categoryFilter === 'all' ? true : item.visit.category === categoryFilter))
      .filter((item) => {
        if (!q) return true;
        return (
          item.visit.domain.toLowerCase().includes(q) ||
          item.visit.title.toLowerCase().includes(q) ||
          CATEGORY_LABELS[item.visit.category].includes(q)
        );
      });

    filtered.sort((a, b) => {
      switch (sortBy) {
        case 'visits-asc':
          return a.visitsCount - b.visitsCount;
        case 'data-desc':
          return b.visit.dataMB - a.visit.dataMB;
        case 'duration-desc':
          return b.visit.durationMinutes - a.visit.durationMinutes;
        case 'blocked-desc':
          return b.visit.blockedAttempts - a.visit.blockedAttempts;
        case 'visits-desc':
        default:
          return b.visitsCount - a.visitsCount;
      }
    });

    return {
      totalAllVisits: totalForShare,
      rows: filtered.map((item, idx) => ({
        ...item,
        rank: idx + 1,
        sharePercent: ((item.visitsCount / totalForShare) * 100).toFixed(1),
        statusLabel: item.evaluation.action === 'block' ? 'محظور' : 'مسموح',
      })),
    };
  }, [visits, selectedDeviceId, rules, categories, statusFilter, categoryFilter, query, sortBy]);

  const summary = useMemo(() => {
    const totalVisits = computedRows.rows.reduce((s, r) => s + r.visitsCount, 0);
    const totalBlocked = computedRows.rows.reduce((s, r) => s + r.visit.blockedAttempts, 0);
    const totalDataGB = computedRows.rows.reduce((s, r) => s + r.visit.dataMB, 0) / 1024;
    const topSite =
      [...computedRows.rows].sort((a, b) => b.visitsCount - a.visitsCount)[0]?.visit.domain || '—';
    return { totalVisits, totalBlocked, totalDataGB, topSite };
  }, [computedRows.rows]);

  const chartData = useMemo(() => {
    return [...computedRows.rows]
      .sort((a, b) => b.visitsCount - a.visitsCount)
      .slice(0, 8)
      .map((r) => ({
        domain: r.visit.domain,
        title: r.visit.title,
        allowed: Math.max(0, r.visitsCount - r.visit.blockedAttempts),
        blocked: Math.min(r.visitsCount, r.visit.blockedAttempts),
        total: r.visitsCount,
      }));
  }, [computedRows.rows]);

  const categoryChartData = useMemo(() => {
    const map = new Map<SiteCategory, number>();
    computedRows.rows.forEach((r) => {
      map.set(r.visit.category, (map.get(r.visit.category) || 0) + r.visitsCount);
    });
    return Array.from(map.entries())
      .map(([cat, count], i) => ({
        name: CATEGORY_LABELS[cat],
        count,
        color: CATEGORY_COLORS[i % CATEGORY_COLORS.length],
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
  }, [computedRows.rows]);

  const handleExport = () => {
    downloadVisitsCSV(
      computedRows.rows.map((r) => ({
        rank: r.rank,
        visit: r.visit,
        statusLabel: r.statusLabel,
        visitsCount: r.visitsCount,
        sharePercent: r.sharePercent,
      })),
      `تقرير-المواقع-${new Date().toISOString().slice(0, 10)}.csv`
    );
  };

  return (
    <div className="space-y-6 animate-panel-in">
      {/* KPI summary */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">إجمالي الزيارات</p>
          <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
            {summary.totalVisits.toLocaleString('en-US')}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">الموقع الأكثر زيارة</p>
          <p className="mt-2 font-mono text-base font-bold text-teal-700 dark:text-teal-400 truncate" dir="ltr">
            {summary.topSite}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">محاولات محظورة</p>
          <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-rose-600 dark:text-rose-400">
            {summary.totalBlocked.toLocaleString('en-US')}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">البيانات المستهلكة</p>
          <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
            {summary.totalDataGB.toFixed(1)}
            <span className="text-xs font-sans font-normal text-slate-500 dark:text-slate-400 mr-1.5">
              GB
            </span>
          </p>
        </div>
      </section>

      {/* Toolbar & Export actions */}
      <section className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 no-print">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="بحث في المواقع..."
              className="min-h-[40px] pr-9 pl-3 w-48 sm:w-56 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600/30"
            />
          </div>

          <select
            value={selectedDeviceId}
            onChange={(e) => setSelectedDeviceId(e.target.value)}
            aria-label="تصفية حسب الجهاز"
            className="min-h-[40px] px-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <option value="all">جميع الأجهزة</option>
            {devices.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'all' | SiteCategory)}
            aria-label="تصفية حسب الفئة"
            className="min-h-[40px] px-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <option value="all">كل الفئات</option>
            {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | 'allow' | 'block')}
            aria-label="تصفية حسب الحالة"
            className="min-h-[40px] px-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <option value="all">مسموح ومحظور</option>
            <option value="allow">المسموح فقط</option>
            <option value="block">المحظور فقط</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            aria-label="ترتيب التقرير"
            className="min-h-[40px] px-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-semibold text-teal-800 dark:text-teal-300 cursor-pointer"
          >
            <option value="visits-desc">الأكثر زيارة إلى الأقل</option>
            <option value="visits-asc">الأقل زيارة إلى الأكثر</option>
            <option value="data-desc">الأعلى استهلاكاً للبيانات</option>
            <option value="duration-desc">الأطول مدة تصفح</option>
            <option value="blocked-desc">الأكثر محاولات محظورة</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onSimulateTraffic}
            className="min-h-[40px] px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Activity className="w-4 h-4 text-teal-600" />
            <span>تحديث الزيارات</span>
          </button>
          <button
            type="button"
            onClick={handleExport}
            className="min-h-[40px] px-3.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>تصدير CSV</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[40px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>طباعة</span>
          </button>
        </div>
      </section>

      {/* Charts grid */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                ترتيب المواقع الأكثر زيارة
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                مقارنة الزيارات المسموحة والمحظورة لأكثر 8 مواقع نشاطاً
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-teal-700" />
                مسموح
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-rose-600" />
                محظور
              </span>
            </div>
          </div>

          <div className="h-[290px] w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 10, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fill: '#64748B', fontSize: 11 }}
                  axisLine={{ stroke: 'rgba(148,163,184,0.35)' }}
                />
                <YAxis
                  type="category"
                  dataKey="domain"
                  width={118}
                  tick={{ fill: '#475569', fontSize: 11, fontFamily: 'IBM Plex Mono, monospace' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(15,118,110,0.06)' }}
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #cbd5e1',
                    fontSize: '12px',
                    direction: 'rtl',
                    textAlign: 'right',
                  }}
                  formatter={(value: unknown, name: unknown) => [
                    `${value} زيارة`,
                    name === 'allowed' ? 'مسموح' : 'محظور',
                  ]}
                />
                <Bar dataKey="allowed" stackId="a" fill="#0F766E" radius={[0, 0, 0, 0]} maxBarSize={22} />
                <Bar dataKey="blocked" stackId="a" fill="#E11D48" radius={[0, 4, 4, 0]} maxBarSize={22} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            توزيع الزيارات حسب الفئة
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            أعلى الفئات استهلاكاً على الشبكة
          </p>
          <div className="h-[290px] w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={categoryChartData}
                margin={{ top: 8, right: 8, left: -12, bottom: 24 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: '#64748B', fontSize: 10 }}
                  angle={-22}
                  textAnchor="end"
                  interval={0}
                  axisLine={{ stroke: 'rgba(148,163,184,0.35)' }}
                />
                <YAxis tick={{ fill: '#64748B', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(v: unknown) => [`${v} زيارة`, 'العدد']}
                  contentStyle={{ borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '12px' }}
                />
                <Bar dataKey="count" radius={[4, 4, 0, 0]} maxBarSize={36}>
                  {categoryChartData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Detailed Ranked Table */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            الجدول التفصيلي للمواقع ({computedRows.rows.length})
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {sortBy === 'visits-desc' ? 'مرتب من الأكثر إلى الأقل زيارة' : 'ترتيب مخصص'}
          </span>
        </div>

        {computedRows.rows.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            لا توجد مواقع مطابقة لمعايير التصفية الحالية.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4 w-12">#</th>
                  <th className="py-3 px-4">الموقع</th>
                  <th className="py-3 px-4">الفئة</th>
                  <th className="py-3 px-4">عدد الزيارات</th>
                  <th className="py-3 px-4 hidden md:table-cell">النسبة</th>
                  <th className="py-3 px-4 hidden sm:table-cell">البيانات</th>
                  <th className="py-3 px-4 hidden lg:table-cell">المدة</th>
                  <th className="py-3 px-4 hidden lg:table-cell">آخر زيارة</th>
                  <th className="py-3 px-4">الحالة</th>
                  <th className="py-3 px-4 no-print">تحكم سريع</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {computedRows.rows.map((row) => {
                  const isBlocked = row.evaluation.action === 'block';
                  return (
                    <tr
                      key={row.visit.id}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
                        {row.rank}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900 dark:text-white leading-tight">
                          {row.visit.title}
                        </div>
                        <div className="font-mono text-xs text-slate-500 dark:text-slate-400 text-right" dir="ltr">
                          {row.visit.domain}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {CATEGORY_LABELS[row.visit.category]}
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-white">
                          {row.visitsCount}
                        </span>
                        {row.visit.blockedAttempts > 0 && (
                          <span className="block text-[11px] font-mono tabular-nums text-rose-600 dark:text-rose-400">
                            {row.visit.blockedAttempts} مرفوض
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 hidden md:table-cell">
                        <div className="flex items-center gap-2">
                          <div className="w-16 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${isBlocked ? 'bg-rose-500' : 'bg-teal-600'}`}
                              style={{ width: `${Math.min(100, Number(row.sharePercent) * 2.5)}%` }}
                            />
                          </div>
                          <span className="font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300">
                            {row.sharePercent}%
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 hidden sm:table-cell font-mono tabular-nums text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap" dir="ltr">
                        {row.visit.dataMB >= 1024
                          ? `${(row.visit.dataMB / 1024).toFixed(2)} GB`
                          : `${row.visit.dataMB.toFixed(0)} MB`}
                      </td>
                      <td className="py-3 px-4 hidden lg:table-cell text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap tabular-nums">
                        {formatDurationArabic(row.visit.durationMinutes)}
                      </td>
                      <td className="py-3 px-4 hidden lg:table-cell text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {formatRelativeArabic(row.visit.lastVisited)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`text-xs font-semibold ${
                            isBlocked
                              ? 'text-rose-700 dark:text-rose-400'
                              : 'text-teal-700 dark:text-teal-400'
                          }`}
                        >
                          {row.statusLabel}
                        </span>
                      </td>
                      <td className="py-3 px-4 no-print whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() =>
                            onQuickRule({
                              domain: row.visit.domain,
                              action: isBlocked ? 'allow' : 'block',
                              scope: selectedDeviceId,
                              category: row.visit.category,
                              reason: isBlocked
                                ? 'تم السماح من تقرير المواقع'
                                : 'تم المنع من تقرير المواقع',
                            })
                          }
                          className={`min-h-[34px] px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1 cursor-pointer transition-colors ${
                            isBlocked
                              ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 hover:bg-teal-100'
                              : 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 hover:bg-rose-100'
                          }`}
                        >
                          {isBlocked ? (
                            <>
                              <ShieldCheck className="w-3.5 h-3.5" />
                              <span>سماح</span>
                            </>
                          ) : (
                            <>
                              <Ban className="w-3.5 h-3.5" />
                              <span>منع</span>
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
