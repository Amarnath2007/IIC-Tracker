import type { Report } from '@/types';

export interface CalendarActivity {
  title: string;
  level: string;
}

export interface CelebrationDay {
  date: string;
  name: string;
  quarter: string;
  displayDate?: string;
}

export interface NirfSubComponent {
  code: string;
  title: string;
  marks: number;
  description: string;
}

export interface NirfParameter {
  code: string;
  name: string;
  weight: number;
  components: NirfSubComponent[];
}

export interface NispActivity {
  code: string;
  number: number;
  title: string;
}

export interface RndActivity {
  code: string;
  subTheme: string;
  title: string;
  description: string;
  duration: string;
}

export interface FrameworkOption {
  value: string;
  label: string;
  code?: string;
  title: string;
  group: string;
  category: 'calendar' | 'celebration' | 'nirf' | 'nisp' | 'rnd' | 'other';
  detail?: string;
}

// ==========================================
// A. IIC Calendar Activities (4 Quarters x 6)
// ==========================================
export const IIC_CALENDAR: Record<string, { thrust: string; items: CalendarActivity[] }> = {
  'Quarter 1': {
    thrust: 'Inspiration, Motivation and Ideation',
    items: [
      { title: 'Workshop on Problem Solving and Ideation', level: '1 or 2' },
      { title: 'My Story / Motivational Expert Session by Successful Innovators & Entrepreneurs', level: '1 or 2' },
      { title: 'Workshop on AI Tools and Emerging Technologies for Innovators and Entrepreneurs', level: '1 or 2' },
      { title: 'IPR Basics for Innovators & Entrepreneurs', level: '1 or 2' },
      { title: 'Field Visit on Identifying Problems and Session on Achieving Problem–Solution Fit', level: '3 or 4' },
      { title: 'Inter/Intra Institutional Hackathon / Idea Challenge and Demo Day / Idea Showcase', level: '3 or 4' },
    ],
  },
  'Quarter 2': {
    thrust: 'Validation and Concept Development',
    items: [
      { title: 'Workshop on Design Thinking, Critical Thinking, Innovation Design and Rapid Prototyping', level: '1 or 2' },
      { title: 'Innovation & Entrepreneurship Outreach Program in Schools', level: '1 or 2' },
      { title: 'Session on Technology Readiness Level (TRL), MRL, IRL', level: '1 or 2' },
      { title: 'Workshop: Marketing Research and Marketing Strategies for Innovators, Entrepreneurs & Start-ups', level: '1 or 2' },
      { title: 'Field/Exposure Visit to Pre-incubation Units (AICTE Idea Lab, Fab Lab, MSME clusters)', level: '3 or 4' },
      { title: 'Inter/Intra Institutional Innovation Competition / Hackathon and Exhibition of Innovations / Prototypes', level: '3 or 4' },
    ],
  },
  'Quarter 3': {
    thrust: 'Prototype, Design and Business Model Development',
    items: [
      { title: 'Workshop on Product–Market Fit; Prototype / Process Design and MVP Development', level: '1 or 2' },
      { title: 'Session/Workshop on Business Model Canvas (BMC) & Business Model Fit', level: '1 or 2' },
      { title: 'Field/Exposure Visit to Incubation Units / Patent Facilitation / Tech Transfer Centres', level: '3 or 4' },
      { title: 'Session on Start-up Legal & Ethical Steps', level: '1 or 2' },
      { title: 'Workshop on Raising Capital and Finance Management for Start-ups', level: '1 or 2' },
      { title: 'Inter/Intra Institutional B-Plan Competition, Demonstration of Business Plans & Mentor Linkages', level: '3 or 4' },
    ],
  },
  'Quarter 4': {
    thrust: 'Start-up Ecosystem and Scale Up',
    items: [
      { title: 'Workshop on Prototype Validation, Value Proposition, Business Model Fit and Lean Start-up & MVP', level: '1 or 2' },
      { title: 'Workshop on Angel Investment / VC Funding Opportunities, Fundraising & Investor Pitch Preparation', level: '1 or 2' },
      { title: 'Session on Accelerators / Incubation Opportunities', level: '1 or 2' },
      { title: 'Panel Discussion with Regional / National Start-up Ecosystem Enablers', level: '1 or 2' },
      { title: 'Workshop: IP Management for Start-ups, IP Commercialization and Tech-Transfer', level: '3 or 4' },
      { title: 'Inter/Intra Institutional Start-up Competition, Demonstration of Start-ups & Mentor Linkages', level: '3 or 4' },
    ],
  },
};

