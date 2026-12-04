import { PDFDocument } from 'pdf-lib';
import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  TextRun,
} from 'docx';

export type CvPaperSize = 'a4' | 'letter';
export type CvFontScale = 'compact' | 'standard' | 'spacious';

export type CvTemplateCategory =
  | 'Executive'
  | 'Modern'
  | 'Minimal & ATS'
  | 'Creative'
  | 'Technical'
  | 'Academic';

export type CvLayoutKind =
  | 'single-column'
  | 'left-sidebar'
  | 'right-sidebar'
  | 'top-banner'
  | 'dark-header'
  | 'two-column-split'
  | 'minimal-editorial'
  | 'timeline'
  | 'grid-header'
  | 'bordered-classic';

export type CvSkillDisplay = 'bar' | 'dots' | 'tags' | 'list';

export type CvSectionKey =
  | 'summary'
  | 'experience'
  | 'education'
  | 'skills'
  | 'projects'
  | 'certifications'
  | 'languages'
  | 'awards'
  | 'references';

export type CvTemplateId =
  | 'executive-navy'
  | 'obsidian-gold'
  | 'wall-street'
  | 'boardroom-slate'
  | 'nordic-sidebar'
  | 'cobalt-banner'
  | 'emerald-split'
  | 'metro-right'
  | 'swiss-grid'
  | 'harvard-classic'
  | 'monochrome-line'
  | 'paper-editorial'
  | 'atelier-coral'
  | 'indigo-asymmetric'
  | 'sage-portfolio'
  | 'terminal-dev'
  | 'silicon-compact'
  | 'blueprint-eng'
  | 'cambridge-cv'
  | 'medical-scholar';

export interface CvTemplateSpec {
  id: CvTemplateId;
  name: string;
  category: CvTemplateCategory;
  description: string;
  layout: CvLayoutKind;
  primaryColor: string;
  accentColor: string;
  surfaceTint: string;
  sidebarDark?: boolean;
  headingFont: string;
  bodyFont: string;
  skillDisplay: CvSkillDisplay;
  atsFriendly?: boolean;
  photoShape: 'circle' | 'rounded' | 'square';
  centeredHeader?: boolean;
  uppercaseHeadings?: boolean;
  sectionRuleStyle: 'underline' | 'accent-short' | 'double' | 'band' | 'none';
}

export interface CvPersonalInfo {
  fullName: string;
  jobTitle: string;
  email: string;
  phone: string;
  location: string;
  website: string;
  linkedin: string;
  github: string;
  photoUrl: string;
  summary: string;
}

export interface CvExperienceItem {
  id: string;
  role: string;
  company: string;
  location: string;
  startDate: string;
  endDate: string;
  current: boolean;
  bullets: string[];
}

export interface CvEducationItem {
  id: string;
  degree: string;
  institution: string;
  location: string;
  startDate: string;
  endDate: string;
  gpa: string;
  details: string;
}

export interface CvSkillItem {
  id: string;
  name: string;
  category: string;
  level: 1 | 2 | 3 | 4 | 5;
}

export interface CvProjectItem {
  id: string;
  name: string;
  role: string;
  period: string;
  link: string;
  tech: string;
  description: string;
}

export interface CvCertificationItem {
  id: string;
  name: string;
  issuer: string;
  year: string;
}

export interface CvLanguageItem {
  id: string;
  name: string;
  proficiency: string;
}

export interface CvAwardItem {
  id: string;
  title: string;
  issuer: string;
  year: string;
}

export interface CvReferenceItem {
  id: string;
  name: string;
  title: string;
  company: string;
  contact: string;
}

export interface CvData {
  templateId: CvTemplateId;
  primaryColor: string;
  accentColor: string;
  paperSize: CvPaperSize;
  fontScale: CvFontScale;
  showPhoto: boolean;
  showSkillLevels: boolean;
  sectionOrder: CvSectionKey[];
  showSections: Record<CvSectionKey, boolean>;
  sectionTitles: Record<CvSectionKey, string>;
  personal: CvPersonalInfo;
  experience: CvExperienceItem[];
  education: CvEducationItem[];
  skills: CvSkillItem[];
  projects: CvProjectItem[];
  certifications: CvCertificationItem[];
  languages: CvLanguageItem[];
  awards: CvAwardItem[];
  references: CvReferenceItem[];
}

export const CV_TEMPLATE_CATEGORIES: Array<'All' | CvTemplateCategory> = [
  'All',
  'Executive',
  'Modern',
  'Minimal & ATS',
  'Creative',
  'Technical',
  'Academic',
];

export const DEFAULT_SECTION_ORDER: CvSectionKey[] = [
  'summary',
  'experience',
  'education',
  'skills',
  'projects',
  'certifications',
  'languages',
  'awards',
  'references',
];

export const DEFAULT_SECTION_TITLES: Record<CvSectionKey, string> = {
  summary: 'Professional Summary',
  experience: 'Work Experience',
  education: 'Education',
  skills: 'Core Skills',
  projects: 'Key Projects',
  certifications: 'Certifications',
  languages: 'Languages',
  awards: 'Honors & Awards',
  references: 'References',
};

export const CV_COLOR_PALETTES: Array<{ name: string; primary: string; accent: string }> = [
  { name: 'Oxford Navy', primary: '#0F2942', accent: '#C59B27' },
  { name: 'Cobalt Sky', primary: '#1D4ED8', accent: '#06B6D4' },
  { name: 'Obsidian Gold', primary: '#14181F', accent: '#D4AF37' },
  { name: 'Emerald Mint', primary: '#047857', accent: '#10B981' },
  { name: 'Slate Teal', primary: '#1E293B', accent: '#0D9488' },
  { name: 'Atelier Rose', primary: '#9F1239', accent: '#FB7185' },
  { name: 'Indigo Violet', primary: '#3730A3', accent: '#818CF8' },
  { name: 'Cambridge Crimson', primary: '#6B1220', accent: '#B45309' },
  { name: 'Forest Sage', primary: '#365314', accent: '#65A30D' },
  { name: 'Graphite Mono', primary: '#111827', accent: '#4B5563' },
  { name: 'Terracotta Ink', primary: '#292524', accent: '#C2410C' },
  { name: 'Blueprint Cyan', primary: '#0C4A6E', accent: '#0284C7' },
];

