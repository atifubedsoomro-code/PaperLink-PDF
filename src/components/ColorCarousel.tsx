import React, { useRef, useState } from 'react';
import {
  BrandKitPreset,
  CoverBorderStyle,
  CoverData,
  CustomStampPreset,
  FontStyle,
  QRPosition,
} from '../types';
import { PRESET_IMAGES, COVER_THEMES } from '../constants/themes';
import { CustomStampSection } from './CustomStampSection';
import { FieldPreviewButton } from './FieldPreviewButton';
import {
  Palette,
  Type,
  Upload,
  Check,
  RotateCcw,
  Image as ImageIcon,
  QrCode,
  Bookmark,
  Trash2,
  ShieldCheck,
  Stamp,
  Bold,
  Italic,
  Underline,
  List,
  PenTool,
  Square,
  Move,
  Sparkles,
  Loader2,
  ChevronDown,
  LayoutGrid,
} from 'lucide-react';

interface CompactAccordionProps {
  title: string;
  icon?: React.ReactNode;
  badge?: string;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}

const CompactAccordion: React.FC<CompactAccordionProps> = ({
  title,
  icon,
  badge,
  open,
  onToggle,
  children,
}) => (
  <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/70 overflow-hidden">
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-zinc-100/70 dark:hover:bg-zinc-900/60 transition-colors cursor-pointer"
    >
      <span className="text-xs font-bold text-zinc-900 dark:text-white flex items-center gap-1.5 min-w-0">
        {icon}
        <span className="truncate">{title}</span>
      </span>
      <span className="flex items-center gap-2 shrink-0">
        {badge && (
          <span className="px-1.5 py-0.5 rounded bg-yellow-400/15 border border-yellow-400/35 text-[10px] font-bold text-amber-700 dark:text-yellow-400 tabular-nums whitespace-nowrap">
            {badge}
          </span>
        )}
        <ChevronDown
          className={`w-4 h-4 text-zinc-500 transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </span>
    </button>
    {open && (
      <div className="px-3.5 pb-3.5 pt-2.5 border-t border-zinc-200/80 dark:border-zinc-800/80 space-y-2.5">
        {children}
      </div>
    )}
  </div>
);

interface ColorPreset {
  id: string;
  name: string;
  primary: string;
  accent: string;
  titleColor: string;
  subtitleColor: string;
}

const COLOR_PRESETS: ColorPreset[] = [
  {
    id: 'electric-yellow',
    name: 'Yellow & Ink',
    primary: '#09090b',
    accent: '#facc15',
    titleColor: '#facc15',
    subtitleColor: '#fde047',
  },
  {
    id: 'executive-slate',
    name: 'Slate Blue',
    primary: '#0f172a',
    accent: '#3b82f6',
    titleColor: '#0f172a',
    subtitleColor: '#2563eb',
  },
  {
    id: 'academic-navy-gold',
    name: 'Academic Navy',
    primary: '#1e3a8a',
    accent: '#ca8a04',
    titleColor: '#1e3a8a',
    subtitleColor: '#b45309',
  },
  {
    id: 'burgundy-heritage',
    name: 'Burgundy Crest',
    primary: '#7f1d1d',
    accent: '#d97706',
    titleColor: '#7f1d1d',
    subtitleColor: '#b45309',
  },
  {
    id: 'imperial-crimson',
    name: 'Crimson',
    primary: '#18181b',
    accent: '#dc2626',
    titleColor: '#18181b',
    subtitleColor: '#dc2626',
  },
  {
    id: 'emerald-eco',
    name: 'Forest Green',
    primary: '#064e3b',
    accent: '#10b981',
    titleColor: '#064e3b',
    subtitleColor: '#059669',
  },
  {
    id: 'teal-executive',
    name: 'Teal Advisory',
    primary: '#134e4a',
    accent: '#14b8a6',
    titleColor: '#115e59',
    subtitleColor: '#0d9488',
  },
  {
    id: 'royal-indigo',
    name: 'Deep Indigo',
    primary: '#1e1b4b',
    accent: '#6366f1',
    titleColor: '#1e1b4b',
    subtitleColor: '#4f46e5',
  },
  {
    id: 'luxury-gold',
    name: 'Obsidian Gold',
    primary: '#09090b',
    accent: '#d97706',
    titleColor: '#fbbf24',
    subtitleColor: '#fde68a',
  },
  {
    id: 'charcoal-coral',
    name: 'Charcoal Coral',
    primary: '#18181b',
    accent: '#f43f5e',
    titleColor: '#18181b',
    subtitleColor: '#e11d48',
  },
  {
    id: 'royal-plum',
    name: 'Royal Plum',
    primary: '#4c1d95',
    accent: '#ec4899',
    titleColor: '#4c1d95',
    subtitleColor: '#db2777',
  },
  {
    id: 'ocean-cyan',
    name: 'Cyber Cyan',
    primary: '#020617',
    accent: '#06b6d4',
    titleColor: '#22d3ee',
    subtitleColor: '#67e8f9',
  },
  {
    id: 'warm-terracotta',
    name: 'Terracotta',
    primary: '#7c2d12',
    accent: '#f97316',
    titleColor: '#7c2d12',
    subtitleColor: '#ea580c',
  },
  {
    id: 'espresso-brass',
    name: 'Espresso Brass',
    primary: '#292524',
    accent: '#a16207',
    titleColor: '#292524',
    subtitleColor: '#92400e',
  },
  {
    id: 'mint-sage',
    name: 'Nordic Sage',
    primary: '#1e293b',
    accent: '#22c55e',
    titleColor: '#1e293b',
    subtitleColor: '#16a34a',
  },
  {
    id: 'steel-titanium',
    name: 'Steel Monochrome',
    primary: '#111827',
    accent: '#64748b',
    titleColor: '#0f172a',
    subtitleColor: '#475569',
  },
];

interface ColorCarouselProps {
  coverData: CoverData;
  onChange: (updated: CoverData) => void;
  brandKits?: BrandKitPreset[];
  onSaveBrandKit?: (name: string) => void;
  onApplyBrandKit?: (kit: BrandKitPreset) => void;
  onDeleteBrandKit?: (id: string) => void;
  stampPresets?: CustomStampPreset[];
  onSaveStampPreset?: (preset: CustomStampPreset) => Promise<CustomStampPreset>;
  onDeleteStampPreset?: (presetId: string) => Promise<void>;
  userEmail?: string;
  savedSignatureUrl?: string;
  savedProfileName?: string;
  onOpenProfile?: () => void;
  hasUploadedDoc?: boolean;
  isAnalyzingDoc?: boolean;
  onAutoAnalyzeFromFile?: () => void;
  onPreviewCover?: () => void;
  isPreparingPreview?: boolean;
}

export const ColorCarousel: React.FC<ColorCarouselProps> = ({
  coverData,
  onChange,
  brandKits = [],
  onSaveBrandKit,
  onApplyBrandKit,
  onDeleteBrandKit,
  stampPresets = [],
  onSaveStampPreset,
  onDeleteStampPreset,
  userEmail = '',
  savedSignatureUrl,
  savedProfileName,
  onOpenProfile,
  hasUploadedDoc = false,
  isAnalyzingDoc = false,
  onAutoAnalyzeFromFile,
  onPreviewCover,
  isPreparingPreview = false,
}) => {
  const [subTab, setSubTab] = useState<'details' | 'colors' | 'branding'>('details');
  const [newKitName, setNewKitName] = useState('');
  const [showKitSaveInput, setShowKitSaveInput] = useState(false);
  const [openBrandKits, setOpenBrandKits] = useState(false);
  const [openFooterStamp, setOpenFooterStamp] = useState(false);
  const [openTypographySize, setOpenTypographySize] = useState(false);
  const [openPageBorder, setOpenPageBorder] = useState(false);
  const [openSignature, setOpenSignature] = useState(false);
  const [openBackgroundArt, setOpenBackgroundArt] = useState(false);
  const [openPagesStamper, setOpenPagesStamper] = useState(false);
  const [openCustomStamps, setOpenCustomStamps] = useState(false);
  const [dirtyFields, setDirtyFields] = useState<Record<string, boolean>>({});
  const customLogoInputRef = useRef<HTMLInputElement>(null);
  const customBgInputRef = useRef<HTMLInputElement>(null);
  const includeQr = coverData.includeQr !== false;
  const isAutoLayout = coverData.autoLayout !== false;
  const activeTheme = COVER_THEMES.find((t) => t.id === coverData.themeId) || COVER_THEMES[0];

  const markDirty = (key: string) =>
    setDirtyFields((prev) => (prev[key] ? prev : { ...prev, [key]: true }));

  const renderFieldPreview = (key: string, title = 'Preview cover with this change') => (
    <FieldPreviewButton
      visible={Boolean(dirtyFields[key]) && Boolean(onPreviewCover)}
      loading={isPreparingPreview}
      title={title}
      onClick={() => onPreviewCover?.()}
    />
  );

  const applyPreset = (preset: ColorPreset) => {
    markDirty('colorPreset');
    onChange({
      ...coverData,
      primaryColor: preset.primary,
      accentColor: preset.accent,
      titleColor: preset.titleColor,
      subtitleColor: preset.subtitleColor,
    });
  };

  const updateField = <K extends keyof CoverData>(
    field: K,
    value: CoverData[K],
    dirtyKey?: string
  ) => {
    markDirty(dirtyKey || String(field));
    onChange({
      ...coverData,
      [field]: value,
    });
  };

  const handleImageFile = (
    e: React.ChangeEvent<HTMLInputElement>,
    onLoaded: (dataUrl: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      if (event.target?.result) onLoaded(event.target.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleConfirmSaveKit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newKitName.trim() || coverData.organization || 'My Brand Kit';
    onSaveBrandKit?.(trimmed);
    setNewKitName('');
    setShowKitSaveInput(false);
  };

  const fonts: { id: FontStyle; name: string }[] = [
    { id: 'inter', name: 'Plus Jakarta / Clean Sans' },
    { id: 'playfair', name: 'Playfair Display (Editorial Serif)' },
    { id: 'space', name: 'Geometric Tech Sans' },
    { id: 'mono', name: 'JetBrains Mono (Technical)' },
    { id: 'merriweather', name: 'Merriweather (Academic Serif)' },
    { id: 'montserrat', name: 'Montserrat (Bold Headline)' },
    { id: 'oswald', name: 'Oswald (Condensed Headline)' },
  ];

  return (
    <div className="bg-white dark:bg-[var(--pl-surface)] rounded-2xl border border-zinc-200 dark:border-zinc-800 p-4 space-y-3.5 shadow-xs">
      {/* Header & Section Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-yellow-400/15 text-amber-700 dark:text-yellow-400 border border-yellow-400/30">
            Step 3
          </span>
          <h3 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-white">
            Customize Cover
          </h3>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 shrink-0 overflow-x-auto scrollbar-none">
          {[
            { id: 'details' as const, label: '1. Text' },
            { id: 'colors' as const, label: '2. Colors & Font' },
            { id: 'branding' as const, label: includeQr ? '3. Logo, QR & Extras' : '3. Logo & Extras' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                subTab === tab.id
                  ? 'bg-yellow-400 text-black font-bold'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Auto-Layout Engine Bar */}
      <div className="px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/80 dark:bg-zinc-950/70 flex flex-wrap items-center justify-between gap-2.5">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-xs font-bold text-zinc-900 dark:text-white">
            <LayoutGrid className="w-3.5 h-3.5 text-amber-600 dark:text-yellow-400 shrink-0" />
            <span>Auto-Layout Spacing</span>
          </div>
          <p className="text-[11px] text-zinc-600 dark:text-zinc-400 truncate mt-0.5">
            {activeTheme.name} · {coverData.paperSize === 'letter' ? 'US Letter' : 'A4'} ·{' '}
            {isAutoLayout ? 'Auto-prevents text & logo overlap' : 'Manual drag placement active'}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {renderFieldPreview('autoLayout', 'Preview updated layout')}
          <button
            type="button"
            role="switch"
            aria-checked={isAutoLayout}
            onClick={() => {
              markDirty('autoLayout');
              onChange({
                ...coverData,
                autoLayout: !isAutoLayout,
                ...(isAutoLayout ? {} : { elementOffsets: undefined }),
              });
            }}
            className={`px-3 py-1 rounded-lg text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              isAutoLayout
                ? 'border-yellow-400 bg-yellow-400 text-black'
                : 'border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:border-yellow-400'
            }`}
          >
            {isAutoLayout ? 'Auto-Layout On' : 'Manual Mode'}
          </button>
        </div>
      </div>

      {/* Brand Kit Quick Bar (Collapsed by default) */}
      {onSaveBrandKit && (
        <CompactAccordion
          title="Brand Kit Presets"
          icon={<Bookmark className="w-3.5 h-3.5 text-amber-600 dark:text-yellow-400 shrink-0" />}
          badge={brandKits.length > 0 ? `${brandKits.length} saved` : undefined}
          open={openBrandKits}
          onToggle={() => setOpenBrandKits((prev) => !prev)}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            {!showKitSaveInput ? (
              <button
                type="button"
                onClick={() => setShowKitSaveInput(true)}
                className="text-xs font-semibold text-amber-700 dark:text-yellow-400 hover:underline cursor-pointer"
              >
                + Save current style as kit
              </button>
            ) : (
              <form onSubmit={handleConfirmSaveKit} className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={newKitName}
                  onChange={(e) => setNewKitName(e.target.value)}
                  placeholder="Kit name (e.g. Acme Corp)"
                  className="px-2.5 py-1 text-xs rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-white focus:border-yellow-400 focus:outline-none w-44"
                />
                <button
                  type="submit"
                  className="px-2.5 py-1 rounded-lg bg-yellow-400 hover:bg-yellow-300 text-black font-bold text-xs cursor-pointer"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => setShowKitSaveInput(false)}
                  className="px-2 py-1 text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
              </form>
            )}
          </div>

          {brandKits.length > 0 ? (
            <div className="flex items-center gap-2 overflow-x-auto pb-0.5 scrollbar-none">
              {brandKits.map((kit) => (
                <div
                  key={kit.id}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs shrink-0"
                >
                  <button
                    type="button"
                    onClick={() => {
                      markDirty('brandKit');
                      onApplyBrandKit?.(kit);
                    }}
                    className="inline-flex items-center gap-1.5 font-semibold text-zinc-800 dark:text-zinc-200 hover:text-amber-600 dark:hover:text-yellow-400 cursor-pointer"
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-zinc-300 dark:border-zinc-700"
                      style={{ backgroundColor: kit.accentColor }}
                    />
                    <span>{kit.name}</span>
                  </button>
                  {onDeleteBrandKit && (
                    <button
                      type="button"
                      onClick={() => onDeleteBrandKit(kit.id)}
                      aria-label={`Delete ${kit.name}`}
                      className="text-zinc-400 hover:text-red-500 ml-1 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              ))}
              {renderFieldPreview('brandKit')}
            </div>
          ) : (
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              Save your logo, fonts, and palette to reuse across documents.
            </p>
          )}
        </CompactAccordion>
      )}

      {/* TAB 1: PALETTE, COLORS & FONT */}
      {subTab === 'colors' && (
        <div className="space-y-3.5">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-amber-700 dark:text-yellow-400 flex items-center gap-1.5">
                <Palette className="w-3.5 h-3.5" />
                Color Presets
              </span>
              {renderFieldPreview('colorPreset')}
            </div>

            <div className="flex items-center gap-2.5 overflow-x-auto pb-2 pt-1 scrollbar-none">
              {COLOR_PRESETS.map((preset) => {
                const isSelected =
                  coverData.accentColor === preset.accent &&
                  coverData.titleColor === preset.titleColor;

                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset)}
                    className={`flex-shrink-0 p-3 rounded-xl border text-left transition-colors cursor-pointer flex flex-col justify-between w-36 h-22 relative ${
                      isSelected
                        ? 'border-yellow-400 bg-yellow-400/10 dark:bg-zinc-900'
                        : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 hover:border-zinc-400 dark:hover:border-zinc-700'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span
                        className="w-4 h-4 rounded-full border border-zinc-300 dark:border-white/20"
                        style={{ backgroundColor: preset.accent }}
                      />
                      <span
                        className="w-4 h-4 rounded-full border border-zinc-300 dark:border-white/20"
                        style={{ backgroundColor: preset.titleColor }}
                      />
                      <span
                        className="w-4 h-4 rounded-full border border-zinc-300 dark:border-zinc-700"
                        style={{ backgroundColor: preset.primary }}
                      />
                    </div>

                    <div>
                      <h4 className="text-xs font-bold text-zinc-900 dark:text-white truncate">{preset.name}</h4>
                      <span
                        className="text-[11px] font-mono truncate block font-semibold"
                        style={{ color: preset.accent === '#facc15' ? '#a16207' : preset.accent }}
                      >
                        {preset.accent}
                      </span>
                    </div>

                    {isSelected && (
                      <div className="absolute top-2 right-2 w-4 h-4 rounded-full bg-yellow-400 text-black flex items-center justify-center">
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="p-3.5 bg-zinc-50 dark:bg-zinc-950 rounded-xl border border-zinc-200 dark:border-zinc-800 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-zinc-900 dark:text-white">Custom Colors</span>
              <div className="flex items-center gap-2">
                {renderFieldPreview('customColors')}
                <button
                  type="button"
                  onClick={() => {
                    markDirty('customColors');
                    onChange({
                      ...coverData,
                      titleColor: undefined,
                      subtitleColor: undefined,
                      textColor: undefined,
                    });
                  }}
                  className="text-[11px] text-zinc-600 dark:text-zinc-400 hover:text-amber-600 dark:hover:text-yellow-400 flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset defaults
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              {[
                {
                  label: 'Title',
                  value: coverData.titleColor || coverData.primaryColor,
                  onPick: (val: string) => updateField('titleColor', val, 'customColors'),
                },
                {
                  label: 'Accent',
                  value: coverData.accentColor,
                  onPick: (val: string) => updateField('accentColor', val, 'customColors'),
                },
                {
                  label: 'Subtitle',
                  value: coverData.subtitleColor || coverData.accentColor,
                  onPick: (val: string) => updateField('subtitleColor', val, 'customColors'),
                },
                {
                  label: 'Body',
                  value: coverData.textColor || '#334155',
                  onPick: (val: string) => updateField('textColor', val, 'customColors'),
                },
              ].map((c) => (
                <div key={c.label}>
                  <span className="text-[11px] text-zinc-600 dark:text-zinc-400 block mb-1">{c.label}</span>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="color"
                      value={c.value}
                      onChange={(e) => c.onPick(e.target.value)}
                      className="w-6 h-6 rounded border border-zinc-300 dark:border-zinc-700 bg-transparent cursor-pointer"
                    />
                    <span className="font-mono text-[10px] text-zinc-900 dark:text-white uppercase">{c.value}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5">
                  <Type className="w-3.5 h-3.5 text-amber-600 dark:text-yellow-400" />
                  Font Family
                </label>
                {renderFieldPreview('font')}
              </div>
              <select
                value={coverData.font}
                onChange={(e) => updateField('font', e.target.value as FontStyle)}
                className="w-full px-3 py-1.5 text-xs bg-white dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 rounded-lg text-zinc-900 dark:text-white font-medium focus:border-yellow-400 focus:outline-none cursor-pointer"
              >
                {fonts.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Paper Size
                </label>
                {renderFieldPreview('paperSize')}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(['a4', 'letter'] as const).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => updateField('paperSize', sz)}
                    className={`py-1.5 px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
                      coverData.paperSize === sz
                        ? 'border-yellow-400 bg-yellow-400/15 text-amber-800 dark:text-yellow-300 font-bold'
                        : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                    }`}
                  >
                    {sz === 'a4' ? 'A4 Print' : 'US Letter'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Font Size Controls (Collapsed by default) */}
          <CompactAccordion
            title="Typography Sizing"
            icon={<Type className="w-3.5 h-3.5 text-amber-600 dark:text-yellow-400 shrink-0" />}
            badge={
              coverData.titleFontSize || coverData.subtitleFontSize || coverData.summaryFontSize
                ? 'Custom'
                : undefined
            }
            open={openTypographySize}
            onToggle={() => setOpenTypographySize((prev) => !prev)}
          >
            {(coverData.titleFontSize || coverData.subtitleFontSize || coverData.summaryFontSize) && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    markDirty('titleFontSize');
                    onChange({
                      ...coverData,
                      titleFontSize: undefined,
                      subtitleFontSize: undefined,
                      summaryFontSize: undefined,
                    });
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-yellow-400 hover:underline cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset sizes</span>
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <div className="flex items-center justify-between gap-1 text-[11px] text-zinc-600 dark:text-zinc-400 mb-1">
                  <span>Title ({coverData.titleFontSize ?? 30}px)</span>
                  {renderFieldPreview('titleFontSize')}
                </div>
                <input
                  type="range"
                  min={18}
                  max={46}
                  step={1}
                  value={coverData.titleFontSize ?? 30}
                  onChange={(e) => updateField('titleFontSize', Number(e.target.value))}
                  className="w-full accent-yellow-400 cursor-pointer"
                />
              </div>
              <div>
                <div className="flex items-center justify-between gap-1 text-[11px] text-zinc-600 dark:text-zinc-400 mb-1">
                  <span>Subtitle ({coverData.subtitleFontSize ?? 14}px)</span>
                  {renderFieldPreview('subtitleFontSize')}
                </div>
                <input
                  type="range"
                  min={10}
                  max={24}
                  step={1}
                  value={coverData.subtitleFontSize ?? 14}
                  onChange={(e) => updateField('subtitleFontSize', Number(e.target.value))}
                  className="w-full accent-yellow-400 cursor-pointer"
                />
              </div>
              <div>
                <div className="flex items-center justify-between gap-1 text-[11px] text-zinc-600 dark:text-zinc-400 mb-1">
                  <span>Body / Index ({coverData.summaryFontSize ?? 12}px)</span>
                  {renderFieldPreview('summaryFontSize')}
                </div>
                <input
                  type="range"
                  min={9}
                  max={18}
                  step={1}
                  value={coverData.summaryFontSize ?? 12}
                  onChange={(e) => updateField('summaryFontSize', Number(e.target.value))}
                  className="w-full accent-yellow-400 cursor-pointer"
                />
              </div>
            </div>
          </CompactAccordion>

          {/* Clean Page Border Controls (Collapsed by default) */}
          <CompactAccordion
            title="Page Border"
            icon={<Square className="w-3.5 h-3.5 text-amber-600 dark:text-yellow-400 shrink-0" />}
            badge={coverData.borderStyle && coverData.borderStyle !== 'none' ? coverData.borderStyle : undefined}
            open={openPageBorder}
            onToggle={() => setOpenPageBorder((prev) => !prev)}
          >
            {coverData.elementOffsets && Object.keys(coverData.elementOffsets).length > 0 && (
              <div className="flex justify-end gap-2 items-center">
                {renderFieldPreview('elementOffsets')}
                <button
                  type="button"
                  onClick={() => updateField('elementOffsets', undefined)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-yellow-400 hover:underline cursor-pointer"
                >
                  <Move className="w-3 h-3" />
                  <span>Reset Drag Positions</span>
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <div>
                <div className="flex items-center justify-between gap-1 mb-1">
                  <span className="text-[11px] text-zinc-600 dark:text-zinc-400">Style</span>
                  {renderFieldPreview('borderStyle')}
                </div>
                <select
                  value={coverData.borderStyle || 'none'}
                  onChange={(e) => updateField('borderStyle', e.target.value as CoverBorderStyle)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-white cursor-pointer"
                >
                  <option value="none">Theme Default</option>
                  <option value="solid">Solid Frame</option>
                  <option value="double">Double Border</option>
                  <option value="dashed">Dashed Border</option>
                  <option value="corner-accents">Corner Brackets</option>
                  <option value="inset-frame">Inset Frame</option>
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between gap-1 mb-1">
                  <span className="text-[11px] text-zinc-600 dark:text-zinc-400">
                    Thickness ({coverData.borderWidth ?? 2}px)
                  </span>
                  {renderFieldPreview('borderWidth')}
                </div>
                <input
                  type="range"
                  min={1}
                  max={6}
                  step={1}
                  value={coverData.borderWidth ?? 2}
                  onChange={(e) => updateField('borderWidth', Number(e.target.value))}
                  className="w-full accent-yellow-400 cursor-pointer mt-2"
                />
              </div>

              <div>
                <div className="flex items-center justify-between gap-1 mb-1">
                  <span className="text-[11px] text-zinc-600 dark:text-zinc-400">Color</span>
                  {renderFieldPreview('borderColor')}
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={coverData.borderColor || coverData.primaryColor}
                    onChange={(e) => updateField('borderColor', e.target.value)}
                    className="w-7 h-7 rounded border border-zinc-300 dark:border-zinc-700 bg-transparent cursor-pointer"
                  />
                  <span className="font-mono text-[11px] text-zinc-900 dark:text-white uppercase">
                    {coverData.borderColor || coverData.primaryColor}
                  </span>
                </div>
              </div>
            </div>
          </CompactAccordion>
        </div>
      )}

      {/* TAB 2: COVER TEXT & OPTIONAL FOOTER STAMP */}
      {subTab === 'details' && (
        <div className="space-y-3">
          {hasUploadedDoc && onAutoAnalyzeFromFile && (
            <div className="px-3 py-2 rounded-xl border border-yellow-400/40 bg-yellow-400/8 dark:bg-yellow-500/10 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-zinc-900 dark:text-white flex items-center gap-1.5 min-w-0 truncate">
                <Sparkles className="w-3.5 h-3.5 text-amber-600 dark:text-yellow-400 shrink-0" />
                <span className="truncate">
                  {coverData.aiAnalyzedCategory
                    ? `Auto-Filled: ${coverData.aiAnalyzedCategory}`
                    : 'Auto-Extract Title & Summary'}
                </span>
              </span>
              <div className="flex items-center gap-2 shrink-0">
                {renderFieldPreview('autoFill')}
                <button
                  type="button"
                  disabled={isAnalyzingDoc}
                  onClick={() => {
                    markDirty('autoFill');
                    onAutoAnalyzeFromFile();
                  }}
                  className="px-2.5 py-1 rounded-lg bg-yellow-400 hover:bg-yellow-300 text-black font-bold text-[11px] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  {isAnalyzingDoc ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Sparkles className="w-3 h-3" />
                  )}
                  <span>{isAnalyzingDoc ? 'Analyzing...' : 'Auto-Fill from File'}</span>
                </button>
              </div>
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <div className="flex items-center justify-between gap-1.5 mb-1">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Document Title
                </label>
                <div className="flex items-center gap-1">
                  {renderFieldPreview('title')}
                  <div className="inline-flex items-center gap-0.5 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-md p-0.5">
                    <button
                      type="button"
                      title="Bold title"
                      onClick={() => updateField('titleBold', coverData.titleBold === false ? true : false, 'title')}
                      className={`p-1 rounded cursor-pointer ${
                        coverData.titleBold !== false
                          ? 'bg-yellow-400 text-black'
                          : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
                      }`}
                    >
                      <Bold className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      title="Italic title"
                      onClick={() => updateField('titleItalic', !coverData.titleItalic, 'title')}
                      className={`p-1 rounded cursor-pointer ${
                        coverData.titleItalic
                          ? 'bg-yellow-400 text-black'
                          : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
                      }`}
                    >
                      <Italic className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      title="Underline title"
                      onClick={() => updateField('titleUnderline', !coverData.titleUnderline, 'title')}
                      className={`p-1 rounded cursor-pointer ${
                        coverData.titleUnderline
                          ? 'bg-yellow-400 text-black'
                          : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
                      }`}
                    >
                      <Underline className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
              <input
                type="text"
                value={coverData.title}
                onChange={(e) => updateField('title', e.target.value)}
                placeholder="Document title"
                className="w-full px-3 py-1.5 text-xs rounded-lg bg-white dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 focus:border-yellow-400 focus:outline-none text-zinc-900 dark:text-white font-semibold"
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-1.5 mb-1">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Subtitle
                </label>
                <div className="flex items-center gap-1">
                  {renderFieldPreview('subtitle')}
                  <div className="inline-flex items-center gap-0.5 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-md p-0.5">
                    <button
                      type="button"
                      title="Bold subtitle"
                      onClick={() => updateField('subtitleBold', !coverData.subtitleBold, 'subtitle')}
                      className={`p-1 rounded cursor-pointer ${
                        coverData.subtitleBold
                          ? 'bg-yellow-400 text-black'
                          : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
                      }`}
                    >
                      <Bold className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      title="Italic subtitle"
                      onClick={() => updateField('subtitleItalic', !coverData.subtitleItalic, 'subtitle')}
                      className={`p-1 rounded cursor-pointer ${
                        coverData.subtitleItalic
                          ? 'bg-yellow-400 text-black'
                          : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
                      }`}
                    >
                      <Italic className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      title="Underline subtitle"
                      onClick={() => updateField('subtitleUnderline', !coverData.subtitleUnderline, 'subtitle')}
                      className={`p-1 rounded cursor-pointer ${
                        coverData.subtitleUnderline
                          ? 'bg-yellow-400 text-black'
                          : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
                      }`}
                    >
                      <Underline className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
              <input
                type="text"
                value={coverData.subtitle}
                onChange={(e) => updateField('subtitle', e.target.value)}
                placeholder="Optional subtitle"
                className="w-full px-3 py-1.5 text-xs rounded-lg bg-white dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 focus:border-yellow-400 focus:outline-none text-zinc-900 dark:text-zinc-200"
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Prepared By
                </label>
                {renderFieldPreview('preparedBy')}
              </div>
              <input
                type="text"
                value={coverData.preparedBy}
                onChange={(e) => updateField('preparedBy', e.target.value)}
                placeholder="Author name"
                className="w-full px-3 py-1.5 text-xs rounded-lg bg-white dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 focus:border-yellow-400 focus:outline-none text-zinc-900 dark:text-zinc-200"
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Organization
                </label>
                {renderFieldPreview('organization')}
              </div>
              <input
                type="text"
                value={coverData.organization}
                onChange={(e) => updateField('organization', e.target.value)}
                placeholder="Company or team"
                className="w-full px-3 py-1.5 text-xs rounded-lg bg-white dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 focus:border-yellow-400 focus:outline-none text-zinc-900 dark:text-zinc-200"
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Document Ref
                </label>
                {renderFieldPreview('documentId')}
              </div>
              <input
                type="text"
                value={coverData.documentId}
                onChange={(e) => updateField('documentId', e.target.value)}
                placeholder="e.g. DOC-2026-01"
                className="w-full px-3 py-1.5 text-xs rounded-lg bg-white dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 focus:border-yellow-400 focus:outline-none font-mono text-amber-700 dark:text-yellow-300"
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Date
                </label>
                {renderFieldPreview('date')}
              </div>
              <input
                type="text"
                value={coverData.date}
                onChange={(e) => updateField('date', e.target.value)}
                className="w-full px-3 py-1.5 text-xs rounded-lg bg-white dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 focus:border-yellow-400 focus:outline-none text-zinc-900 dark:text-zinc-200"
              />
            </div>
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Summary / Index
              </label>
              <div className="flex items-center gap-1.5">
                {renderFieldPreview('summary')}
                <button
                  type="button"
                  title="Insert bullet line"
                  onClick={() => {
                    const current = coverData.summary || '';
                    const prefix = current.length > 0 && !current.endsWith('\n') ? '\n• ' : '• ';
                    updateField('summary', `${current}${prefix}`);
                  }}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 hover:border-yellow-400 cursor-pointer"
                >
                  <List className="w-3 h-3" />
                  <span>+ Bullet</span>
                </button>
                <div className="inline-flex items-center gap-0.5 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-md p-0.5">
                  <button
                    type="button"
                    title="Bold description"
                    onClick={() => updateField('summaryBold', !coverData.summaryBold, 'summary')}
                    className={`p-1 rounded cursor-pointer ${
                      coverData.summaryBold
                        ? 'bg-yellow-400 text-black'
                        : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
                    }`}
                  >
                    <Bold className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    title="Italic description"
                    onClick={() => updateField('summaryItalic', !coverData.summaryItalic, 'summary')}
                    className={`p-1 rounded cursor-pointer ${
                      coverData.summaryItalic
                        ? 'bg-yellow-400 text-black'
                        : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
                    }`}
                  >
                    <Italic className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    title="Underline description"
                    onClick={() => updateField('summaryUnderline', !coverData.summaryUnderline, 'summary')}
                    className={`p-1 rounded cursor-pointer ${
                      coverData.summaryUnderline
                        ? 'bg-yellow-400 text-black'
                        : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
                    }`}
                  >
                    <Underline className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>
            <textarea
              rows={3}
              value={coverData.summary}
              onChange={(e) => updateField('summary', e.target.value)}
              placeholder={"Press Enter for new lines or start lines with • for bullets"}
              className="w-full px-3 py-1.5 text-xs rounded-lg bg-white dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 focus:border-yellow-400 focus:outline-none text-zinc-900 dark:text-zinc-200 leading-relaxed"
            />
          </div>

          {includeQr && (
            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  QR Scan Caption
                </label>
                {renderFieldPreview('qrCallToAction')}
              </div>
              <input
                type="text"
                value={coverData.qrCallToAction}
                onChange={(e) => updateField('qrCallToAction', e.target.value)}
                className="w-full px-3 py-1.5 text-xs rounded-lg bg-white dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 focus:border-yellow-400 focus:outline-none text-zinc-900 dark:text-zinc-200"
              />
            </div>
          )}

          {/* Verification Footer Stamp (Collapsed by default) */}
          <CompactAccordion
            title="Footer Stamp & Revision"
            icon={<ShieldCheck className="w-3.5 h-3.5 text-amber-600 dark:text-yellow-400 shrink-0" />}
            badge={
              coverData.version || coverData.expiryNote || coverData.showSyncTimestamp
                ? 'Active'
                : undefined
            }
            open={openFooterStamp}
            onToggle={() => setOpenFooterStamp((prev) => !prev)}
          >
            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={!!coverData.showSyncTimestamp}
                  onChange={(e) => updateField('showSyncTimestamp', e.target.checked)}
                  className="w-3.5 h-3.5 accent-yellow-400"
                />
                <span>Print sync timestamp</span>
              </label>
              {renderFieldPreview('showSyncTimestamp')}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div>
                <div className="flex items-center justify-between gap-1 mb-1">
                  <label className="text-[11px] text-zinc-600 dark:text-zinc-400">
                    Revision / Version
                  </label>
                  {renderFieldPreview('version')}
                </div>
                <input
                  type="text"
                  value={coverData.version || ''}
                  onChange={(e) => updateField('version', e.target.value)}
                  placeholder="e.g. v1.0"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 font-mono text-zinc-900 dark:text-white focus:border-yellow-400 focus:outline-none"
                />
              </div>
              <div>
                <div className="flex items-center justify-between gap-1 mb-1">
                  <label className="text-[11px] text-zinc-600 dark:text-zinc-400">
                    Validity / Expiry
                  </label>
                  {renderFieldPreview('expiryNote')}
                </div>
                <input
                  type="text"
                  value={coverData.expiryNote || ''}
                  onChange={(e) => updateField('expiryNote', e.target.value)}
                  placeholder="e.g. Valid Q4 2026"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-white focus:border-yellow-400 focus:outline-none"
                />
              </div>
            </div>
          </CompactAccordion>
        </div>
      )}

      {/* TAB 3: LOGO, QR & EXPANDABLE EXTRAS (Stamps, Background, Signature collapsed by default) */}
      {subTab === 'branding' && (
        <div className="space-y-3">
          {/* Logo Upload */}
          <div className="p-3.5 bg-zinc-50 dark:bg-zinc-950 rounded-xl border border-zinc-200 dark:border-zinc-800 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-bold text-zinc-900 dark:text-white flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5 text-amber-600 dark:text-yellow-400" />
                  Personal or Brand Logo (Optional)
                </h4>
                <p className="text-[11px] text-zinc-600 dark:text-zinc-400">Placed on header or inside the QR center</p>
              </div>
              <div className="flex items-center gap-2">
                {renderFieldPreview('logo')}
                {coverData.logoUrl && (
                  <button
                    type="button"
                    onClick={() => updateField('logoUrl', undefined, 'logo')}
                    className="text-xs text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                  >
                    Remove
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => customLogoInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-lg bg-yellow-400 hover:bg-yellow-300 text-black font-bold text-xs cursor-pointer"
                >
                  {coverData.logoUrl ? 'Replace' : 'Upload Logo'}
                </button>
                <input
                  ref={customLogoInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) =>
                    handleImageFile(e, (url) => {
                      markDirty('logo');
                      onChange({
                        ...coverData,
                        logoUrl: url,
                        logoSize: coverData.logoSize || 'medium',
                        logoPosition: coverData.logoPosition || 'top-left',
                      });
                    })
                  }
                  className="hidden"
                />
              </div>
            </div>

            {coverData.logoUrl && (
              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-zinc-200 dark:border-zinc-800 text-xs">
                <div>
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <span className="text-zinc-600 dark:text-zinc-400">Logo Position</span>
                    {renderFieldPreview('logoPosition')}
                  </div>
                  <select
                    value={coverData.logoPosition || 'top-left'}
                    onChange={(e) => updateField('logoPosition', e.target.value as any)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-white"
                  >
                    <option value="top-left">Top Left</option>
                    <option value="top-center">Top Center</option>
                    <option value="top-right">Top Right</option>
                    {includeQr && <option value="qr-center">QR Center Only</option>}
                  </select>
                </div>
                <div>
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <span className="text-zinc-600 dark:text-zinc-400">Logo Size</span>
                    {renderFieldPreview('logoSize')}
                  </div>
                  <select
                    value={coverData.logoSize || 'medium'}
                    onChange={(e) => updateField('logoSize', e.target.value as any)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-white"
                  >
                    <option value="small">Small</option>
                    <option value="medium">Medium</option>
                    <option value="large">Large</option>
                  </select>
                </div>
              </div>
            )}
          </div>

          {/* QR Block Placement & Colors (Direct Cover - shown cleanly at top when QR is active) */}
          {includeQr && (
            <div className="p-3.5 bg-zinc-50 dark:bg-zinc-950 rounded-xl border border-zinc-200 dark:border-zinc-800 grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <div>
                <div className="flex items-center justify-between gap-1 mb-1">
                  <label className="text-zinc-700 dark:text-zinc-300 font-semibold flex items-center gap-1.5">
                    <QrCode className="w-3.5 h-3.5 text-amber-600 dark:text-yellow-400" />
                    QR Placement
                  </label>
                  {renderFieldPreview('qrPosition')}
                </div>
                <select
                  value={coverData.qrPosition}
                  onChange={(e) => updateField('qrPosition', e.target.value as QRPosition)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-white"
                >
                  <option value="bottom-right">Bottom Right</option>
                  <option value="bottom-center">Bottom Center</option>
                  <option value="bottom-left">Bottom Left</option>
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between gap-1 mb-1">
                  <span className="text-zinc-600 dark:text-zinc-400">QR Foreground</span>
                  {renderFieldPreview('qrColor')}
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={coverData.qrColor}
                    onChange={(e) => updateField('qrColor', e.target.value)}
                    className="w-7 h-7 rounded border border-zinc-300 dark:border-zinc-700 bg-transparent cursor-pointer"
                  />
                  <span className="font-mono text-zinc-900 dark:text-white uppercase">{coverData.qrColor}</span>
                </div>
              </div>

              <div className="flex items-end justify-between gap-2 pb-1">
                <label className="flex items-center gap-2 cursor-pointer text-zinc-700 dark:text-zinc-300">
                  <input
                    type="checkbox"
                    checked={coverData.showLogoInQR}
                    onChange={(e) => updateField('showLogoInQR', e.target.checked)}
                    className="w-4 h-4 accent-yellow-400"
                  />
                  <span>Logo inside QR</span>
                </label>
                {renderFieldPreview('showLogoInQR')}
              </div>
            </div>
          )}

          {/* Cover Signature (Collapsed by default) */}
          <CompactAccordion
            title="Cover Signature"
            icon={<PenTool className="w-3.5 h-3.5 text-amber-600 dark:text-yellow-400 shrink-0" />}
            badge={coverData.signatureUrl ? 'Added' : undefined}
            open={openSignature}
            onToggle={() => setOpenSignature((prev) => !prev)}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] text-zinc-600 dark:text-zinc-400">
                Place saved profile signature onto Page 1
              </span>
              <div className="flex items-center gap-2">
                {renderFieldPreview('signature')}
                {coverData.signatureUrl && (
                  <button
                    type="button"
                    onClick={() => updateField('signatureUrl', undefined, 'signature')}
                    className="text-xs text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                  >
                    Remove
                  </button>
                )}
                {savedSignatureUrl ? (
                  <button
                    type="button"
                    onClick={() => {
                      markDirty('signature');
                      onChange({
                        ...coverData,
                        signatureUrl: savedSignatureUrl,
                        signatureLabel: coverData.signatureLabel || savedProfileName || coverData.preparedBy || 'Signature',
                      });
                    }}
                    className="px-3 py-1 rounded-lg bg-yellow-400 hover:bg-yellow-300 text-black font-bold text-xs cursor-pointer"
                  >
                    {coverData.signatureUrl ? 'Refresh Profile Sig' : 'Use Saved Signature'}
                  </button>
                ) : onOpenProfile ? (
                  <button
                    type="button"
                    onClick={onOpenProfile}
                    className="px-3 py-1 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-200 font-semibold text-xs hover:border-yellow-400 cursor-pointer"
                  >
                    Draw in Profile
                  </button>
                ) : null}
              </div>
            </div>
            {coverData.signatureUrl && (
              <div className="flex items-center gap-2.5 pt-1">
                <img
                  src={coverData.signatureUrl}
                  alt="Cover signature preview"
                  className="h-8 max-w-[110px] object-contain bg-white rounded border border-zinc-200 px-1.5"
                />
                <input
                  type="text"
                  value={coverData.signatureLabel || ''}
                  onChange={(e) => updateField('signatureLabel', e.target.value, 'signatureLabel')}
                  placeholder="Signature label"
                  className="flex-1 px-2.5 py-1 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-xs text-zinc-900 dark:text-white"
                />
                {renderFieldPreview('signatureLabel')}
              </div>
            )}
          </CompactAccordion>

          {/* Background Image & Theme Art (Collapsed by default) */}
          <CompactAccordion
            title="Background Image & Watermark"
            icon={<ImageIcon className="w-3.5 h-3.5 text-amber-600 dark:text-yellow-400 shrink-0" />}
            badge={coverData.backgroundImageUrl ? 'Custom' : undefined}
            open={openBackgroundArt}
            onToggle={() => setOpenBackgroundArt((prev) => !prev)}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-zinc-600 dark:text-zinc-400">
                Overlay image or pick a theme photo
              </span>
              <div className="flex items-center gap-2">
                {renderFieldPreview('backgroundImage')}
                {coverData.backgroundImageUrl && (
                  <button
                    type="button"
                    onClick={() => updateField('backgroundImageUrl', undefined, 'backgroundImage')}
                    className="text-xs text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                  >
                    Remove
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => customBgInputRef.current?.click()}
                  className="px-2.5 py-1 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:border-yellow-400 text-zinc-800 dark:text-zinc-200 font-semibold text-xs cursor-pointer"
                >
                  {coverData.backgroundImageUrl ? 'Replace' : 'Upload'}
                </button>
                <input
                  ref={customBgInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) =>
                    handleImageFile(e, (url) => {
                      markDirty('backgroundImage');
                      onChange({
                        ...coverData,
                        backgroundImageUrl: url,
                        backgroundImageOpacity: coverData.backgroundImageOpacity ?? 0.35,
                      });
                    })
                  }
                  className="hidden"
                />
              </div>
            </div>

            {coverData.backgroundImageUrl && (
              <div className="space-y-1 pt-1 text-xs">
                <div className="flex items-center justify-between gap-2 text-zinc-600 dark:text-zinc-400">
                  <span>Opacity ({Math.round((coverData.backgroundImageOpacity ?? 0.35) * 100)}%)</span>
                  {renderFieldPreview('backgroundImageOpacity')}
                </div>
                <input
                  type="range"
                  min="0.05"
                  max="0.9"
                  step="0.05"
                  value={coverData.backgroundImageOpacity ?? 0.35}
                  onChange={(e) => updateField('backgroundImageOpacity', parseFloat(e.target.value))}
                  className="w-full accent-yellow-400 cursor-pointer"
                />
              </div>
            )}

            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-zinc-600 dark:text-zinc-400">Theme Photo Overlay</span>
                {renderFieldPreview('imageUrl')}
              </div>
              <div className="grid grid-cols-4 gap-2">
                {PRESET_IMAGES.map((img) => (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => updateField('imageUrl', img.url)}
                    className={`relative rounded-lg overflow-hidden h-10 border cursor-pointer ${
                      coverData.imageUrl === img.url
                        ? 'ring-2 ring-yellow-400 border-transparent'
                        : 'border-zinc-200 dark:border-zinc-800'
                    }`}
                  >
                    <img
                      src={img.url}
                      alt={img.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            </div>
          </CompactAccordion>

          {/* Appended Document Pages Stamper (Pages 2+) - Collapsed by default */}
          <CompactAccordion
            title="Pages 2+ Stamper & Watermark"
            icon={<Stamp className="w-3.5 h-3.5 text-amber-600 dark:text-yellow-400 shrink-0" />}
            badge={coverData.stampPageNumbers || coverData.watermarkText ? 'On' : undefined}
            open={openPagesStamper}
            onToggle={() => setOpenPagesStamper((prev) => !prev)}
          >
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-[11px] text-zinc-600 dark:text-zinc-400">
                Apply to attached document pages
              </span>
              <div className="flex items-center gap-2 shrink-0">
                {renderFieldPreview('stampPageNumbers')}
                <label className="flex items-center gap-2 cursor-pointer text-zinc-700 dark:text-zinc-300 shrink-0">
                  <input
                    type="checkbox"
                    checked={!!coverData.stampPageNumbers}
                    onChange={(e) => updateField('stampPageNumbers', e.target.checked)}
                    className="w-3.5 h-3.5 accent-yellow-400"
                  />
                  <span>Page numbers</span>
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div>
                <div className="flex items-center justify-between gap-1 mb-1">
                  <label className="text-[11px] text-zinc-600 dark:text-zinc-400">
                    Diagonal Watermark
                  </label>
                  {renderFieldPreview('watermarkText')}
                </div>
                <input
                  type="text"
                  value={coverData.watermarkText || ''}
                  onChange={(e) => updateField('watermarkText', e.target.value)}
                  placeholder="e.g. CONFIDENTIAL"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-white focus:border-yellow-400 focus:outline-none"
                />
              </div>

              {coverData.watermarkText && (
                <div>
                  <div className="flex items-center justify-between gap-1 text-[11px] text-zinc-600 dark:text-zinc-400 mb-1">
                    <span>Opacity ({Math.round((coverData.watermarkOpacity ?? 0.14) * 100)}%)</span>
                    {renderFieldPreview('watermarkOpacity')}
                  </div>
                  <input
                    type="range"
                    min="0.06"
                    max="0.4"
                    step="0.02"
                    value={coverData.watermarkOpacity ?? 0.14}
                    onChange={(e) => updateField('watermarkOpacity', parseFloat(e.target.value))}
                    className="w-full accent-yellow-400 cursor-pointer mt-1.5"
                  />
                </div>
              )}
            </div>
          </CompactAccordion>

          {/* Custom Stamps & Seals (Collapsed by default) */}
          {onSaveStampPreset && onDeleteStampPreset && (
            <CompactAccordion
              title="PDF Stamps & Seals"
              icon={<Stamp className="w-3.5 h-3.5 text-amber-600 dark:text-yellow-400 shrink-0" />}
              badge={
                (coverData.appliedStamps?.length ?? 0) > 0
                  ? `${coverData.appliedStamps!.length} placed`
                  : undefined
              }
              open={openCustomStamps}
              onToggle={() => setOpenCustomStamps((prev) => !prev)}
            >
              <CustomStampSection
                appliedStamps={coverData.appliedStamps || []}
                onChangeAppliedStamps={(next) => updateField('appliedStamps', next)}
                stampPresets={stampPresets}
                onSaveStampPreset={onSaveStampPreset}
                onDeleteStampPreset={onDeleteStampPreset}
                userEmail={userEmail}
                onPreviewCover={onPreviewCover}
                isPreparingPreview={isPreparingPreview}
              />
            </CompactAccordion>
          )}
        </div>
      )}
    </div>
  );
};