// ==========================================
// B. IIC Important Day Celebrations (16 Days)
// ==========================================
export const CELEBRATION_DAYS: CelebrationDay[] = [
  // Quarter 1
  { date: '10-15', name: "Institution's Innovation Day (Dr APJ Abdul Kalam's birth anniversary)", quarter: 'Quarter 1', displayDate: '15 Oct' },
  { date: '11-09', name: 'National Entrepreneurship Day', quarter: 'Quarter 1', displayDate: '9 Nov' },
  { date: '11-11', name: 'National Education Day', quarter: 'Quarter 1', displayDate: '11 Nov' },
  // Quarter 2
  { date: '12-02', name: 'National Pollution Control Day', quarter: 'Quarter 2', displayDate: '2 Dec' },
  { date: '12-14', name: 'National Energy Conservation Day', quarter: 'Quarter 2', displayDate: '14 Dec' },
  { date: '01-12', name: 'National Youth Day', quarter: 'Quarter 2', displayDate: '12 Jan' },
  { date: '01-16', name: 'National Startup Day', quarter: 'Quarter 2', displayDate: '16 Jan' },
  { date: '02-28', name: 'National Science Day', quarter: 'Quarter 2', displayDate: '28 Feb' },
  // Quarter 3
  { date: '03-08', name: "International Women's Day", quarter: 'Quarter 3', displayDate: '8 Mar' },
  { date: '04-21', name: 'World Creativity and Innovation Day', quarter: 'Quarter 3', displayDate: '21 Apr' },
  { date: '04-26', name: 'World Intellectual Property Day', quarter: 'Quarter 3', displayDate: '26 Apr' },
  { date: '05-11', name: 'National Technology Day', quarter: 'Quarter 3', displayDate: '11 May' },
  // Quarter 4
  { date: '06-05', name: 'World Environment Day', quarter: 'Quarter 4', displayDate: '5 Jun' },
  { date: '07-29', name: 'Anniversary of National Education Policy (NEP) 2020', quarter: 'Quarter 4', displayDate: '29 Jul' },
  { date: '08-15', name: 'Independence Day', quarter: 'Quarter 4', displayDate: '15 Aug' },
  { date: '08-21', name: 'World Entrepreneurs Day', quarter: 'Quarter 4', displayDate: '21 Aug' },
];