export const CV_TEMPLATES: CvTemplateSpec[] = [
  // ── Executive (4) ──────────────────────────────────────────────────────────
  {
    id: 'executive-navy',
    name: 'Oxford Navy',
    category: 'Executive',
    description: 'Commanding navy header banner with gold rule and editorial serif display.',
    layout: 'top-banner',
    primaryColor: '#0F2942',
    accentColor: '#C59B27',
    surfaceTint: '#F4F6F9',
    headingFont: '"Playfair Display", Georgia, serif',
    bodyFont: '"DM Sans", system-ui, sans-serif',
    skillDisplay: 'bar',
    photoShape: 'rounded',
    uppercaseHeadings: true,
    sectionRuleStyle: 'accent-short',
  },
  {
    id: 'obsidian-gold',
    name: 'Obsidian Gold',
    category: 'Executive',
    description: 'High-contrast charcoal masthead accented with metallic champagne gold.',
    layout: 'dark-header',
    primaryColor: '#14181F',
    accentColor: '#D4AF37',
    surfaceTint: '#F8F7F4',
    headingFont: '"Playfair Display", Georgia, serif',
    bodyFont: '"Plus Jakarta Sans", system-ui, sans-serif',
    skillDisplay: 'dots',
    photoShape: 'circle',
    uppercaseHeadings: true,
    sectionRuleStyle: 'underline',
  },
  {
    id: 'wall-street',
    name: 'Wall Street Serif',
    category: 'Executive',
    description: 'Classic framed leadership resume crafted for finance, law, and advisory.',
    layout: 'bordered-classic',
    primaryColor: '#1E293B',
    accentColor: '#475569',
    surfaceTint: '#FFFFFF',
    headingFont: '"Merriweather", Georgia, serif',
    bodyFont: '"Merriweather", Georgia, serif',
    skillDisplay: 'list',
    atsFriendly: true,
    photoShape: 'square',
    centeredHeader: true,
    uppercaseHeadings: true,
    sectionRuleStyle: 'double',
  },
  {
    id: 'boardroom-slate',
    name: 'Boardroom Slate',
    category: 'Executive',
    description: 'Structured dark slate sidebar paired with spacious achievement history.',
    layout: 'left-sidebar',
    primaryColor: '#1E293B',
    accentColor: '#0D9488',
    surfaceTint: '#F1F5F9',
    sidebarDark: true,
    headingFont: '"Montserrat", system-ui, sans-serif',
    bodyFont: '"DM Sans", system-ui, sans-serif',
    skillDisplay: 'bar',
    photoShape: 'circle',
    uppercaseHeadings: true,
    sectionRuleStyle: 'accent-short',
  },

  // ── Modern (4) ─────────────────────────────────────────────────────────────
  {
    id: 'nordic-sidebar',
    name: 'Nordic Sidebar',
    category: 'Modern',
    description: 'Airy Scandinavian left rail with cobalt accents and crisp hierarchy.',
    layout: 'left-sidebar',
    primaryColor: '#1D4ED8',
    accentColor: '#0EA5E9',
    surfaceTint: '#EFF6FF',
    sidebarDark: false,
    headingFont: '"Plus Jakarta Sans", system-ui, sans-serif',
    bodyFont: '"DM Sans", system-ui, sans-serif',
    skillDisplay: 'bar',
    photoShape: 'circle',
    uppercaseHeadings: true,
    sectionRuleStyle: 'underline',
  },
  {
    id: 'cobalt-banner',
    name: 'Cobalt Banner',
    category: 'Modern',
    description: 'Vibrant cobalt top ribbon with balanced two-column skill & experience flow.',
    layout: 'top-banner',
    primaryColor: '#2563EB',
    accentColor: '#06B6D4',
    surfaceTint: '#F0F9FF',
    headingFont: '"Montserrat", system-ui, sans-serif',
    bodyFont: '"Plus Jakarta Sans", system-ui, sans-serif',
    skillDisplay: 'tags',
    photoShape: 'circle',
    uppercaseHeadings: true,
    sectionRuleStyle: 'band',
  },
  {
    id: 'emerald-split',
    name: 'Emerald Split',
    category: 'Modern',
    description: 'Clean split-column layout balancing deep work history and quick facts.',
    layout: 'two-column-split',
    primaryColor: '#047857',
    accentColor: '#10B981',
    surfaceTint: '#ECFDF5',
    headingFont: '"Plus Jakarta Sans", system-ui, sans-serif',
    bodyFont: '"DM Sans", system-ui, sans-serif',
    skillDisplay: 'dots',
    photoShape: 'rounded',
    uppercaseHeadings: true,
    sectionRuleStyle: 'accent-short',
  },
  {
    id: 'metro-right',
    name: 'Metro Right Rail',
    category: 'Modern',
    description: 'Editorial right-side details panel keeping experience front and center.',
    layout: 'right-sidebar',
    primaryColor: '#0F172A',
    accentColor: '#3B82F6',
    surfaceTint: '#F8FAFC',
    sidebarDark: false,
    headingFont: '"Oswald", system-ui, sans-serif',
    bodyFont: '"DM Sans", system-ui, sans-serif',
    skillDisplay: 'bar',
    photoShape: 'rounded',
    uppercaseHeadings: true,
    sectionRuleStyle: 'underline',
  },

  // ── Minimal & ATS (4) ──────────────────────────────────────────────────────
  {
    id: 'swiss-grid',
    name: 'Swiss Clean ATS',
    category: 'Minimal & ATS',
    description: 'Precision single-column Swiss typography engineered for ATS parsers.',
    layout: 'single-column',
    primaryColor: '#111827',
    accentColor: '#4B5563',
    surfaceTint: '#FFFFFF',
    headingFont: '"Plus Jakarta Sans", system-ui, sans-serif',
    bodyFont: '"DM Sans", system-ui, sans-serif',
    skillDisplay: 'list',
    atsFriendly: true,
    photoShape: 'rounded',
    uppercaseHeadings: true,
    sectionRuleStyle: 'underline',
  },
  {
    id: 'harvard-classic',
    name: 'Harvard Classic ATS',
    category: 'Minimal & ATS',
    description: 'Timeless Ivy League centered header with razor-clean serif dividers.',
    layout: 'single-column',
    primaryColor: '#18181B',
    accentColor: '#52525B',
    surfaceTint: '#FFFFFF',
    headingFont: '"Merriweather", Georgia, serif',
    bodyFont: '"Merriweather", Georgia, serif',
    skillDisplay: 'list',
    atsFriendly: true,
    photoShape: 'square',
    centeredHeader: true,
    uppercaseHeadings: true,
    sectionRuleStyle: 'underline',
  },
  {
    id: 'monochrome-line',
    name: 'Monochrome Hairline',
    category: 'Minimal & ATS',
    description: 'Minimalist left-labeled editorial layout with quiet hairline rules.',
    layout: 'minimal-editorial',
    primaryColor: '#09090B',
    accentColor: '#71717A',
    surfaceTint: '#FAFAFA',
    headingFont: '"DM Sans", system-ui, sans-serif',
    bodyFont: '"DM Sans", system-ui, sans-serif',
    skillDisplay: 'list',
    atsFriendly: true,
    photoShape: 'square',
    uppercaseHeadings: true,
    sectionRuleStyle: 'underline',
  },
  {
    id: 'paper-editorial',
    name: 'Paper Editorial',
    category: 'Minimal & ATS',
    description: 'Warm book-inspired serif masthead with terracotta section accents.',
    layout: 'minimal-editorial',
    primaryColor: '#292524',
    accentColor: '#B45309',
    surfaceTint: '#FAF8F5',
    headingFont: '"Playfair Display", Georgia, serif',
    bodyFont: '"DM Sans", system-ui, sans-serif',
    skillDisplay: 'list',
    atsFriendly: true,
    photoShape: 'rounded',
    uppercaseHeadings: false,
    sectionRuleStyle: 'accent-short',
  },

  // ── Creative (3) ───────────────────────────────────────────────────────────
  {
    id: 'atelier-coral',
    name: 'Atelier Studio',
    category: 'Creative',
    description: 'Expressive deep rose sidebar designed for designers, art & brand leads.',
    layout: 'left-sidebar',
    primaryColor: '#881337',
    accentColor: '#FB7185',
    surfaceTint: '#FFF1F2',
    sidebarDark: true,
    headingFont: '"Playfair Display", Georgia, serif',
    bodyFont: '"Plus Jakarta Sans", system-ui, sans-serif',
    skillDisplay: 'dots',
    photoShape: 'circle',
    uppercaseHeadings: false,
    sectionRuleStyle: 'accent-short',
  },
  {
    id: 'indigo-asymmetric',
    name: 'Indigo Asymmetric',
    category: 'Creative',
    description: 'Bold structured grid header with indigo highlights and skill badges.',
    layout: 'grid-header',
    primaryColor: '#3730A3',
    accentColor: '#818CF8',
    surfaceTint: '#EEF2FF',
    headingFont: '"Montserrat", system-ui, sans-serif',
    bodyFont: '"DM Sans", system-ui, sans-serif',
    skillDisplay: 'tags',
    photoShape: 'rounded',
    uppercaseHeadings: true,
    sectionRuleStyle: 'band',
  },
  {
    id: 'sage-portfolio',
    name: 'Sage Portfolio',
    category: 'Creative',
    description: 'Organic olive-sage right sidebar with warm editorial serif presence.',
    layout: 'right-sidebar',
    primaryColor: '#365314',
    accentColor: '#65A30D',
    surfaceTint: '#F7FEE7',
    sidebarDark: false,
    headingFont: '"Playfair Display", Georgia, serif',
    bodyFont: '"DM Sans", system-ui, sans-serif',
    skillDisplay: 'dots',
    photoShape: 'circle',
    uppercaseHeadings: false,
    sectionRuleStyle: 'accent-short',
  },

  // ── Technical (3) ──────────────────────────────────────────────────────────
  {
    id: 'terminal-dev',
    name: 'Dev Mono Matrix',
    category: 'Technical',
    description: 'Dark monospace developer header with emerald accents and tech tags.',
    layout: 'dark-header',
    primaryColor: '#090D16',
    accentColor: '#10B981',
    surfaceTint: '#ECFDF5',
    headingFont: '"JetBrains Mono", monospace',
    bodyFont: '"DM Sans", system-ui, sans-serif',
    skillDisplay: 'tags',
    photoShape: 'rounded',
    uppercaseHeadings: true,
    sectionRuleStyle: 'accent-short',
  },
  {
    id: 'silicon-compact',
    name: 'Silicon Compact',
    category: 'Technical',
    description: 'Information-dense product & software layout with crisp grid metadata.',
    layout: 'grid-header',
    primaryColor: '#0F172A',
    accentColor: '#6366F1',
    surfaceTint: '#F1F5F9',
    headingFont: '"Plus Jakarta Sans", system-ui, sans-serif',
    bodyFont: '"DM Sans", system-ui, sans-serif',
    skillDisplay: 'tags',
    atsFriendly: true,
    photoShape: 'rounded',
    uppercaseHeadings: true,
    sectionRuleStyle: 'underline',
  },
  {
    id: 'blueprint-eng',
    name: 'Blueprint Engineer',
    category: 'Technical',
    description: 'Vertical milestone timeline crafted for engineering & systems leads.',
    layout: 'timeline',
    primaryColor: '#0C4A6E',
    accentColor: '#0284C7',
    surfaceTint: '#F0F9FF',
    headingFont: '"Oswald", system-ui, sans-serif',
    bodyFont: '"DM Sans", system-ui, sans-serif',
    skillDisplay: 'bar',
    photoShape: 'square',
    uppercaseHeadings: true,
    sectionRuleStyle: 'underline',
  },

  // ── Academic (2) ───────────────────────────────────────────────────────────
  {
    id: 'cambridge-cv',
    name: 'Cambridge Academic',
    category: 'Academic',
    description: 'Formal crimson-accented double-ruled CV for researchers & faculty.',
    layout: 'bordered-classic',
    primaryColor: '#6B1220',
    accentColor: '#991B1B',
    surfaceTint: '#FEF2F2',
    headingFont: '"Merriweather", Georgia, serif',
    bodyFont: '"Merriweather", Georgia, serif',
    skillDisplay: 'list',
    atsFriendly: true,
    photoShape: 'square',
    centeredHeader: true,
    uppercaseHeadings: true,
    sectionRuleStyle: 'double',
  },
  {
    id: 'medical-scholar',
    name: 'Clinical Scholar',
    category: 'Academic',
    description: 'Refined teal chronological timeline for healthcare, science & fellows.',
    layout: 'timeline',
    primaryColor: '#115E59',
    accentColor: '#14B8A6',
    surfaceTint: '#F0FDFA',
    headingFont: '"Playfair Display", Georgia, serif',
    bodyFont: '"Plus Jakarta Sans", system-ui, sans-serif',
    skillDisplay: 'list',
    atsFriendly: true,
    photoShape: 'circle',
    uppercaseHeadings: true,
    sectionRuleStyle: 'underline',
  },
];

export function getCvTemplate(id: CvTemplateId): CvTemplateSpec {
  return CV_TEMPLATES.find((t) => t.id === id) || CV_TEMPLATES[0];
}

export function uid(prefix = 'cv'): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

