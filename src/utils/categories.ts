import type { Report } from '@/types';

interface ActivityTypeDefinition {
  name: string;
  specificKeywords: string[];
  generalKeywords: string[];
}

export const ACTIVITY_TYPES: ActivityTypeDefinition[] = [
  {
    name: 'Ideation / Idea Generation / Problem Solving Techniques',
    specificKeywords: ['ideation', 'idea generation', 'ideathon', 'hackathon', 'problem solving', 'problem-solving', 'brainstorm'],
    generalKeywords: ['idea', 'hack'],
  },
  {
    name: 'Design Thinking / Design Development / Prototyping',
    specificKeywords: ['design thinking', 'design development', 'prototyp', 'product design', 'product development'],
    generalKeywords: [],
  },
  {
    name: 'Innovation Promotion',
    specificKeywords: ['innovation promotion'],
    generalKeywords: ['innovation', 'innovative', 'innovator', 'creativity', 'invent'],
  },
  {
    name: 'Business Model Canvas / Business Plan Development',
    specificKeywords: ['business model', 'bmc', 'lean canvas', 'canvas', 'business plan', 'b-plan', 'bplan'],
    generalKeywords: [],
  },
  {
    name: 'IPR Awareness Sessions',
    specificKeywords: ['ipr', 'patent', 'copyright', 'trademark', 'trade mark', 'intellectual property', 'design registration', 'geographical indication'],
    generalKeywords: [],
  },
  {
    name: 'Angel Investors / Venture Capitalists for Funding of Start-Ups',
    specificKeywords: ['angel', 'venture capital', 'investor', 'funding', 'fund raising', 'fundraising', 'seed fund', 'investment'],
    generalKeywords: [],
  },
  {
    name: 'Promotion of Start-Ups',
    specificKeywords: ['incubat', 'startup promotion', 'start-up promotion'],
    generalKeywords: ['startup', 'start-up', 'start up', 'founder'],
  },
  {
    name: 'Entrepreneurship Promotion / Entrepreneurs Talk Show',
    specificKeywords: ['talk show', 'e-cell', 'ecell', 'entrepreneurship promotion', 'self employment', 'self-employment'],
    generalKeywords: ['entrepreneur', 'msme'],
  },
  { name: 'Independence Day', specificKeywords: ['independence day', 'independent day', '15th august', 'august 15', '15 august'], generalKeywords: [] },
  { name: 'Entrepreneurs Day', specificKeywords: ['entrepreneurs day', 'entrepreneur day', 'entrepreneurship day'], generalKeywords: [] },
  { name: 'National Education Day', specificKeywords: ['education day'], generalKeywords: [] },
  { name: 'National Innovation Day', specificKeywords: ['innovation day'], generalKeywords: [] },
  { name: 'National Science Day', specificKeywords: ['science day'], generalKeywords: [] },
  { name: 'National Energy Conservation Day', specificKeywords: ['energy conservation'], generalKeywords: [] },
  { name: 'National Pollution Control Day', specificKeywords: ['pollution control', 'pollution prevention'], generalKeywords: [] },
  { name: 'National Technology Day', specificKeywords: ['technology day'], generalKeywords: [] },
  { name: 'National Youth Day', specificKeywords: ['youth day'], generalKeywords: [] },
  { name: 'World Creativity & Innovation Day', specificKeywords: ['creativity and innovation day', 'world creativity'], generalKeywords: [] },
  { name: 'Women Day', specificKeywords: ['women day', 'womens day', 'woman day', 'international women'], generalKeywords: [] },
  { name: 'World IPR Day', specificKeywords: ['ipr day', 'ip day', 'intellectual property day'], generalKeywords: [] },
  { name: 'Startup Day', specificKeywords: ['startup day', 'start-up day', 'start up day'], generalKeywords: [] },
  { name: 'World Environment Day', specificKeywords: ['environment day'], generalKeywords: [] },
  { name: 'Field Visit', specificKeywords: ['field visit', 'industrial visit', 'industry visit', 'exposure visit', 'visit'], generalKeywords: [] },
];