// ==========================================
// C. NIRF Innovation Parameters & Subcomponents
// ==========================================
export const NIRF_PARAMETERS_DETAIL: NirfParameter[] = [
  {
    code: 'FSI',
    name: 'Financial Support for Innovation',
    weight: 0.25,
    components: [
      { code: 'FSI.SU', title: 'Ventures / start-ups recognised by DPIIT / Startup India (SU)', marks: 20, description: 'No. recognised in the previous 3 years' },
      { code: 'FSI.VCI', title: 'Ventures / start-ups that received VC investment (VCI)', marks: 20, description: 'Average VC investment ÷ no. of start-ups funded (3 yrs)' },
      { code: 'FSI.SF', title: 'Seed funding received from Government organisations (SF)', marks: 20, description: 'Average seed funding ÷ no. of start-ups funded (3 yrs)' },
      { code: 'FSI.FDII', title: 'FDI investment in ventures / start-ups (FDII)', marks: 20, description: 'Average FDI ÷ no. of start-ups with FDI (3 yrs)' },
      { code: 'FSI.IG', title: 'Innovation grant received from Government organisations (IG)', marks: 20, description: 'Average innovation grant received (3 yrs)' },
    ],
  },
  {
    code: 'IA',
    name: 'Innovation Achievements',
    weight: 0.15,
    components: [
      { code: 'IA.ITRL', title: 'Innovations at various Technology Readiness Levels (ITRL)', marks: 40, description: 'No. of innovations at TRL stages' },
      { code: 'IA.NVS', title: 'Ventures / start-ups with a turnover of ₹50 lakh (NVS)', marks: 40, description: 'Ventures at ₹50 lakh turnover ÷ total ventures' },
      { code: 'IA.AFF', title: 'Alumni founders of Forbes / Fortune 500 companies (AFF)', marks: 20, description: 'No. of such alumni founders' },
    ],
  },
  {
    code: 'RIO',
    name: 'Research and Innovation Output in SCI',
    weight: 0.30,
    components: [
      { code: 'RIO.PU', title: 'Publications in SCI (PU)', marks: 25, description: 'Weighted publications ÷ faculty (FSR 1:15)' },
      { code: 'RIO.CI', title: 'Quality of publications in SCI – citations (CI)', marks: 25, description: 'Citation count (3 yrs) ÷ faculty' },
      { code: 'RIO.IPP', title: 'Patents published (IPR – IPP)', marks: 15, description: 'No. published in the previous 3 years' },
      { code: 'RIO.IPG', title: 'Patents granted (IPR – IPG)', marks: 25, description: 'No. granted in the previous 3 years' },
      { code: 'RIO.PCTT', title: 'Patent commercialisation & technology transfer (PCTT)', marks: 10, description: 'No. commercialised / transferred (3 yrs)' },
    ],
  },
  {
    code: 'PII',
    name: 'Pre-Incubation and Incubation',
    weight: 0.10,
    components: [
      { code: 'PII.PI', title: 'Pre-incubation: expenditure and participations (PI)', marks: 30, description: 'Average pre-incubation spend ÷ no. of participations (3 yrs)' },
      { code: 'PII.IE', title: 'Incubation expenditure (IIE – IE)', marks: 15, description: 'Average incubation expenditure (3 yrs)' },
      { code: 'PII.II', title: 'Incubation income (IIE – II)', marks: 15, description: 'Average income from incubation (3 yrs)' },
      { code: 'PII.FDP', title: 'FDPs in Innovation, Entrepreneurship and IPR (FDP)', marks: 20, description: 'No. of FDPs in the previous 3 years' },
      { code: 'PII.CCI', title: 'Credit courses in Innovation offered (CCI)', marks: 20, description: 'No. of credit courses in the previous 3 years' },
    ],
  },
  {
    code: 'AIE',
    name: 'Adoption of I&E Policy in HEIs',
    weight: 0.10,
    components: [
      { code: 'AIE.NISP', title: 'Registered on the NISP portal for I&E policy adoption (NISP)', marks: 20, description: 'Registration on the NISP portal' },
      { code: 'AIE.IIC', title: "Annual performance of the Institution's Innovation Council (IICs)", marks: 30, description: 'IIC star rating / score for the year' },
      { code: 'AIE.KAPILA', title: 'Participation in the KAPILA portal (KAPILA)', marks: 20, description: 'IP applications / awareness via KAPILA' },
      { code: 'AIE.SIH', title: 'Participation in Smart India Hackathon (SIH)', marks: 30, description: 'Teams registered / shortlisted / winners' },
    ],
  },
  {
    code: 'PR',
    name: 'Perception',
    weight: 0.10,
    components: [
      { code: 'PR.PR', title: 'Peer perception: academic peers and employers (PR)', marks: 100, description: 'NIRF survey; build visibility with peers and employers' },
    ],
  },
];

// Retained for backward compatibility
export const NIRF_PARAMETERS = NIRF_PARAMETERS_DETAIL.map((p) => ({
  code: p.code,
  name: p.name,
  weight: p.weight,
}));