export function createSampleCvData(): CvData {
  const tpl = CV_TEMPLATES[0];
  return {
    templateId: tpl.id,
    primaryColor: tpl.primaryColor,
    accentColor: tpl.accentColor,
    paperSize: 'a4',
    fontScale: 'standard',
    showPhoto: false,
    showSkillLevels: true,
    sectionOrder: [...DEFAULT_SECTION_ORDER],
    showSections: {
      summary: true,
      experience: true,
      education: true,
      skills: true,
      projects: true,
      certifications: true,
      languages: true,
      awards: true,
      references: false,
    },
    sectionTitles: { ...DEFAULT_SECTION_TITLES },
    personal: {
      fullName: 'Daniel Mercer',
      jobTitle: 'Senior Product & Systems Architect',
      email: 'daniel.mercer@example.com',
      phone: '+1 (415) 890-4421',
      location: 'San Francisco, CA',
      website: 'danielmercer.design',
      linkedin: 'linkedin.com/in/danielmercer',
      github: 'github.com/dmercer',
      photoUrl: '',
      summary:
        'Product-minded engineering leader with 9+ years of experience shipping high-reliability web platforms, document automation tools, and enterprise design systems. Proven track record translating ambiguous customer problems into crisp architectures that grow retention and cut operational cost.',
    },
    experience: [
      {
        id: 'exp-1',
        role: 'Principal Product Engineer',
        company: 'Northstar Cloud Systems',
        location: 'San Francisco, CA',
        startDate: 'Mar 2022',
        endDate: 'Present',
        current: true,
        bullets: [
          'Architected a browser-first document processing engine serving 420K+ monthly active users with 99.96% uptime.',
          'Led a cross-functional squad of 8 engineers and 2 designers to redesign the core workspace, lifting activation by 34%.',
          'Reduced PDF export latency from 4.8s to 0.9s through streaming WebAssembly workers and smart canvas caching.',
        ],
      },
      {
        id: 'exp-2',
        role: 'Senior Frontend Engineer',
        company: 'Veridian Analytics',
        location: 'Seattle, WA',
        startDate: 'Jun 2019',
        endDate: 'Feb 2022',
        current: false,
        bullets: [
          'Built the company-wide React + TypeScript design system adopted across 14 enterprise reporting applications.',
          'Delivered real-time collaborative dashboards handling 50K+ concurrent data points at 60fps.',
          'Mentored 5 mid-level engineers via structured RFC reviews and weekly architecture clinics.',
        ],
      },
      {
        id: 'exp-3',
        role: 'Software Engineer',
        company: 'Harborline Digital',
        location: 'Boston, MA',
        startDate: 'Jul 2017',
        endDate: 'May 2019',
        current: false,
        bullets: [
          'Developed automated billing and invoice generation pipelines processing $18M+ in annual volume.',
          'Improved WCAG AA accessibility compliance across customer portals, cutting support tickets by 28%.',
        ],
      },
    ],
    education: [
      {
        id: 'edu-1',
        degree: 'M.S. in Computer Science',
        institution: 'University of Washington',
        location: 'Seattle, WA',
        startDate: '2015',
        endDate: '2017',
        gpa: '3.9 / 4.0',
        details: 'Focus on Human-Computer Interaction, Distributed Systems, and Typography in UI.',
      },
      {
        id: 'edu-2',
        degree: 'B.S. in Software Engineering',
        institution: 'Boston University',
        location: 'Boston, MA',
        startDate: '2011',
        endDate: '2015',
        gpa: '3.8 / 4.0',
        details: 'Magna Cum Laude · Dean’s List all semesters.',
      },
    ],
    skills: [
      { id: 'sk-1', name: 'TypeScript / JavaScript', category: 'Engineering', level: 5 },
      { id: 'sk-2', name: 'React & Next.js', category: 'Engineering', level: 5 },
      { id: 'sk-3', name: 'System Architecture', category: 'Leadership', level: 5 },
      { id: 'sk-4', name: 'Node.js & GraphQL', category: 'Engineering', level: 4 },
      { id: 'sk-5', name: 'Design Systems & UI', category: 'Design', level: 4 },
      { id: 'sk-6', name: 'Cloud & CI/CD (GCP/AWS)', category: 'Infrastructure', level: 4 },
      { id: 'sk-7', name: 'Python & Data Pipelines', category: 'Engineering', level: 3 },
      { id: 'sk-8', name: 'Technical Strategy', category: 'Leadership', level: 5 },
    ],
    projects: [
      {
        id: 'prj-1',
        name: 'FolioPrint Engine',
        role: 'Creator & Lead Maintainer',
        period: '2024',
        link: 'github.com/dmercer/folioprint',
        tech: 'TypeScript · Canvas 2D · pdf-lib',
        description:
          'Open-source pagination library converting structured JSON resumes and reports into crisp multi-page print PDFs directly in the browser.',
      },
      {
        id: 'prj-2',
        name: 'A11y Contrast Inspector',
        role: 'Co-Author',
        period: '2023',
        link: 'danielmercer.design/contrast',
        tech: 'React · APCA · Chrome Extension',
        description:
          'Lightweight developer tool auditing WCAG & APCA contrast ratios across live design tokens (12K+ installs).',
      },
    ],
    certifications: [
      { id: 'cert-1', name: 'Google Cloud Professional Cloud Architect', issuer: 'Google Cloud', year: '2024' },
      { id: 'cert-2', name: 'AWS Certified Solutions Architect', issuer: 'Amazon Web Services', year: '2022' },
    ],
    languages: [
      { id: 'lang-1', name: 'English', proficiency: 'Native / Bilingual' },
      { id: 'lang-2', name: 'German', proficiency: 'Professional Working' },
      { id: 'lang-3', name: 'Spanish', proficiency: 'Conversational' },
    ],
    awards: [
      { id: 'awd-1', title: 'Engineering Excellence Award', issuer: 'Northstar Cloud', year: '2024' },
      { id: 'awd-2', title: 'Best Design System Craft', issuer: 'Northwest UX Forum', year: '2021' },
    ],
    references: [
      {
        id: 'ref-1',
        name: 'Claire Bennett',
        title: 'VP of Engineering',
        company: 'Northstar Cloud Systems',
        contact: 'claire.bennett@example.com · Available upon request',
      },
    ],
  };
}

export function createBlankCvData(templateId: CvTemplateId = 'executive-navy'): CvData {
  const tpl = getCvTemplate(templateId);
  return {
    templateId: tpl.id,
    primaryColor: tpl.primaryColor,
    accentColor: tpl.accentColor,
    paperSize: 'a4',
    fontScale: 'standard',
    showPhoto: false,
    showSkillLevels: true,
    sectionOrder: [...DEFAULT_SECTION_ORDER],
    showSections: {
      summary: true,
      experience: true,
      education: true,
      skills: true,
      projects: false,
      certifications: false,
      languages: true,
      awards: false,
      references: false,
    },
    sectionTitles: { ...DEFAULT_SECTION_TITLES },
    personal: {
      fullName: '',
      jobTitle: '',
      email: '',
      phone: '',
      location: '',
      website: '',
      linkedin: '',
      github: '',
      photoUrl: '',
      summary: '',
    },
    experience: [
      {
        id: uid('exp'),
        role: '',
        company: '',
        location: '',
        startDate: '',
        endDate: '',
        current: false,
        bullets: [''],
      },
    ],
    education: [
      {
        id: uid('edu'),
        degree: '',
        institution: '',
        location: '',
        startDate: '',
        endDate: '',
        gpa: '',
        details: '',
      },
    ],
    skills: [{ id: uid('sk'), name: '', category: 'Core', level: 4 }],
    projects: [],
    certifications: [],
    languages: [{ id: uid('lang'), name: 'English', proficiency: 'Fluent' }],
    awards: [],
    references: [],
  };
}

const DRAFT_STORAGE_KEY = 'paperlink_cv_designer_draft_v1';

export function saveCvDraft(data: CvData): void {
  try {
    localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors (e.g. very large embedded photo)
  }
}

export function loadCvDraft(): CvData | null {
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CvData>;
    if (!parsed || typeof parsed !== 'object' || !parsed.personal) return null;
    const base = createSampleCvData();
    return {
      ...base,
      ...parsed,
      personal: { ...base.personal, ...parsed.personal },
      showSections: { ...base.showSections, ...(parsed.showSections || {}) },
      sectionTitles: { ...base.sectionTitles, ...(parsed.sectionTitles || {}) },
      sectionOrder:
        Array.isArray(parsed.sectionOrder) && parsed.sectionOrder.length > 0
          ? (parsed.sectionOrder.filter((k): k is CvSectionKey =>
              DEFAULT_SECTION_ORDER.includes(k as CvSectionKey)
            ) as CvSectionKey[])
          : [...DEFAULT_SECTION_ORDER],
      experience: Array.isArray(parsed.experience) ? parsed.experience : base.experience,
      education: Array.isArray(parsed.education) ? parsed.education : base.education,
      skills: Array.isArray(parsed.skills) ? parsed.skills : base.skills,
      projects: Array.isArray(parsed.projects) ? parsed.projects : base.projects,
      certifications: Array.isArray(parsed.certifications) ? parsed.certifications : base.certifications,
      languages: Array.isArray(parsed.languages) ? parsed.languages : base.languages,
      awards: Array.isArray(parsed.awards) ? parsed.awards : base.awards,
      references: Array.isArray(parsed.references) ? parsed.references : base.references,
    };
  } catch {
    return null;
  }
}

// ── Color Utilities ──────────────────────────────────────────────────────────

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    return {
      r: parseInt(clean[0] + clean[0], 16) || 0,
      g: parseInt(clean[1] + clean[1], 16) || 0,
      b: parseInt(clean[2] + clean[2], 16) || 0,
    };
  }
  return {
    r: parseInt(clean.slice(0, 2), 16) || 0,
    g: parseInt(clean.slice(2, 4), 16) || 0,
    b: parseInt(clean.slice(4, 6), 16) || 0,
  };
}

