import type {
  CategoryPolicy,
  FirewallEvaluation,
  FirewallRule,
  SiteCategory,
  WebsiteVisit,
} from '../types/network';

export const CATEGORY_LABELS: Record<SiteCategory, string> = {
  social: 'تواصل اجتماعي',
  video: 'فيديو وبث',
  search: 'بحث ومعرفة',
  news: 'أخبار',
  gaming: 'ألعاب',
  shopping: 'تسوق',
  work: 'عمل وتعليم',
  ads: 'إعلانات وتتبع',
  adult: 'محتوى غير مناسب',
};

/**
 * Strips protocol, www prefix, paths, ports, and whitespace to get a clean domain.
 */
export function normalizeDomain(input: string): string {
  const trimmed = input.trim().toLowerCase();
  if (!trimmed) return '';
  const withoutProtocol = trimmed.replace(/^https?:\/\//, '');
  const hostOnly = withoutProtocol.split(/[/?#]/)[0].split(':')[0];
  return hostOnly.replace(/^www\./, '').replace(/^\*+\./, '').trim();
}

export function isValidDomain(domain: string): boolean {
  const normalized = normalizeDomain(domain);
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(normalized);
}

/**
 * Checks whether target domain equals rule domain or is a subdomain of it.
 */
export function domainMatches(target: string, ruleDomain: string): boolean {
  const t = normalizeDomain(target);
  const r = normalizeDomain(ruleDomain);
  if (!t || !r) return false;
  return t === r || t.endsWith(`.${r}`);
}

/**
 * Evaluates a website visit against firewall rules (device-specific rules take priority
 * over global rules; explicit allow rules override category blocks).
 */
export function evaluateDomain(
  rawDomain: string,
  deviceId: string | 'all',
  rules: FirewallRule[],
  categories: CategoryPolicy[],
  knownCategory?: SiteCategory
): FirewallEvaluation {
  const domain = normalizeDomain(rawDomain);
  const activeRules = rules.filter((rule) => rule.enabled && domainMatches(domain, rule.domain));

  // 1. Device-specific rules have highest priority
  if (deviceId !== 'all') {
    const deviceRule = activeRules.find((r) => r.scope === deviceId);
    if (deviceRule) {
      return {
        action: deviceRule.action,
        matchedBy: 'rule',
        rule: deviceRule,
        category: deviceRule.category,
        reason:
          deviceRule.action === 'block'
            ? `محظور بقاعدة مخصصة لهذا الجهاز (${deviceRule.domain})`
            : `مسموح بقاعدة استثناء لهذا الجهاز (${deviceRule.domain})`,
      };
    }
  }

  // 2. Global rules apply next
  const globalRule = activeRules.find((r) => r.scope === 'all');
  if (globalRule) {
    return {
      action: globalRule.action,
      matchedBy: 'rule',
      rule: globalRule,
      category: globalRule.category,
      reason:
        globalRule.action === 'block'
          ? `محظور بقاعدة عامة على الشبكة (${globalRule.domain})`
          : `مسموح بقائمة الاستثناءات العامة (${globalRule.domain})`,
    };
  }

  // 3. Category-level policy block
  const matchedCategory =
    categories.find((c) => c.category === knownCategory) ||
    categories.find((c) => c.sampleDomains.some((sample) => domainMatches(domain, sample)));

  if (matchedCategory && matchedCategory.blocked) {
    return {
      action: 'block',
      matchedBy: 'category',
      category: matchedCategory.category,
      reason: `محظور ضمن فئة «${matchedCategory.label}»`,
    };
  }

  // 4. Default allow
  return {
    action: 'allow',
    matchedBy: 'default',
    category: matchedCategory?.category,
    reason: 'مسموح افتراضياً (لا توجد قاعدة حظر مطابقة)',
  };
}

/**
 * Generates and downloads a UTF-8 BOM CSV file of visited websites
 * so Microsoft Excel displays Arabic columns accurately.
 */
export function downloadVisitsCSV(
  rows: Array<{
    rank: number;
    visit: WebsiteVisit;
    statusLabel: string;
    visitsCount: number;
    sharePercent: string;
  }>,
  filename = 'wifi-sites-report.csv'
): void {
  const header = [
    'الترتيب',
    'الموقع',
    'العنوان',
    'الفئة',
    'عدد الزيارات',
    'النسبة المئوية',
    'محاولات محظورة',
    'البيانات (MB)',
    'المدة (دقيقة)',
    'الحالة',
    'آخر زيارة',
  ];

  const escapeCell = (val: string | number) => `"${String(val).replace(/"/g, '""')}"`;

  const lines = [
    header.map(escapeCell).join(','),
    ...rows.map((item) =>
      [
        item.rank,
        item.visit.domain,
        item.visit.title,
        CATEGORY_LABELS[item.visit.category],
        item.visitsCount,
        `${item.sharePercent}%`,
        item.visit.blockedAttempts,
        item.visit.dataMB.toFixed(1),
        item.visit.durationMinutes,
        item.statusLabel,
        new Date(item.visit.lastVisited).toLocaleString('ar-EG'),
      ]
        .map(escapeCell)
        .join(',')
    ),
  ];

  const csvContent = '\uFEFF' + lines.join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function formatRelativeArabic(isoDate: string): string {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const mins = Math.max(0, Math.floor(diffMs / 60000));
  if (mins < 1) return 'الآن';
  if (mins === 1) return 'منذ دقيقة';
  if (mins < 60) return `منذ ${mins} د`;
  const hours = Math.floor(mins / 60);
  if (hours === 1) return 'منذ ساعة';
  if (hours < 24) return `منذ ${hours} س`;
  const days = Math.floor(hours / 24);
  return `منذ ${days} يوم`;
}

export function formatDurationArabic(minutes: number): string {
  if (minutes < 60) return `${minutes} د`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h} س` : `${h} س ${m} د`;
}