// ==========================================
// D. NISP Activities (N1 to N10)
// ==========================================
export const NISP_ACTIVITIES: NispActivity[] = [
  { code: 'N1', number: 1, title: 'Registered on the NISP portal (nisp.mic.gov.in)' },
  { code: 'N2', number: 2, title: 'I&E policy formulated and approved by the Governing Body' },
  { code: 'N3', number: 3, title: 'Policy implemented and implementation details uploaded on the NISP portal' },
  { code: 'N4', number: 4, title: "Strategy and governance: I&E in the institution's vision and mission; dedicated I&E budget (at least 1% of the total budget)" },
  { code: 'N5', number: 5, title: 'Pre-incubation and incubation support available to students and faculty' },
  { code: 'N6', number: 6, title: 'IP ownership and revenue-sharing norms for innovations and technologies developed at the institution' },
  { code: 'N7', number: 7, title: 'Norms for faculty and student start-ups (leave / semester break, equity, credits for start-up work)' },
  { code: 'N8', number: 8, title: 'Pedagogy and learning: credit / elective courses on innovation and entrepreneurship' },
  { code: 'N9', number: 9, title: 'Collaboration, co-creation and knowledge exchange with industry and ecosystem partners' },
  { code: 'N10', number: 10, title: 'Annual entrepreneurial impact assessment of I&E activities' },
];

// ==========================================
// E. Prescribed R&D Activities (R1 to R18 across 7 sub-themes)
// ==========================================
export const RND_ACTIVITIES: RndActivity[] = [
  {
    code: 'R1',
    subTheme: 'R&D Awareness and Capacity Building',
    title: 'Faculty & Student R&D Orientation Program',
    description: 'Workshops or seminars introducing R&D processes, research ethics, funding sources and global best practices',
    duration: 'Half/Full day',
  },
  {
    code: 'R2',
    subTheme: 'R&D Awareness and Capacity Building',
    title: 'Annual Research Conclave/Symposium',
    description: 'Showcase ongoing and completed research projects across departments and facilitate knowledge exchange',
    duration: 'Half/Full day',
  },
  {
    code: 'R3',
    subTheme: 'R&D Awareness and Capacity Building',
    title: 'Training on Technology Readiness Level (TRL) and Manufacturing Readiness Level (MRL)',
    description: 'Training on TRL & MRL for researchers and inventors & ISO certification procedures',
    duration: 'Half/Full day',
  },
  {
    code: 'R4',
    subTheme: 'R&D Awareness and Capacity Building',
    title: 'Training on Technology Commercialisation, Licensing and Transfer Practices & Strategy',
    description: 'Training for researchers and inventors',
    duration: 'Half/Full day',
  },
  {
    code: 'R5',
    subTheme: 'Cross Disciplinary Thematic Research and Output Enhancement',
    title: 'Thematic Research based Hackathon/Ideathon in Campus',
    description: 'Cross-disciplinary hackathons on nationally and industrially relevant problems',
    duration: 'Half/Full day',
  },
  {
    code: 'R6',
    subTheme: 'Cross Disciplinary Thematic Research and Output Enhancement',
    title: 'Sponsored/Seed Grant Proposal Writing Workshops',
    description: 'Guidance and support for preparing and submitting research proposals to funding agencies',
    duration: 'Half/Full day',
  },
  {
    code: 'R7',
    subTheme: 'Intellectual Property (IP) Generation and Commercialization',
    title: 'IP Awareness and Patent Filing Workshops',
    description: 'Training on patents, copyrights, trademarks and research publication ethics, including step-by-step IP filing',
    duration: 'Half/Full day',
  },
  {
    code: 'R8',
    subTheme: 'Intellectual Property (IP) Generation and Commercialization',
    title: 'Innovation to Commercialization Boot camps',
    description: 'Boot camps guiding researchers from lab to market, nurturing entrepreneurial mindsets',
    duration: 'Half/Full day',
  },
  {
    code: 'R9',
    subTheme: 'Promotion of Deep-Tech based Research & Innovation',
    title: 'Deep-Tech Innovation Challenge',
    description: 'Proposals for emerging technology solutions (AI, robotics, clean tech, IoT, biotech, etc.), seed grants and incubation support',
    duration: 'Half/Full day',
  },
  {
    code: 'R10',
    subTheme: 'Promotion of Deep-Tech based Research & Innovation',
    title: 'Prototype Development & Validation Clinic',
    description: 'Clinics for converting ideas into working prototypes and technical validation with experts',
    duration: 'Half/Full day',
  },
  {
    code: 'R11',
    subTheme: 'Strengthening the Industry-Academia for R&D Collaboration',
    title: 'Industry R&D Roundtables/Meetups',
    description: 'Meetings with industry partners on research collaboration, consultancy and internships',
    duration: 'Half/Full day',
  },
  {
    code: 'R12',
    subTheme: 'Strengthening the Industry-Academia for R&D Collaboration',
    title: 'Problem Statement Database & Collaborative Research Projects',
    description: 'Database of real-world industry problems; collaborative research projects with students and faculty',
    duration: 'Half/Full day',
  },
  {
    code: 'R13',
    subTheme: 'Research Publication and Dissemination',
    title: 'Research Paper Writing and Journal Publication Support Workshops',
    description: 'Expert-led training on scientific writing, selecting journals, peer review and avoiding predatory publications',
    duration: 'Half/Full day',
  },
  {
    code: 'R14',
    subTheme: 'Research Publication and Dissemination',
    title: 'Publish of Annual R&D Newsletter or Research Digest',
    description: 'Digital/print newsletter on research achievements, collaborations, IP filings and success stories',
    duration: 'Published Newsletter',
  },
  {
    code: 'R15',
    subTheme: 'Synergizing & Synchronization of R&D Facilities at Intra & Inter Institutional',
    title: 'Departmental R&D Facility Mapping and Resource Sharing Policy',
    description: 'Survey and document R&D infrastructure, equipment and expertise; promote shared use',
    duration: 'Policy Document',
  },
  {
    code: 'R16',
    subTheme: 'Synergizing & Synchronization of R&D Facilities at Intra & Inter Institutional',
    title: 'Making Centralized Research Equipment Portal and Access to Facilities',
    description: 'Online portal of available instruments/facilities and booking procedures',
    duration: 'Online Portal with Equipment List and Service',
  },
  {
    code: 'R17',
    subTheme: 'Monitoring, Evaluation, and Recognition of Research',
    title: 'Regular R&D Review Meetings and Progress Tracking',
    description: 'Monthly/quarterly review meetings to monitor ongoing projects and resolve bottlenecks',
    duration: 'Review Meetings',
  },
  {
    code: 'R18',
    subTheme: 'Monitoring, Evaluation, and Recognition of Research',
    title: 'Celebrate an Annual Research Awards and Recognition Ceremony',
    description: 'Awards for outstanding research papers, patents, impactful projects and collaborative efforts',
    duration: 'Half/Full day',
  },
];