function rgba(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function isColorDark(hex: string): boolean {
  const { r, g, b } = hexToRgb(hex);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum < 0.56;
}

// ── Canvas Image Loader ──────────────────────────────────────────────────────

function loadImage(src: string): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawCroppedPhoto(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  size: number,
  shape: 'circle' | 'rounded' | 'square',
  borderColor?: string,
  borderWidth = 2
) {
  ctx.save();
  if (shape === 'circle') {
    ctx.beginPath();
    ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
    ctx.closePath();
  } else if (shape === 'rounded') {
    drawRoundedRectPath(ctx, x, y, size, size, size * 0.14);
  } else {
    ctx.beginPath();
    ctx.rect(x, y, size, size);
    ctx.closePath();
  }
  ctx.clip();

  const imgRatio = img.width / img.height;
  let drawW = size;
  let drawH = size;
  let offsetX = x;
  let offsetY = y;
  if (imgRatio > 1) {
    drawW = size * imgRatio;
    offsetX = x - (drawW - size) / 2;
  } else {
    drawH = size / imgRatio;
    offsetY = y - (drawH - size) / 2;
  }
  ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
  ctx.restore();

  if (borderColor && borderWidth > 0) {
    ctx.save();
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = borderWidth;
    if (shape === 'circle') {
      ctx.beginPath();
      ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
      ctx.stroke();
    } else if (shape === 'rounded') {
      drawRoundedRectPath(ctx, x, y, size, size, size * 0.14);
      ctx.stroke();
    } else {
      ctx.strokeRect(x, y, size, size);
    }
    ctx.restore();
  }
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const cleaned = text.replace(/\r/g, '').trim();
  if (!cleaned) return [];
  const paragraphs = cleaned.split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    const words = para.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push('');
      continue;
    }
    let current = words[0];
    for (let i = 1; i < words.length; i++) {
      const candidate = `${current} ${words[i]}`;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        // Hard-break single overly long words (like URLs)
        if (ctx.measureText(current).width > maxWidth) {
          let part = '';
          for (const ch of current) {
            if (ctx.measureText(part + ch).width > maxWidth && part.length > 0) {
              lines.push(part);
              part = ch;
            } else {
              part += ch;
            }
          }
          if (part) lines.push(part);
        } else {
          lines.push(current);
        }
        current = words[i];
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

// ── Page Dimensions ──────────────────────────────────────────────────────────

export function getPaperDimensionsPt(paperSize: CvPaperSize): { width: number; height: number } {
  if (paperSize === 'letter') return { width: 612, height: 792 };
  return { width: 595.28, height: 841.89 }; // A4
}

// ── Multi-Page High-DPI Canvas Renderer ──────────────────────────────────────

interface PageSurface {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
}

const SIDEBAR_SECTIONS = new Set<CvSectionKey>([
  'skills',
  'languages',
  'certifications',
  'awards',
  'references',
]);

function collectContactLines(p: CvPersonalInfo): Array<{ label: string; value: string }> {
  const out: Array<{ label: string; value: string }> = [];
  if (p.email.trim()) out.push({ label: 'Email', value: p.email.trim() });
  if (p.phone.trim()) out.push({ label: 'Phone', value: p.phone.trim() });
  if (p.location.trim()) out.push({ label: 'Location', value: p.location.trim() });
  if (p.website.trim()) out.push({ label: 'Web', value: p.website.trim() });
  if (p.linkedin.trim()) out.push({ label: 'LinkedIn', value: p.linkedin.trim() });
  if (p.github.trim()) out.push({ label: 'GitHub', value: p.github.trim() });
  return out;
}

function hasSectionContent(data: CvData, key: CvSectionKey): boolean {
  if (!data.showSections[key]) return false;
  switch (key) {
    case 'summary':
      return Boolean(data.personal.summary.trim());
    case 'experience':
      return data.experience.some(
        (e) => e.role.trim() || e.company.trim() || e.bullets.some((b) => b.trim())
      );
    case 'education':
      return data.education.some((e) => e.degree.trim() || e.institution.trim());
    case 'skills':
      return data.skills.some((s) => s.name.trim());
    case 'projects':
      return data.projects.some((p) => p.name.trim() || p.description.trim());
    case 'certifications':
      return data.certifications.some((c) => c.name.trim());
    case 'languages':
      return data.languages.some((l) => l.name.trim());
    case 'awards':
      return data.awards.some((a) => a.title.trim());
    case 'references':
      return data.references.some((r) => r.name.trim());
    default:
      return false;
  }
}

export async function renderCvPagesToCanvases(
  data: CvData,
  scale = 1.6
): Promise<HTMLCanvasElement[]> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed with available fonts
    }
  }

  const tpl = getCvTemplate(data.templateId);
  const primary = data.primaryColor || tpl.primaryColor;
  const accent = data.accentColor || tpl.accentColor;
  const primaryIsDark = isColorDark(primary);
  const onPrimary = primaryIsDark ? '#FFFFFF' : '#0F172A';
  const onPrimaryMuted = primaryIsDark ? 'rgba(255,255,255,0.82)' : 'rgba(15,23,42,0.75)';

  const { width: pageW, height: pageH } = getPaperDimensionsPt(data.paperSize);
  const density =
    data.fontScale === 'compact' ? 0.9 : data.fontScale === 'spacious' ? 1.09 : 1.0;

  const photoImg =
    data.showPhoto && data.personal.photoUrl ? await loadImage(data.personal.photoUrl) : null;

  const isLeftSidebar = tpl.layout === 'left-sidebar';
  const isRightSidebar = tpl.layout === 'right-sidebar';
  const hasSidebar = isLeftSidebar || isRightSidebar;
  const isSplit = tpl.layout === 'two-column-split';
  const isTopBanner = tpl.layout === 'top-banner' || tpl.layout === 'dark-header';
  const isBordered = tpl.layout === 'bordered-classic';
  const isEditorial = tpl.layout === 'minimal-editorial';
  const isTimeline = tpl.layout === 'timeline';
  const isGridHeader = tpl.layout === 'grid-header';

  const sidebarW = hasSidebar ? 186 : 0;
  const sidebarBg = tpl.sidebarDark ? primary : tpl.surfaceTint;
  const sidebarIsDark = tpl.sidebarDark ? primaryIsDark : false;
  const onSidebar = sidebarIsDark ? '#FFFFFF' : '#0F172A';
  const onSidebarMuted = sidebarIsDark ? 'rgba(255,255,255,0.78)' : '#475569';

  const pages: PageSurface[] = [];

  const createPage = (pageIndex: number): PageSurface => {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(pageW * scale);
    canvas.height = Math.round(pageH * scale);
    const ctx = canvas.getContext('2d')!;
    ctx.scale(scale, scale);

    // Base page background
    ctx.fillStyle = tpl.id === 'paper-editorial' ? '#FCFBF8' : '#FFFFFF';
    ctx.fillRect(0, 0, pageW, pageH);

    // Sidebar background on every page for seamless multi-page continuity
    if (isLeftSidebar) {
      ctx.fillStyle = sidebarBg;
      ctx.fillRect(0, 0, sidebarW, pageH);
      if (!tpl.sidebarDark) {
        ctx.fillStyle = rgba(primary, 0.12);
        ctx.fillRect(sidebarW - 0.75, 0, 0.75, pageH);
      }
      // Subtle top accent bar
      ctx.fillStyle = accent;
      ctx.fillRect(0, 0, sidebarW, 4);
    } else if (isRightSidebar) {
      ctx.fillStyle = sidebarBg;
      ctx.fillRect(pageW - sidebarW, 0, sidebarW, pageH);
      if (!tpl.sidebarDark) {
        ctx.fillStyle = rgba(primary, 0.12);
        ctx.fillRect(pageW - sidebarW, 0, 0.75, pageH);
      }
      ctx.fillStyle = accent;
      ctx.fillRect(pageW - sidebarW, 0, sidebarW, 4);
    }

    // Classic double-bordered frame
    if (isBordered) {
      ctx.strokeStyle = primary;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(20, 20, pageW - 40, pageH - 40);
      ctx.strokeStyle = rgba(accent, 0.55);
      ctx.lineWidth = 0.6;
      ctx.strokeRect(24, 24, pageW - 48, pageH - 48);
    }

    // Subtle top stripe for continuation pages on banner themes
    if (pageIndex > 0 && isTopBanner) {
      ctx.fillStyle = primary;
      ctx.fillRect(0, 0, pageW, 8);
      ctx.fillStyle = accent;
      ctx.fillRect(0, 8, pageW, 2);
    }

    const surface = { canvas, ctx };
    pages.push(surface);
    return surface;
  };

  const getPage = (idx: number): PageSurface => {
    while (pages.length <= idx) {
      createPage(pages.length);
    }
    return pages[idx];
  };

  // Start page 0
  createPage(0);

  const ink = '#111827';
  const inkBody = '#334155';
  const inkMuted = '#64748B';
  const hairline = '#E2E8F0';

  const bodySize = 9.2 * density;
  const bodyLH = 13.4 * density;
  const smallSize = 8.1 * density;
  const smallLH = 11.8 * density;
  const sectionSize = (tpl.headingFont.includes('Oswald') ? 11.2 : 9.8) * density;
  const itemTitleSize = 10.1 * density;

  const bottomMargin = isBordered ? 40 : 34;
  const contTopY = isBordered ? 42 : 36;

  const fullName = data.personal.fullName.trim() || 'Your Full Name';
  const jobTitle = data.personal.jobTitle.trim() || 'Professional Title';
  const contacts = collectContactLines(data.personal);

  // ── Helper: Section Heading Drawer ─────────────────────────────────────────
  const drawSectionHeading = (
    ctx: CanvasRenderingContext2D,
    title: string,
    x: number,
    y: number,
    w: number,
    opts?: { onDark?: boolean; color?: string; compact?: boolean }
  ): number => {
    const label = tpl.uppercaseHeadings ? title.toUpperCase() : title;
    const size = opts?.compact ? sectionSize * 0.92 : sectionSize;
    const textColor = opts?.onDark ? '#FFFFFF' : opts?.color || primary;
    const ruleColor = opts?.onDark ? accent : accent;

    if (tpl.sectionRuleStyle === 'band' && !opts?.onDark) {
      ctx.fillStyle = rgba(primary, 0.08);
      drawRoundedRectPath(ctx, x, y - 2, w, size + 9, 3);
      ctx.fill();
      ctx.fillStyle = accent;
      ctx.fillRect(x, y - 2, 3, size + 9);
      ctx.font = `700 ${size}px ${tpl.headingFont}`;
      ctx.fillStyle = primary;
      ctx.fillText(label, x + 9, y + size + 1.5);
      return y + size + 14 * density;
    }

    ctx.font = `700 ${size}px ${tpl.headingFont}`;
    ctx.fillStyle = textColor;
    ctx.fillText(label, x, y + size);

    const ruleY = y + size + 4;
    if (tpl.sectionRuleStyle === 'double') {
      ctx.strokeStyle = primary;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(x, ruleY);
      ctx.lineTo(x + w, ruleY);
      ctx.stroke();
      ctx.strokeStyle = rgba(accent, 0.65);
      ctx.lineWidth = 0.5;
      ctx.beginPath();
      ctx.moveTo(x, ruleY + 2.4);
      ctx.lineTo(x + w, ruleY + 2.4);
      ctx.stroke();
      return ruleY + 10 * density;
    }

    if (tpl.sectionRuleStyle === 'accent-short') {
      ctx.fillStyle = opts?.onDark ? 'rgba(255,255,255,0.18)' : hairline;
      ctx.fillRect(x, ruleY, w, 0.8);
      ctx.fillStyle = ruleColor;
      ctx.fillRect(x, ruleY - 0.5, Math.min(34, w * 0.25), 2);
      return ruleY + 9 * density;
    }

    if (tpl.sectionRuleStyle === 'underline') {
      ctx.fillStyle = opts?.onDark ? 'rgba(255,255,255,0.28)' : rgba(primary, 0.28);
      ctx.fillRect(x, ruleY, w, 0.9);
      return ruleY + 8.5 * density;
    }

    return ruleY + 6 * density;
  };

  // ── Draw Page-1 Header (for non-sidebar layouts) ───────────────────────────
  let mainStartY = 36;
  const page0 = getPage(0).ctx;

  if (isTopBanner) {
    const isDarkHeader = tpl.layout === 'dark-header';
    const padX = 38;
    const bannerH = photoImg ? 118 : 104;

    page0.fillStyle = primary;
    page0.fillRect(0, 0, pageW, bannerH);

    // Subtle geometric accent for dark-header vs top-banner
    if (isDarkHeader) {
      page0.fillStyle = rgba(accent, 0.12);
      page0.beginPath();
      page0.moveTo(pageW - 150, 0);
      page0.lineTo(pageW, 0);
      page0.lineTo(pageW, bannerH);
      page0.closePath();
      page0.fill();
    }
    page0.fillStyle = accent;
    page0.fillRect(0, bannerH - 3.5, pageW, 3.5);

    const photoSize = photoImg ? 70 : 0;
    const textX = padX;
    const textMaxW = pageW - padX * 2 - (photoImg ? photoSize + 18 : 0);

    if (photoImg) {
      drawCroppedPhoto(
        page0,
        photoImg,
        pageW - padX - photoSize,
        (bannerH - photoSize) / 2 - 1,
        photoSize,
        tpl.photoShape,
        accent,
        2
      );
    }

    const nameSize = (tpl.id === 'terminal-dev' ? 21 : 25) * density;
    page0.font = `700 ${nameSize}px ${tpl.headingFont}`;
    page0.fillStyle = onPrimary;
    page0.fillText(fullName, textX, 42);

    page0.font = `500 ${11 * density}px ${tpl.bodyFont}`;
    page0.fillStyle = isDarkHeader ? accent : onPrimaryMuted;
    page0.fillText(jobTitle, textX, 60);

    // Contact bar inside banner
    if (contacts.length > 0) {
      const contactStr = contacts.map((c) => c.value).join('   ·   ');
      page0.font = `400 ${7.8 * density}px ${tpl.bodyFont}`;
      page0.fillStyle = onPrimaryMuted;
      const cLines = wrapText(page0, contactStr, textMaxW);
      let cy = 79;
      for (const ln of cLines.slice(0, 2)) {
        page0.fillText(ln, textX, cy);
        cy += 11.5;
      }
    }

    mainStartY = bannerH + 22;
  } else if (isGridHeader) {
    const padX = 38;
    const topY = 28;
    page0.fillStyle = primary;
    page0.fillRect(0, 0, pageW, 5);

    const photoSize = photoImg ? 58 : 0;
    const leftX = padX + (photoImg ? photoSize + 14 : 0);
    const leftW = pageW - padX * 2 - (photoImg ? photoSize + 14 : 0) - 185;

    if (photoImg) {
      drawCroppedPhoto(page0, photoImg, padX, topY, photoSize, tpl.photoShape, primary, 1.5);
    }

    page0.font = `700 ${23 * density}px ${tpl.headingFont}`;
    page0.fillStyle = primary;
    const nameLines = wrapText(page0, fullName, Math.max(180, leftW));
    let ny = topY + 22;
    for (const ln of nameLines.slice(0, 2)) {
      page0.fillText(ln, leftX, ny);
      ny += 24 * density;
    }

    page0.font = `600 ${10.5 * density}px ${tpl.bodyFont}`;
    page0.fillStyle = accent;
    page0.fillText(jobTitle, leftX, ny - 4);

    // Right metadata grid card
    const cardW = 180;
    const cardX = pageW - padX - cardW;
    const cardH = Math.max(60, contacts.length * 12.2 + 12);
    page0.fillStyle = tpl.surfaceTint;
    drawRoundedRectPath(page0, cardX, topY - 2, cardW, cardH, 5);
    page0.fill();
    page0.fillStyle = accent;
    page0.fillRect(cardX, topY - 2, 2.5, cardH);

    let cy = topY + 11;
    page0.font = `400 ${7.6 * density}px ${tpl.bodyFont}`;
    for (const c of contacts.slice(0, 6)) {
      page0.fillStyle = inkMuted;
      page0.fillText(`${c.label}:`, cardX + 9, cy);
      page0.fillStyle = ink;
      const valMax = cardW - 52;
      let val = c.value;
      while (page0.measureText(val).width > valMax && val.length > 6) {
        val = val.slice(0, -1);
      }
      if (val !== c.value) val = `${val}…`;
      page0.fillText(val, cardX + 44, cy);
      cy += 11.8;
    }

    const headerBottom = Math.max(ny + 8, topY + cardH + 6, topY + photoSize + 6);
    page0.fillStyle = rgba(primary, 0.16);
    page0.fillRect(padX, headerBottom, pageW - padX * 2, 1);
    mainStartY = headerBottom + 18;
  } else if (!hasSidebar) {
    // single-column, bordered-classic, minimal-editorial, timeline, two-column-split
    const padX = isBordered ? 42 : 38;
    const topY = isBordered ? 44 : 34;

    if (tpl.id === 'blueprint-eng' || tpl.id === 'medical-scholar') {
      page0.fillStyle = primary;
      page0.fillRect(0, 0, pageW, 4);
    }

    if (tpl.centeredHeader) {
      let y = topY;
      if (photoImg) {
        const s = 54;
        drawCroppedPhoto(page0, photoImg, (pageW - s) / 2, y, s, tpl.photoShape, primary, 1.2);
        y += s + 10;
      }
      page0.textAlign = 'center';
      page0.font = `700 ${21.5 * density}px ${tpl.headingFont}`;
      page0.fillStyle = primary;
      page0.fillText(fullName, pageW / 2, y + 20);
      y += 28 * density;

      page0.font = `400 ${10 * density}px ${tpl.bodyFont}`;
      page0.fillStyle = accent;
      page0.fillText(jobTitle, pageW / 2, y + 6);
      y += 16 * density;

      if (contacts.length > 0) {
        page0.font = `400 ${7.8 * density}px ${tpl.bodyFont}`;
        page0.fillStyle = inkMuted;
        const cStr = contacts.map((c) => c.value).join('  |  ');
        const cLines = wrapText(page0, cStr, pageW - padX * 2);
        for (const ln of cLines.slice(0, 2)) {
          page0.fillText(ln, pageW / 2, y + 6);
          y += 11.5;
        }
      }
      page0.textAlign = 'left';

      y += 6;
      page0.fillStyle = primary;
      page0.fillRect(padX, y, pageW - padX * 2, 1.4);
      if (isBordered) {
        page0.fillStyle = rgba(accent, 0.55);
        page0.fillRect(padX, y + 2.8, pageW - padX * 2, 0.6);
        y += 3;
      }
      mainStartY = y + 16;
    } else {
      const photoSize = photoImg ? 58 : 0;
      const textMaxW = pageW - padX * 2 - (photoImg ? photoSize + 16 : 0);
      if (photoImg) {
        drawCroppedPhoto(
          page0,
          photoImg,
          pageW - padX - photoSize,
          topY,
          photoSize,
          tpl.photoShape,
          accent,
          1.5
        );
      }

      page0.font = `700 ${24 * density}px ${tpl.headingFont}`;
      page0.fillStyle = primary;
      page0.fillText(fullName, padX, topY + 23);

      page0.font = `500 ${10.8 * density}px ${tpl.bodyFont}`;
      page0.fillStyle = accent;
      page0.fillText(jobTitle, padX, topY + 40);

      let y = topY + 54;
      if (contacts.length > 0) {
        page0.font = `400 ${7.9 * density}px ${tpl.bodyFont}`;
        page0.fillStyle = inkMuted;
        const cStr = contacts.map((c) => c.value).join('   ·   ');
        const cLines = wrapText(page0, cStr, textMaxW);
        for (const ln of cLines.slice(0, 2)) {
          page0.fillText(ln, padX, y);
          y += 11.5;
        }
      }

      const ruleY = Math.max(y + 4, topY + photoSize + 8);
      page0.fillStyle = primary;
      page0.fillRect(padX, ruleY, pageW - padX * 2, tpl.layout === 'minimal-editorial' ? 0.9 : 1.8);
      if (tpl.layout !== 'minimal-editorial') {
        page0.fillStyle = accent;
        page0.fillRect(padX, ruleY, 56, 2.2);
      }
      mainStartY = ruleY + 18;
    }
  }

  // ── Column Cursor Helper ───────────────────────────────────────────────────
  interface Cursor {
    page: number;
    y: number;
    x: number;
    w: number;
    topY: number;
    bottomY: number;
    onDark: boolean;
  }

  const ensureSpace = (cur: Cursor, neededH: number) => {
    if (cur.y + neededH > cur.bottomY && cur.y > cur.topY + 12) {
      cur.page += 1;
      getPage(cur.page);
      cur.y = contTopY;
    }
  };

  // ── Generic Section Renderer into any Cursor ───────────────────────────────
  const renderSection = (cur: Cursor, key: CvSectionKey, compact = false) => {
    if (!hasSectionContent(data, key)) return;
    const title = data.sectionTitles[key] || DEFAULT_SECTION_TITLES[key];

    const textInk = cur.onDark ? '#FFFFFF' : ink;
    const textBody = cur.onDark ? 'rgba(255,255,255,0.88)' : inkBody;
    const textMuted = cur.onDark ? 'rgba(255,255,255,0.7)' : inkMuted;
    const fs = compact ? smallSize : bodySize;
    const lh = compact ? smallLH : bodyLH;

    // Minimal editorial uses left label rail on main column
    const useEditorialRail = isEditorial && !compact && cur.w > 400;
    const railW = useEditorialRail ? 116 : 0;
    const contentX = cur.x + (useEditorialRail ? railW + 14 : 0);
    const contentW = cur.w - (useEditorialRail ? railW + 14 : 0);

    const drawHeadingOrRail = (minFirstBlockH: number) => {
      ensureSpace(cur, Math.min(minFirstBlockH + 24, cur.bottomY - cur.topY));
      const ctx = getPage(cur.page).ctx;
      if (useEditorialRail) {
        ctx.strokeStyle = rgba(primary, 0.14);
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(cur.x, cur.y - 4);
        ctx.lineTo(cur.x + cur.w, cur.y - 4);
        ctx.stroke();

        ctx.font = `700 ${8.3 * density}px ${tpl.headingFont}`;
        ctx.fillStyle = accent;
        const labelText = tpl.uppercaseHeadings ? title.toUpperCase() : title;
        const lLines = wrapText(ctx, labelText, railW);
        let ly = cur.y + 10;
        for (const l of lLines) {
          ctx.fillText(l, cur.x, ly);
          ly += 11;
        }
        cur.y += 1;
      } else {
        cur.y = drawSectionHeading(ctx, title, cur.x, cur.y, cur.w, {
          onDark: cur.onDark,
          compact,
        });
      }
    };

    if (key === 'summary') {
      const measureCtx = getPage(cur.page).ctx;
      measureCtx.font = `400 ${fs}px ${tpl.bodyFont}`;
      const lines = wrapText(measureCtx, data.personal.summary, contentW);
      drawHeadingOrRail(lines.length * lh);
      for (const ln of lines) {
        ensureSpace(cur, lh);
        const ctx = getPage(cur.page).ctx;
        ctx.font = `400 ${fs}px ${tpl.bodyFont}`;
        ctx.fillStyle = textBody;
        ctx.fillText(ln, contentX, cur.y + fs);
        cur.y += lh;
      }
      cur.y += 12 * density;
      return;
    }

    if (key === 'experience') {
      const items = data.experience.filter(
        (e) => e.role.trim() || e.company.trim() || e.bullets.some((b) => b.trim())
      );
      if (items.length === 0) return;
      drawHeadingOrRail(42);

      const useTimelineTrack = isTimeline && !compact;
      const trackOffset = useTimelineTrack ? 16 : 0;

      items.forEach((item, idx) => {
        const dateLabel = [item.startDate.trim(), item.current ? 'Present' : item.endDate.trim()]
          .filter(Boolean)
          .join(' – ');

        ensureSpace(cur, 34);
        const startPage = cur.page;
        const startY = cur.y;
        const ctx = getPage(cur.page).ctx;
        const ix = contentX + trackOffset;
        const iw = contentW - trackOffset;

        if (useTimelineTrack) {
          ctx.fillStyle = accent;
          ctx.beginPath();
          ctx.arc(contentX + 4, cur.y + 6.5, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }

        // Date on right
        let dateW = 0;
        if (dateLabel) {
          ctx.font = `500 ${smallSize}px ${tpl.bodyFont}`;
          dateW = ctx.measureText(dateLabel).width + 10;
          ctx.fillStyle = textMuted;
          ctx.textAlign = 'right';
          ctx.fillText(dateLabel, ix + iw, cur.y + itemTitleSize);
          ctx.textAlign = 'left';
        }

        // Role title
        ctx.font = `700 ${itemTitleSize}px ${tpl.headingFont}`;
        ctx.fillStyle = textInk;
        const roleLines = wrapText(ctx, item.role.trim() || 'Role Title', Math.max(100, iw - dateW));
        for (const rl of roleLines) {
          ctx.fillText(rl, ix, cur.y + itemTitleSize);
          cur.y += (itemTitleSize + 2.8) * density;
        }

        // Company & Location
        const sub = [item.company.trim(), item.location.trim()].filter(Boolean).join('  ·  ');
        if (sub) {
          ctx.font = `600 ${smallSize + 0.4}px ${tpl.bodyFont}`;
          ctx.fillStyle = cur.onDark ? accent : accent;
          ctx.fillText(sub, ix, cur.y + smallSize);
          cur.y += smallLH + 2;
        }

        // Bullets
        const bullets = item.bullets.map((b) => b.trim()).filter(Boolean);
        for (const b of bullets) {
          const bCtx = getPage(cur.page).ctx;
          bCtx.font = `400 ${fs}px ${tpl.bodyFont}`;
          const bLines = wrapText(bCtx, b, iw - 11);
          ensureSpace(cur, Math.min(bLines.length, 2) * lh);
          bLines.forEach((bl, bi) => {
            if (bi > 0) ensureSpace(cur, lh);
            const c = getPage(cur.page).ctx;
            if (bi === 0) {
              c.fillStyle = accent;
              c.beginPath();
              c.arc(ix + 2.8, cur.y + fs * 0.68, 1.5, 0, Math.PI * 2);
              c.fill();
            }
            c.font = `400 ${fs}px ${tpl.bodyFont}`;
            c.fillStyle = textBody;
            c.fillText(bl, ix + 10, cur.y + fs);
            cur.y += lh;
          });
          cur.y += 1.6 * density;
        }

        // Draw timeline vertical line if same page
        if (useTimelineTrack && cur.page === startPage && idx < items.length - 1) {
          const tCtx = getPage(startPage).ctx;
          tCtx.strokeStyle = rgba(primary, 0.2);
          tCtx.lineWidth = 1.2;
          tCtx.beginPath();
          tCtx.moveTo(contentX + 4, startY + 11);
          tCtx.lineTo(contentX + 4, cur.y + 8);
          tCtx.stroke();
        }

        cur.y += 8.5 * density;
      });
      cur.y += 4 * density;
      return;
    }

    if (key === 'education') {
      const items = data.education.filter((e) => e.degree.trim() || e.institution.trim());
      if (items.length === 0) return;
      drawHeadingOrRail(36);

      for (const item of items) {
        ensureSpace(cur, 32);
        const ctx = getPage(cur.page).ctx;
        const dateLabel = [item.startDate.trim(), item.endDate.trim()].filter(Boolean).join(' – ');
        let dateW = 0;
        if (dateLabel && !compact) {
          ctx.font = `500 ${smallSize}px ${tpl.bodyFont}`;
          dateW = ctx.measureText(dateLabel).width + 10;
          ctx.fillStyle = textMuted;
          ctx.textAlign = 'right';
          ctx.fillText(dateLabel, contentX + contentW, cur.y + (compact ? smallSize + 1 : itemTitleSize));
          ctx.textAlign = 'left';
        }

        const degSize = compact ? smallSize + 0.8 : itemTitleSize - 0.2;
        ctx.font = `700 ${degSize}px ${tpl.headingFont}`;
        ctx.fillStyle = textInk;
        const dLines = wrapText(
          ctx,
          item.degree.trim() || 'Degree',
          Math.max(80, contentW - dateW)
        );
        for (const dl of dLines) {
          ctx.fillText(dl, contentX, cur.y + degSize);
          cur.y += degSize + 2.6;
        }

        const instParts = [item.institution.trim(), item.location.trim()].filter(Boolean);
        if (item.gpa.trim()) instParts.push(`GPA ${item.gpa.trim()}`);
        if (compact && dateLabel) instParts.push(dateLabel);
        if (instParts.length > 0) {
          ctx.font = `500 ${smallSize}px ${tpl.bodyFont}`;
          ctx.fillStyle = textMuted;
          const iLines = wrapText(ctx, instParts.join('  ·  '), contentW);
          for (const il of iLines) {
            ctx.fillText(il, contentX, cur.y + smallSize);
            cur.y += smallLH;
          }
        }

        if (item.details.trim()) {
          ctx.font = `400 ${fs - 0.3}px ${tpl.bodyFont}`;
          ctx.fillStyle = textBody;
          const detLines = wrapText(ctx, item.details.trim(), contentW);
          for (const dl of detLines) {
            ensureSpace(cur, lh);
            const c = getPage(cur.page).ctx;
            c.font = `400 ${fs - 0.3}px ${tpl.bodyFont}`;
            c.fillStyle = textBody;
            c.fillText(dl, contentX, cur.y + fs - 0.3);
            cur.y += lh - 0.6;
          }
        }
        cur.y += 7 * density;
      }
      cur.y += 4 * density;
      return;
    }

    if (key === 'skills') {
      const items = data.skills.filter((s) => s.name.trim());
      if (items.length === 0) return;
      drawHeadingOrRail(32);

      const mode: CvSkillDisplay = data.showSkillLevels
        ? tpl.skillDisplay
        : tpl.skillDisplay === 'tags'
        ? 'tags'
        : 'list';

      if (mode === 'tags') {
        let tx = contentX;
        const padH = 7;
        const pillH = 16.5 * density;
        const gap = 5;

        for (const s of items) {
          const c = getPage(cur.page).ctx;
          c.font = `500 ${smallSize - 0.2}px ${tpl.bodyFont}`;
          const tw = c.measureText(s.name.trim()).width + padH * 2;
          if (tx + tw > contentX + contentW && tx > contentX) {
            tx = contentX;
            cur.y += pillH + gap;
            ensureSpace(cur, pillH + gap);
          }
          const ctx = getPage(cur.page).ctx;
          ctx.fillStyle = cur.onDark ? 'rgba(255,255,255,0.14)' : rgba(primary, 0.08);
          drawRoundedRectPath(ctx, tx, cur.y, Math.min(tw, contentW), pillH, 3.5);
          ctx.fill();
          ctx.strokeStyle = cur.onDark ? 'rgba(255,255,255,0.22)' : rgba(primary, 0.2);
          ctx.lineWidth = 0.6;
          ctx.stroke();

          ctx.font = `500 ${smallSize - 0.2}px ${tpl.bodyFont}`;
          ctx.fillStyle = cur.onDark ? '#FFFFFF' : primary;
          ctx.fillText(s.name.trim(), tx + padH, cur.y + pillH * 0.69);
          tx += tw + gap;
        }
        cur.y += pillH + 12 * density;
        return;
      }

      if (mode === 'bar' || mode === 'dots') {
        const cols = compact || contentW < 250 ? 1 : 2;
        const colGap = 16;
        const colW = (contentW - colGap * (cols - 1)) / cols;
        const rowH = (mode === 'bar' ? 20.5 : 16.5) * density;

        for (let i = 0; i < items.length; i += cols) {
          ensureSpace(cur, rowH);
          const ctx = getPage(cur.page).ctx;
          for (let c = 0; c < cols; c++) {
            const sk = items[i + c];
            if (!sk) continue;
            const sx = contentX + c * (colW + colGap);
            ctx.font = `500 ${smallSize + 0.1}px ${tpl.bodyFont}`;
            ctx.fillStyle = textInk;

            if (mode === 'bar') {
              ctx.fillText(sk.name.trim(), sx, cur.y + smallSize);
              const barY = cur.y + smallSize + 4;
              const barH = 3.8;
              ctx.fillStyle = cur.onDark ? 'rgba(255,255,255,0.2)' : rgba(primary, 0.12);
              drawRoundedRectPath(ctx, sx, barY, colW, barH, 2);
              ctx.fill();
              ctx.fillStyle = accent;
              drawRoundedRectPath(ctx, sx, barY, (colW * Math.max(1, Math.min(5, sk.level))) / 5, barH, 2);
              ctx.fill();
            } else {
              const dotAreaW = 52;
              let label = sk.name.trim();
              while (ctx.measureText(label).width > colW - dotAreaW && label.length > 4) {
                label = label.slice(0, -1);
              }
              if (label !== sk.name.trim()) label = `${label}…`;
              ctx.fillText(label, sx, cur.y + smallSize + 1);
              for (let d = 0; d < 5; d++) {
                ctx.fillStyle =
                  d < sk.level
                    ? accent
                    : cur.onDark
                    ? 'rgba(255,255,255,0.22)'
                    : rgba(primary, 0.14);
                ctx.beginPath();
                ctx.arc(sx + colW - (4 - d) * 9.5 - 3, cur.y + smallSize - 1.5, 2.7, 0, Math.PI * 2);
                ctx.fill();
              }
            }
          }
          cur.y += rowH;
        }
        cur.y += 8 * density;
        return;
      }

      // ATS / grouped clean list
      const grouped = new Map<string, string[]>();
      for (const s of items) {
        const cat = s.category.trim() || 'Core';
        const list = grouped.get(cat) || [];
        list.push(s.name.trim());
        grouped.set(cat, list);
      }

      if (grouped.size > 1 && !compact) {
        for (const [cat, list] of grouped.entries()) {
          const lineText = list.join(', ');
          const ctx = getPage(cur.page).ctx;
          ctx.font = `700 ${fs}px ${tpl.bodyFont}`;
          const prefix = `${cat}: `;
          const prefixW = ctx.measureText(prefix).width;
          ctx.font = `400 ${fs}px ${tpl.bodyFont}`;
          const lines = wrapText(ctx, `${prefix}${lineText}`, contentW);
          lines.forEach((ln, li) => {
            ensureSpace(cur, lh);
            const c = getPage(cur.page).ctx;
            if (li === 0 && ln.startsWith(prefix)) {
              c.font = `700 ${fs}px ${tpl.bodyFont}`;
              c.fillStyle = textInk;
              c.fillText(prefix, contentX, cur.y + fs);
              c.font = `400 ${fs}px ${tpl.bodyFont}`;
              c.fillStyle = textBody;
              c.fillText(ln.slice(prefix.length), contentX + prefixW, cur.y + fs);
            } else {
              c.font = `400 ${fs}px ${tpl.bodyFont}`;
              c.fillStyle = textBody;
              c.fillText(ln, contentX, cur.y + fs);
            }
            cur.y += lh;
          });
          cur.y += 1.5;
        }
      } else {
        const ctx = getPage(cur.page).ctx;
        ctx.font = `400 ${fs}px ${tpl.bodyFont}`;
        const lines = wrapText(ctx, items.map((i) => i.name.trim()).join('  ·  '), contentW);
        for (const ln of lines) {
          ensureSpace(cur, lh);
          const c = getPage(cur.page).ctx;
          c.font = `400 ${fs}px ${tpl.bodyFont}`;
          c.fillStyle = textBody;
          c.fillText(ln, contentX, cur.y + fs);
          cur.y += lh;
        }
      }
      cur.y += 10 * density;
      return;
    }

    if (key === 'projects') {
      const items = data.projects.filter((p) => p.name.trim() || p.description.trim());
      if (items.length === 0) return;
      drawHeadingOrRail(36);

      for (const p of items) {
        ensureSpace(cur, 32);
        const ctx = getPage(cur.page).ctx;
        let rightW = 0;
        if (p.period.trim()) {
          ctx.font = `500 ${smallSize}px ${tpl.bodyFont}`;
          rightW = ctx.measureText(p.period.trim()).width + 10;
          ctx.fillStyle = textMuted;
          ctx.textAlign = 'right';
          ctx.fillText(p.period.trim(), contentX + contentW, cur.y + itemTitleSize - 0.3);
          ctx.textAlign = 'left';
        }
        ctx.font = `700 ${itemTitleSize - 0.3}px ${tpl.headingFont}`;
        ctx.fillStyle = textInk;
        const headText = [p.name.trim() || 'Project', p.role.trim()].filter(Boolean).join(' — ');
        const hLines = wrapText(ctx, headText, Math.max(100, contentW - rightW));
        for (const hl of hLines) {
          ctx.fillText(hl, contentX, cur.y + itemTitleSize - 0.3);
          cur.y += itemTitleSize + 2.2;
        }

        const meta = [p.tech.trim(), p.link.trim()].filter(Boolean).join('  ·  ');
        if (meta) {
          ctx.font = `500 ${smallSize - 0.2}px ${tpl.bodyFont}`;
          ctx.fillStyle = accent;
          const mLines = wrapText(ctx, meta, contentW);
          for (const ml of mLines) {
            ctx.fillText(ml, contentX, cur.y + smallSize - 0.2);
            cur.y += smallLH;
          }
        }

        if (p.description.trim()) {
          ctx.font = `400 ${fs}px ${tpl.bodyFont}`;
          const dLines = wrapText(ctx, p.description.trim(), contentW);
          for (const dl of dLines) {
            ensureSpace(cur, lh);
            const c = getPage(cur.page).ctx;
            c.font = `400 ${fs}px ${tpl.bodyFont}`;
            c.fillStyle = textBody;
            c.fillText(dl, contentX, cur.y + fs);
            cur.y += lh;
          }
        }
        cur.y += 7 * density;
      }
      cur.y += 4 * density;
      return;
    }

    if (key === 'certifications') {
      const items = data.certifications.filter((c) => c.name.trim());
      if (items.length === 0) return;
      drawHeadingOrRail(24);
      for (const cert of items) {
        ensureSpace(cur, smallLH * 2 + 4);
        const ctx = getPage(cur.page).ctx;
        ctx.font = `600 ${compact ? smallSize + 0.2 : fs}px ${tpl.bodyFont}`;
        ctx.fillStyle = textInk;
        const nLines = wrapText(ctx, cert.name.trim(), contentW);
        for (const nl of nLines) {
          ctx.fillText(nl, contentX, cur.y + fs);
          cur.y += lh - 1.2;
        }
        const meta = [cert.issuer.trim(), cert.year.trim()].filter(Boolean).join(' · ');
        if (meta) {
          ctx.font = `400 ${smallSize - 0.3}px ${tpl.bodyFont}`;
          ctx.fillStyle = textMuted;
          ctx.fillText(meta, contentX, cur.y + smallSize - 0.3);
          cur.y += smallLH;
        }
        cur.y += 3.5 * density;
      }
      cur.y += 6 * density;
      return;
    }

    if (key === 'languages') {
      const items = data.languages.filter((l) => l.name.trim());
      if (items.length === 0) return;
      drawHeadingOrRail(22);

      if (compact || contentW < 240) {
        for (const lang of items) {
          ensureSpace(cur, smallLH + 4);
          const ctx = getPage(cur.page).ctx;
          ctx.font = `600 ${smallSize + 0.1}px ${tpl.bodyFont}`;
          ctx.fillStyle = textInk;
          ctx.fillText(lang.name.trim(), contentX, cur.y + smallSize);
          if (lang.proficiency.trim()) {
            ctx.font = `400 ${smallSize - 0.3}px ${tpl.bodyFont}`;
            ctx.fillStyle = textMuted;
            ctx.textAlign = 'right';
            ctx.fillText(lang.proficiency.trim(), contentX + contentW, cur.y + smallSize);
            ctx.textAlign = 'left';
          }
          cur.y += smallLH + 2.5;
        }
      } else {
        const ctx = getPage(cur.page).ctx;
        const str = items
          .map((l) => (l.proficiency.trim() ? `${l.name.trim()} (${l.proficiency.trim()})` : l.name.trim()))
          .join('   ·   ');
        ctx.font = `400 ${fs}px ${tpl.bodyFont}`;
        const lines = wrapText(ctx, str, contentW);
        for (const ln of lines) {
          ensureSpace(cur, lh);
          const c = getPage(cur.page).ctx;
          c.font = `400 ${fs}px ${tpl.bodyFont}`;
          c.fillStyle = textBody;
          c.fillText(ln, contentX, cur.y + fs);
          cur.y += lh;
        }
      }
      cur.y += 9 * density;
      return;
    }

    if (key === 'awards') {
      const items = data.awards.filter((a) => a.title.trim());
      if (items.length === 0) return;
      drawHeadingOrRail(22);
      for (const a of items) {
        ensureSpace(cur, smallLH * 2 + 3);
        const ctx = getPage(cur.page).ctx;
        ctx.font = `600 ${compact ? smallSize + 0.2 : fs}px ${tpl.bodyFont}`;
        ctx.fillStyle = textInk;
        const lines = wrapText(ctx, a.title.trim(), contentW);
        for (const ln of lines) {
          ctx.fillText(ln, contentX, cur.y + fs);
          cur.y += lh - 1;
        }
        const meta = [a.issuer.trim(), a.year.trim()].filter(Boolean).join(' · ');
        if (meta) {
          ctx.font = `400 ${smallSize - 0.3}px ${tpl.bodyFont}`;
          ctx.fillStyle = textMuted;
          ctx.fillText(meta, contentX, cur.y + smallSize - 0.3);
          cur.y += smallLH;
        }
        cur.y += 3 * density;
      }
      cur.y += 6 * density;
      return;
    }

    if (key === 'references') {
      const items = data.references.filter((r) => r.name.trim());
      if (items.length === 0) return;
      drawHeadingOrRail(28);
      for (const ref of items) {
        ensureSpace(cur, smallLH * 3 + 4);
        const ctx = getPage(cur.page).ctx;
        ctx.font = `700 ${compact ? smallSize + 0.3 : fs}px ${tpl.bodyFont}`;
        ctx.fillStyle = textInk;
        ctx.fillText(ref.name.trim(), contentX, cur.y + fs);
        cur.y += lh - 1;
        const sub = [ref.title.trim(), ref.company.trim()].filter(Boolean).join(', ');
        if (sub) {
          ctx.font = `500 ${smallSize - 0.2}px ${tpl.bodyFont}`;
          ctx.fillStyle = textBody;
          const sLines = wrapText(ctx, sub, contentW);
          for (const sl of sLines) {
            ctx.fillText(sl, contentX, cur.y + smallSize);
            cur.y += smallLH;
          }
        }
        if (ref.contact.trim()) {
          ctx.font = `400 ${smallSize - 0.3}px ${tpl.bodyFont}`;
          ctx.fillStyle = textMuted;
          const cLines = wrapText(ctx, ref.contact.trim(), contentW);
          for (const cl of cLines) {
            ctx.fillText(cl, contentX, cur.y + smallSize);
            cur.y += smallLH;
          }
        }
        cur.y += 5 * density;
      }
      cur.y += 4 * density;
    }
  };

  // ── Layout Execution ───────────────────────────────────────────────────────
  const orderedActive = data.sectionOrder.filter((k) => hasSectionContent(data, k));

  if (hasSidebar) {
    const sbPad = 20;
    const sbX = isLeftSidebar ? sbPad : pageW - sidebarW + sbPad;
    const sbW = sidebarW - sbPad * 2;
    const mainPad = 28;
    const mainX = isLeftSidebar ? sidebarW + mainPad : 34;
    const mainW = pageW - sidebarW - mainPad - 34;

    const sbCur: Cursor = {
      page: 0,
      y: 28,
      x: sbX,
      w: sbW,
      topY: 28,
      bottomY: pageH - bottomMargin,
      onDark: sidebarIsDark,
    };

    // Sidebar Photo
    if (photoImg) {
      const pSize = 82;
      drawCroppedPhoto(
        page0,
        photoImg,
        sbX + (sbW - pSize) / 2,
        sbCur.y,
        pSize,
        tpl.photoShape,
        accent,
        2
      );
      sbCur.y += pSize + 16;
    }

    // Sidebar Contact Block
    if (contacts.length > 0) {
      sbCur.y = drawSectionHeading(page0, 'Contact', sbX, sbCur.y, sbW, {
        onDark: sidebarIsDark,
        compact: true,
      });
      for (const c of contacts) {
        page0.font = `700 ${7 * density}px ${tpl.bodyFont}`;
        page0.fillStyle = sidebarIsDark ? accent : primary;
        page0.fillText(c.label.toUpperCase(), sbX, sbCur.y + 7);
        sbCur.y += 9.5;
        page0.font = `400 ${7.8 * density}px ${tpl.bodyFont}`;
        page0.fillStyle = onSidebarMuted;
        const lines = wrapText(page0, c.value, sbW);
        for (const ln of lines) {
          page0.fillText(ln, sbX, sbCur.y + 7.5);
          sbCur.y += 10.6;
        }
        sbCur.y += 3.5;
      }
      sbCur.y += 10;
    }

    // Main column Name + Title header
    const mainCur: Cursor = {
      page: 0,
      y: 30,
      x: mainX,
      w: mainW,
      topY: 30,
      bottomY: pageH - bottomMargin,
      onDark: false,
    };

    page0.font = `700 ${24.5 * density}px ${tpl.headingFont}`;
    page0.fillStyle = primary;
    const nameLines = wrapText(page0, fullName, mainW);
    for (const ln of nameLines) {
      page0.fillText(ln, mainX, mainCur.y + 22);
      mainCur.y += 26 * density;
    }
    page0.font = `600 ${10.8 * density}px ${tpl.bodyFont}`;
    page0.fillStyle = accent;
    page0.fillText(jobTitle, mainX, mainCur.y + 8);
    mainCur.y += 16 * density;

    page0.fillStyle = rgba(primary, 0.16);
    page0.fillRect(mainX, mainCur.y, mainW, 1);
    page0.fillStyle = accent;
    page0.fillRect(mainX, mainCur.y, 44, 2);
    mainCur.y += 18 * density;

    // Also include a crisp fallback sidebar color check for unused lint
    void onSidebar;

    const sidebarKeys = orderedActive.filter((k) => SIDEBAR_SECTIONS.has(k));
    const mainKeys = orderedActive.filter((k) => !SIDEBAR_SECTIONS.has(k));

    for (const k of sidebarKeys) {
      renderSection(sbCur, k, true);
    }
    for (const k of mainKeys) {
      renderSection(mainCur, k, false);
    }
  } else if (isSplit) {
    const padX = 36;
    const gap = 22;
    const leftW = (pageW - padX * 2 - gap) * 0.65;
    const rightW = pageW - padX * 2 - gap - leftW;

    const leftCur: Cursor = {
      page: 0,
      y: mainStartY,
      x: padX,
      w: leftW,
      topY: mainStartY,
      bottomY: pageH - bottomMargin,
      onDark: false,
    };
    const rightCur: Cursor = {
      page: 0,
      y: mainStartY,
      x: padX + leftW + gap,
      w: rightW,
      topY: mainStartY,
      bottomY: pageH - bottomMargin,
      onDark: false,
    };

    const rightKeys = orderedActive.filter((k) => SIDEBAR_SECTIONS.has(k));
    const leftKeys = orderedActive.filter((k) => !SIDEBAR_SECTIONS.has(k));

    for (const k of leftKeys) renderSection(leftCur, k, false);
    for (const k of rightKeys) renderSection(rightCur, k, true);

    // Subtle vertical divider on page 0
    page0.fillStyle = rgba(primary, 0.12);
    page0.fillRect(padX + leftW + gap / 2, mainStartY, 0.8, pageH - mainStartY - bottomMargin);
  } else {
    const padX = isBordered ? 42 : 38;
    const mainCur: Cursor = {
      page: 0,
      y: mainStartY,
      x: padX,
      w: pageW - padX * 2,
      topY: mainStartY,
      bottomY: pageH - bottomMargin,
      onDark: false,
    };

    for (const k of orderedActive) {
      renderSection(mainCur, k, false);
    }
  }

  // ── Subtle Page Numbers (only if multi-page) ───────────────────────────────
  if (pages.length > 1) {
    pages.forEach((p, idx) => {
      const c = p.ctx;
      c.font = `500 7.5px ${tpl.bodyFont}`;
      c.fillStyle = inkMuted;
      c.textAlign = 'right';
      const rightX = isBordered ? pageW - 34 : pageW - 28;
      c.fillText(`Page ${idx + 1} of ${pages.length}`, rightX, pageH - 16);
      c.textAlign = 'left';
    });
  }

  return pages.map((p) => p.canvas);
}