const MATCH_ORDER = [
  'World Creativity & Innovation Day', 'World IPR Day', 'Startup Day', 'Entrepreneurs Day', 'National Innovation Day',
  'National Education Day', 'National Science Day', 'National Energy Conservation Day', 'National Pollution Control Day',
  'National Technology Day', 'National Youth Day', 'Women Day', 'World Environment Day', 'Independence Day',
  'Field Visit', 'Angel Investors / Venture Capitalists for Funding of Start-Ups', 'IPR Awareness Sessions',
  'Business Model Canvas / Business Plan Development', 'Design Thinking / Design Development / Prototyping',
  'Ideation / Idea Generation / Problem Solving Techniques', 'Entrepreneurship Promotion / Entrepreneurs Talk Show',
  'Promotion of Start-Ups', 'Innovation Promotion'
];

const WEAK_ORDER = [
  'Promotion of Start-Ups',
  'Entrepreneurship Promotion / Entrepreneurs Talk Show',
  'Ideation / Idea Generation / Problem Solving Techniques',
  'Innovation Promotion'
];

function escapeRegex(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeTitle(t: string): string {
  return ' ' + String(t || '').toLowerCase().replace(/[’'`]/g, '').replace(/&/g, ' and ').replace(/\s+/g, ' ').trim();
}

function createKeywordRegex(kws: string[]): RegExp {
  return new RegExp('[^a-z0-9](' + kws.map(escapeRegex).join('|') + ')', 'i');
}

const SPECIFIC_REGEX_MAP = new Map(
  ACTIVITY_TYPES.filter((t) => t.specificKeywords.length).map((t) => [t.name, createKeywordRegex(t.specificKeywords)])
);

const WEAK_REGEX_MAP = new Map(
  ACTIVITY_TYPES.filter((t) => t.generalKeywords.length).map((t) => [t.name, createKeywordRegex(t.generalKeywords)])
);

export function classifyReportActivityType(title: string): string {
  const norm = normalizeTitle(title);
  for (const name of MATCH_ORDER) {
    const re = SPECIFIC_REGEX_MAP.get(name);
    if (re && re.test(norm)) return name;
  }
  for (const name of WEAK_ORDER) {
    const re = WEAK_REGEX_MAP.get(name);
    if (re && re.test(norm)) return name;
  }
  return 'Other';
}

export interface CategorySummaryRow {
  name: string;
  list: Report[];
  qCounts: number[]; // Q1, Q2, Q3, Q4
  totalCount: number;
  deptCount: number;
}

export function computeCategorySummary(reports: Report[], searchQuery = ''): { rows: CategorySummaryRow[]; totalReports: number } {
  const validReports = reports.filter((r) => r.submission === 'Submitted' && r.verification !== 'Rejected');
  const typeMap = new Map<string, Report[]>();

  ACTIVITY_TYPES.forEach((t) => typeMap.set(t.name, []));
  typeMap.set('Other', []);

  validReports.forEach((r) => {
    const category = classifyReportActivityType(r.title);
    const existing = typeMap.get(category) || [];
    existing.push(r);
    typeMap.set(category, existing);
  });

  const quarters = ['Quarter 1', 'Quarter 2', 'Quarter 3', 'Quarter 4'];

  let rows: CategorySummaryRow[] = [...ACTIVITY_TYPES.map((t) => t.name), 'Other'].map((catName) => {
    const list = typeMap.get(catName) || [];
    const qCounts = quarters.map((q) => list.filter((r) => r.quarter === q).length);
    const totalCount = list.length;
    const deptCount = new Set(list.map((r) => `${r.type}|${r.dept}`)).size;
    return { name: catName, list, qCounts, totalCount, deptCount };
  });

  if (searchQuery.trim()) {
    const qWords = searchQuery.toLowerCase().split(',').map((w) => w.trim()).filter(Boolean);
    if (qWords.length) {
      const qRegex = createKeywordRegex(qWords);
      const customList = validReports.filter((r) => qRegex.test(normalizeTitle(r.title)));
      const qCounts = quarters.map((q) => customList.filter((r) => r.quarter === q).length);
      const customRow: CategorySummaryRow = {
        name: `Filter: "${searchQuery}"`,
        list: customList,
        qCounts,
        totalCount: customList.length,
        deptCount: new Set(customList.map((r) => `${r.type}|${r.dept}`)).size,
      };
      rows = [customRow, ...rows];
    }
  }

  return { rows, totalReports: validReports.length };
}