// ==========================================
// Key Builders & Parsers
// ==========================================
export const calKey = (quarter: string, index: number): string => `cal|${quarter}|${index + 1}`;
export const dayKey = (date: string): string => `day|${date}`;
export const nirfKey = (code: string): string => `nirf|${code}`;
export const nispKey = (code: string): string => `nisp|${code}`;
export const rndKey = (code: string): string => `rnd|${code}`;

export const OTHER_ACTIVITY_VALUE = 'other';
export const OTHER_ACTIVITY_LABEL = 'Other activity (not in the IIC calendar, NIRF, NISP or R&D list)';

// Fast lookup helper for NIRF component
export function findNirfComponent(code: string): { param: NirfParameter; comp: NirfSubComponent } | null {
  for (const p of NIRF_PARAMETERS_DETAIL) {
    const c = p.components.find((x) => x.code === code);
    if (c) return { param: p, comp: c };
  }
  return null;
}

// ==========================================
// Options Generator for Submission Dropdown
// ==========================================
export function getFrameworkOptionsForQuarter(quarter?: string): FrameworkOption[] {
  const options: FrameworkOption[] = [];

  // 1. IIC Calendar Activities (if quarter specified, show that quarter's items; if not, show all quarters)
  const quartersToInclude = quarter && IIC_CALENDAR[quarter]
    ? [quarter]
    : Object.keys(IIC_CALENDAR);

  quartersToInclude.forEach((q) => {
    const qData = IIC_CALENDAR[q];
    if (qData) {
      const qShort = q.replace('Quarter ', 'Q');
      qData.items.forEach((item, idx) => {
        const code = `${qShort}.${idx + 1}`;
        options.push({
          value: calKey(q, idx),
          code,
          title: item.title,
          label: `${code} · ${item.title} (Level ${item.level})`,
          group: `IIC Calendar – ${q} (Mandatory: ${qData.thrust})`,
          category: 'calendar',
          detail: `Level ${item.level} · ${qData.thrust}`,
        });
      });
    }
  });

  // 2. IIC Important Day Celebrations (filtered by quarter if specified)
  const daysToInclude = quarter
    ? CELEBRATION_DAYS.filter((d) => d.quarter === quarter)
    : CELEBRATION_DAYS;

  if (daysToInclude.length > 0) {
    const groupName = quarter
      ? `IIC Important Day Celebrations – ${quarter}`
      : 'IIC Important Day Celebrations';
    daysToInclude.forEach((day) => {
      const code = day.displayDate || day.date;
      options.push({
        value: dayKey(day.date),
        code,
        title: day.name,
        label: `${code} · ${day.name}`,
        group: groupName,
        category: 'celebration',
        detail: `Celebration · ${day.quarter}`,
      });
    });
  }

  // 3. NIRF Innovation Parameters (Always visible and accessible)
  NIRF_PARAMETERS_DETAIL.forEach((param) => {
    const groupName = `NIRF Innovation – ${param.code}: ${param.name}`;
    param.components.forEach((comp) => {
      options.push({
        value: nirfKey(comp.code),
        code: comp.code,
        title: comp.title,
        label: `${comp.code} · ${comp.title}`,
        group: groupName,
        category: 'nirf',
        detail: `${comp.marks} marks · ${comp.description}`,
      });
    });
  });

  // 4. NISP Activities (Always visible and accessible)
  const nispGroup = 'NISP – National Innovation and Start-up Policy';
  NISP_ACTIVITIES.forEach((item) => {
    const code = `NISP ${item.number}`;
    options.push({
      value: nispKey(item.code),
      code,
      title: item.title,
      label: `${code} · ${item.title}`,
      group: nispGroup,
      category: 'nisp',
      detail: 'Policy Action Item',
    });
  });

  // 5. Prescribed R&D Activities by Sub-theme (Always visible and accessible)
  const rndThemes = Array.from(new Set(RND_ACTIVITIES.map((r) => r.subTheme)));
  rndThemes.forEach((theme) => {
    const groupName = `Prescribed R&D Activities – ${theme}`;
    const items = RND_ACTIVITIES.filter((r) => r.subTheme === theme);
    items.forEach((r) => {
      const code = `R&D ${r.code.slice(1)}`;
      options.push({
        value: rndKey(r.code),
        code,
        title: r.title,
        label: `${code} · ${r.title} (${r.duration})`,
        group: groupName,
        category: 'rnd',
        detail: `${r.duration} · ${r.description}`,
      });
    });
  });

  // 6. Other / Self-Driven Activities
  options.push({
    value: OTHER_ACTIVITY_VALUE,
    code: 'Other',
    title: OTHER_ACTIVITY_LABEL,
    label: OTHER_ACTIVITY_LABEL,
    group: 'Other Activities',
    category: 'other',
    detail: 'Self-driven or department specific activity not listed above',
  });

  return options;
}