// ── High-Resolution PDF Exporter ─────────────────────────────────────────────

export async function generateCvPdf(
  data: CvData,
  onProgress?: (percent: number, status: string) => void
): Promise<{ blob: Blob; fileName: string; pageCount: number }> {
  onProgress?.(18, 'Preparing typography & layout...');
  const canvases = await renderCvPagesToCanvases(data, 2.35);

  onProgress?.(55, `Building ${canvases.length}-page print PDF...`);
  const pdfDoc = await PDFDocument.create();
  const { width, height } = getPaperDimensionsPt(data.paperSize);

  const safeName = (data.personal.fullName.trim() || 'Resume').replace(/[^a-zA-Z0-9_-]+/g, '_');
  pdfDoc.setTitle(`${data.personal.fullName.trim() || 'Curriculum Vitae'} — CV`);
  pdfDoc.setAuthor(data.personal.fullName.trim() || 'PaperLink User');
  pdfDoc.setCreator('PaperLink CV Designer');
  pdfDoc.setProducer('PaperLink Studio');

  for (let i = 0; i < canvases.length; i++) {
    const dataUrl = canvases[i].toDataURL('image/png', 1.0);
    const pngBytes = await fetch(dataUrl).then((r) => r.arrayBuffer());
    const embedded = await pdfDoc.embedPng(pngBytes);
    const page = pdfDoc.addPage([width, height]);
    page.drawImage(embedded, { x: 0, y: 0, width, height });
    onProgress?.(55 + Math.round(((i + 1) / canvases.length) * 35), `Embedding page ${i + 1}...`);
  }

  const pdfBytes = await pdfDoc.save();
  const blob = new Blob([pdfBytes as unknown as BlobPart], { type: 'application/pdf' });
  onProgress?.(100, 'CV PDF ready');

  return {
    blob,
    fileName: `${safeName}_CV_${data.templateId}.pdf`,
    pageCount: canvases.length,
  };
}