// ==========================================
// Framework Label Formatter (Database & UI)
// ==========================================
export function getFrameworkLabel(val?: string): string {
  if (!val) return '—';
  if (val === OTHER_ACTIVITY_VALUE || val === 'Self-Driven / Department Activity') {
    return 'Other Activity (Self-Driven / Non-listed)';
  }

  // Key format: cal|Quarter X|Y
  if (val.startsWith('cal|')) {
    const parts = val.split('|');
    const q = parts[1];
    const idx = parseInt(parts[2], 10) - 1;
    const qData = IIC_CALENDAR[q];
    if (qData && qData.items[idx]) {
      const qShort = q.replace('Quarter ', 'Q');
      return `IIC Calendar ${qShort}.${idx + 1}: ${qData.items[idx].title}`;
    }
  }

  // Key format: day|MM-DD
  if (val.startsWith('day|')) {
    const parts = val.split('|');
    const date = parts[1];
    const day = CELEBRATION_DAYS.find((d) => d.date === date);
    if (day) {
      return `Celebration (${day.displayDate || day.date}): ${day.name}`;
    }
  }

  // Key format: nirf|CODE
  if (val.startsWith('nirf|')) {
    const code = val.split('|')[1];
    const found = findNirfComponent(code);
    if (found) {
      return `NIRF Innovation ${found.param.code} (${code}): ${found.comp.title}`;
    }
  }

  // Key format: nisp|CODE
  if (val.startsWith('nisp|')) {
    const code = val.split('|')[1];
    const n = NISP_ACTIVITIES.find((x) => x.code === code);
    if (n) {
      return `NISP ${n.number}: ${n.title}`;
    }
  }

  // Key format: rnd|CODE
  if (val.startsWith('rnd|')) {
    const code = val.split('|')[1];
    const r = RND_ACTIVITIES.find((x) => x.code === code);
    if (r) {
      return `R&D Activity ${r.code}: ${r.title}`;
    }
  }

  // Legacy fallback: if val is an exact calendar title or celebration name, format gracefully
  for (const q of Object.keys(IIC_CALENDAR)) {
    const foundIdx = IIC_CALENDAR[q].items.findIndex((item) => item.title.toLowerCase() === val.toLowerCase());
    if (foundIdx >= 0) {
      const qShort = q.replace('Quarter ', 'Q');
      return `IIC Calendar ${qShort}.${foundIdx + 1}: ${IIC_CALENDAR[q].items[foundIdx].title}`;
    }
  }
  const dayMatch = CELEBRATION_DAYS.find((d) => d.name.toLowerCase() === val.toLowerCase());
  if (dayMatch) {
    return `Celebration (${dayMatch.displayDate || dayMatch.date}): ${dayMatch.name}`;
  }

  return val;
}

// ==========================================
// Policy Classification (IPR, Startup, Innovation, Entrepreneurship, etc.)
// ==========================================
export function getPolicyClassification(report: Report): string {
  const t = (report.title || '').toLowerCase();
  const rawAct = (report.iic_activity || '').toLowerCase();
  const resolvedAct = getFrameworkLabel(report.iic_activity).toLowerCase();
  const act = `${rawAct} ${resolvedAct}`;

  const tags: string[] = [];
  if (/ipr|patent|copyright|trademark|kapila|rio\.ip/.test(t) || /ipr|patent|copyright|trademark|kapila|rio\.ip/.test(act)) {
    tags.push('IPR');
  }
  if (/startup|start-up|founder|incubat|seed|venture|fsi\.|pii\./.test(t) || /startup|start-up|founder|incubat|seed|venture|fsi\.|pii\./.test(act)) {
    tags.push('Start-up / Incubation');
  }
  if (/innovat|ideat|hackathon|prototype|poc|trl|mrl|deep-?tech|ia\.itrl/.test(t) || /innovat|ideat|hackathon|prototype|poc|trl|mrl|deep-?tech|ia\.itrl/.test(act)) {
    tags.push('Innovation');
  }
  if (/entrepreneur|b-plan|bmc|business model|raising capital|angel|pitch/.test(t) || /entrepreneur|b-plan|bmc|business model|raising capital|angel|pitch/.test(act)) {
    tags.push('Entrepreneurship');
  }
  if (/r&d|research|publication|journal|scopus|sci|newsletter|conclave|symposium|rio\.pu|rio\.ci/.test(t) || /r&d|research|publication|journal|scopus|sci|newsletter|conclave|symposium|rio\.pu|rio\.ci/.test(act)) {
    tags.push('R&D / Research');
  }
  if (/nisp|i&e policy|policy/.test(t) || /nisp|i&e policy|policy/.test(act)) {
    tags.push('NISP');
  }

  return tags.length ? tags.join(', ') : 'IIC General';
}

export function matchesPolicyFilter(report: Report, filter?: string): boolean {
  if (!filter) return true;
  const policy = getPolicyClassification(report).toLowerCase();
  return policy.includes(filter.toLowerCase());
}