// ── Editable Word (.docx) Exporter ───────────────────────────────────────────

export async function generateCvDocx(
  data: CvData
): Promise<{ blob: Blob; fileName: string }> {
  const primaryHex = (data.primaryColor || '#0F2942').replace('#', '').toUpperCase();
  const accentHex = (data.accentColor || '#475569').replace('#', '').toUpperCase();
  const contacts = collectContactLines(data.personal);

  const children: Paragraph[] = [
    new Paragraph({
      alignment: AlignmentType.LEFT,
      spacing: { after: 60 },
      children: [
        new TextRun({
          text: data.personal.fullName.trim() || 'Your Full Name',
          bold: true,
          size: 40,
          color: primaryHex,
        }),
      ],
    }),
    new Paragraph({
      spacing: { after: 100 },
      children: [
        new TextRun({
          text: data.personal.jobTitle.trim() || 'Professional Title',
          size: 24,
          color: accentHex,
        }),
      ],
    }),
  ];

  if (contacts.length > 0) {
    children.push(
      new Paragraph({
        spacing: { after: 220 },
        border: {
          bottom: { style: BorderStyle.SINGLE, size: 8, color: primaryHex },
        },
        children: [
          new TextRun({
            text: contacts.map((c) => c.value).join('  |  '),
            size: 18,
            color: '475569',
          }),
        ],
      })
    );
  }

  const pushHeading = (title: string) => {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 220, after: 80 },
        border: {
          bottom: { style: BorderStyle.SINGLE, size: 4, color: accentHex },
        },
        children: [
          new TextRun({
            text: title.toUpperCase(),
            bold: true,
            size: 21,
            color: primaryHex,
          }),
        ],
      })
    );
  };

  for (const key of data.sectionOrder) {
    if (!hasSectionContent(data, key)) continue;
    const title = data.sectionTitles[key] || DEFAULT_SECTION_TITLES[key];
    pushHeading(title);

    if (key === 'summary') {
      children.push(
        new Paragraph({
          spacing: { after: 120 },
          children: [new TextRun({ text: data.personal.summary.trim(), size: 20, color: '1E293B' })],
        })
      );
    } else if (key === 'experience') {
      for (const e of data.experience) {
        if (!e.role.trim() && !e.company.trim()) continue;
        const dates = [e.startDate.trim(), e.current ? 'Present' : e.endDate.trim()]
          .filter(Boolean)
          .join(' – ');
        children.push(
          new Paragraph({
            spacing: { before: 100, after: 30 },
            children: [
              new TextRun({ text: e.role.trim(), bold: true, size: 22, color: '0F172A' }),
              new TextRun({
                text: e.company.trim() ? `  —  ${e.company.trim()}` : '',
                bold: true,
                size: 20,
                color: accentHex,
              }),
              new TextRun({ text: dates ? `   (${dates})` : '', size: 18, color: '64748B' }),
            ],
          })
        );
        if (e.location.trim()) {
          children.push(
            new Paragraph({
              spacing: { after: 40 },
              children: [new TextRun({ text: e.location.trim(), italics: true, size: 18, color: '64748B' })],
            })
          );
        }
        for (const b of e.bullets) {
          if (!b.trim()) continue;
          children.push(
            new Paragraph({
              bullet: { level: 0 },
              spacing: { after: 35 },
              children: [new TextRun({ text: b.trim(), size: 19, color: '334155' })],
            })
          );
        }
      }
    } else if (key === 'education') {
      for (const ed of data.education) {
        if (!ed.degree.trim() && !ed.institution.trim()) continue;
        const dates = [ed.startDate.trim(), ed.endDate.trim()].filter(Boolean).join(' – ');
        children.push(
          new Paragraph({
            spacing: { before: 80, after: 25 },
            children: [
              new TextRun({ text: ed.degree.trim(), bold: true, size: 21, color: '0F172A' }),
              new TextRun({
                text: ed.institution.trim() ? `  ·  ${ed.institution.trim()}` : '',
                size: 19,
                color: '334155',
              }),
              new TextRun({ text: dates ? `  (${dates})` : '', size: 18, color: '64748B' }),
            ],
          })
        );
        const extra = [ed.gpa.trim() ? `GPA ${ed.gpa.trim()}` : '', ed.details.trim()]
          .filter(Boolean)
          .join(' — ');
        if (extra) {
          children.push(
            new Paragraph({
              spacing: { after: 50 },
              children: [new TextRun({ text: extra, size: 18, color: '475569' })],
            })
          );
        }
      }
    } else if (key === 'skills') {
      const grouped = new Map<string, string[]>();
      for (const s of data.skills) {
        if (!s.name.trim()) continue;
        const cat = s.category.trim() || 'Core';
        const arr = grouped.get(cat) || [];
        arr.push(s.name.trim());
        grouped.set(cat, arr);
      }
      for (const [cat, list] of grouped.entries()) {
        children.push(
          new Paragraph({
            spacing: { after: 45 },
            children: [
              new TextRun({ text: `${cat}: `, bold: true, size: 19, color: '0F172A' }),
              new TextRun({ text: list.join(', '), size: 19, color: '334155' }),
            ],
          })
        );
      }
    } else if (key === 'projects') {
      for (const p of data.projects) {
        if (!p.name.trim()) continue;
        children.push(
          new Paragraph({
            spacing: { before: 80, after: 25 },
            children: [
              new TextRun({ text: p.name.trim(), bold: true, size: 20, color: '0F172A' }),
              new TextRun({ text: p.tech.trim() ? `  [${p.tech.trim()}]` : '', size: 18, color: accentHex }),
              new TextRun({ text: p.period.trim() ? `  (${p.period.trim()})` : '', size: 18, color: '64748B' }),
            ],
          })
        );
        if (p.description.trim()) {
          children.push(
            new Paragraph({
              spacing: { after: 50 },
              children: [new TextRun({ text: p.description.trim(), size: 19, color: '334155' })],
            })
          );
        }
      }
    } else if (key === 'certifications') {
      for (const c of data.certifications) {
        if (!c.name.trim()) continue;
        children.push(
          new Paragraph({
            bullet: { level: 0 },
            spacing: { after: 30 },
            children: [
              new TextRun({ text: c.name.trim(), bold: true, size: 19, color: '0F172A' }),
              new TextRun({
                text: [c.issuer.trim(), c.year.trim()].filter(Boolean).length
                  ? ` — ${[c.issuer.trim(), c.year.trim()].filter(Boolean).join(', ')}`
                  : '',
                size: 18,
                color: '475569',
              }),
            ],
          })
        );
      }
    } else if (key === 'languages') {
      children.push(
        new Paragraph({
          spacing: { after: 60 },
          children: [
            new TextRun({
              text: data.languages
                .filter((l) => l.name.trim())
                .map((l) => (l.proficiency.trim() ? `${l.name.trim()} (${l.proficiency.trim()})` : l.name.trim()))
                .join('   ·   '),
              size: 19,
              color: '334155',
            }),
          ],
        })
      );
    } else if (key === 'awards') {
      for (const a of data.awards) {
        if (!a.title.trim()) continue;
        children.push(
          new Paragraph({
            bullet: { level: 0 },
            spacing: { after: 30 },
            children: [
              new TextRun({ text: a.title.trim(), bold: true, size: 19, color: '0F172A' }),
              new TextRun({
                text: [a.issuer.trim(), a.year.trim()].filter(Boolean).length
                  ? ` — ${[a.issuer.trim(), a.year.trim()].filter(Boolean).join(', ')}`
                  : '',
                size: 18,
                color: '475569',
              }),
            ],
          })
        );
      }
    } else if (key === 'references') {
      for (const r of data.references) {
        if (!r.name.trim()) continue;
        children.push(
          new Paragraph({
            spacing: { after: 45 },
            children: [
              new TextRun({ text: r.name.trim(), bold: true, size: 19, color: '0F172A' }),
              new TextRun({
                text: [r.title.trim(), r.company.trim(), r.contact.trim()].filter(Boolean).length
                  ? ` — ${[r.title.trim(), r.company.trim(), r.contact.trim()].filter(Boolean).join(' · ')}`
                  : '',
                size: 18,
                color: '475569',
              }),
            ],
          })
        );
      }
    }
  }

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: { top: 720, right: 720, bottom: 720, left: 720 },
          },
        },
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const safeName = (data.personal.fullName.trim() || 'Resume').replace(/[^a-zA-Z0-9_-]+/g, '_');
  return {
    blob,
    fileName: `${safeName}_CV.docx`,
  };
}
