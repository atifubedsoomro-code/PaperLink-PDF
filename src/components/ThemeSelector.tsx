import React, { useState } from 'react';
import { COVER_THEMES } from '../constants/themes';
import { CoverTheme } from '../types';
import { getTemplateGeometry } from '../utils/coverFormatting';
import { CoverTemplateChrome } from './CoverTemplateArt';
import { FieldPreviewButton } from './FieldPreviewButton';
import { Check } from 'lucide-react';

interface ThemeSelectorProps {
  selectedThemeId: string;
  onSelectTheme: (theme: CoverTheme) => void;
  onPreviewCover?: () => void;
  isPreparingPreview?: boolean;
}

const MINI_W = 500;
const MINI_H = 707;

const TemplateLiveThumb: React.FC<{ theme: CoverTheme }> = ({ theme }) => {
  const geom = getTemplateGeometry(theme.layoutStyle, MINI_H, {
    imageUrl: theme.defaultImage,
    bannerHeightPx: undefined,
    backgroundImageUrl: undefined,
  });

  const titleInk =
    theme.isDark || geom.upperTextInverted ? '#ffffff' : theme.primaryColor;
  const subInk = geom.upperTextInverted ? '#d1fae5' : theme.accentColor;
  const ruleInk = theme.isDark ? '#ffffff' : theme.primaryColor;

  return (
    <div
      className="relative w-full aspect-[500/707] rounded-lg overflow-hidden border border-zinc-200 dark:border-zinc-800 shadow-2xs select-none pointer-events-none"
      style={{ backgroundColor: theme.backgroundColor }}
    >
      {/* Scaled exact 500x707 architectural cover art */}
      <div
        className="origin-top-left absolute top-0 left-0"
        style={{
          width: MINI_W,
          height: MINI_H,
          transform: 'scale(var(--thumb-scale, 0.22))',
        }}
      >
        <CoverTemplateChrome
          layoutStyle={theme.layoutStyle}
          paperH={MINI_H}
          primaryColor={theme.primaryColor}
          accentColor={theme.accentColor}
          backgroundColor={theme.backgroundColor}
          isDark={theme.isDark}
        />

        {/* Hero / Picture Slot if template showcases photography */}
        {geom.heroRect && theme.defaultImage && (
          <div
            className="absolute overflow-hidden z-10"
            style={{
              left: geom.heroRect.x,
              top: geom.heroRect.y,
              width: geom.heroRect.width,
              height: geom.heroRect.height,
              borderRadius: geom.heroRect.radius,
            }}
          >
            <img
              src={theme.defaultImage}
              alt=""
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover opacity-85"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-black/25" />
          </div>
        )}

        {/* Structural Typography Wireframe reflecting true alignment */}
        <div
          className="absolute inset-0 flex flex-col justify-between z-20"
          style={{
            paddingTop: geom.padTop,
            paddingBottom: geom.padBottom,
            paddingLeft: geom.padLeft,
            paddingRight: geom.padRight,
          }}
        >
          <div
            className={`flex flex-col gap-3 ${
              geom.isCentered ? 'flex-1 justify-center items-center text-center' : 'items-start'
            }`}
          >
            {geom.showInlineHeaderMeta && (
              <div
                className={`w-full flex items-center pb-2.5 border-b ${
                  geom.isCentered ? 'justify-center gap-4' : 'justify-between'
                }`}
                style={{ borderColor: `${ruleInk}25` }}
              >
                <div className="h-2.5 w-20 rounded-xs" style={{ backgroundColor: subInk, opacity: 0.8 }} />
                <div className="h-2.5 w-24 rounded-xs" style={{ backgroundColor: titleInk, opacity: 0.55 }} />
              </div>
            )}

            <div className={`w-full flex flex-col gap-2.5 ${geom.isCentered ? 'items-center' : 'items-start'}`}>
              <div className="h-6 w-4/5 rounded-sm" style={{ backgroundColor: titleInk }} />
              <div className="h-5 w-3/5 rounded-sm" style={{ backgroundColor: titleInk, opacity: 0.85 }} />
              <div className="h-3 w-1/2 rounded-sm mt-1" style={{ backgroundColor: subInk }} />
              <div className="h-1.5 w-14 rounded-full mt-2" style={{ backgroundColor: theme.accentColor }} />
            </div>

            <div className={`w-full flex flex-col gap-2 mt-4 ${geom.isCentered ? 'items-center' : 'items-start'}`}>
              <div className="h-2 w-11/12 rounded-xs" style={{ backgroundColor: ruleInk, opacity: 0.2 }} />
              <div className="h-2 w-3/4 rounded-xs" style={{ backgroundColor: ruleInk, opacity: 0.16 }} />
              <div className="h-2 w-2/3 rounded-xs" style={{ backgroundColor: ruleInk, opacity: 0.14 }} />
            </div>
          </div>

          <div
            className="pt-3 border-t flex items-end justify-between"
            style={{ borderColor: `${ruleInk}20` }}
          >
            <div className="space-y-1.5">
              <div className="h-2 w-20 rounded-xs" style={{ backgroundColor: ruleInk, opacity: 0.3 }} />
              <div className="h-2.5 w-28 rounded-xs" style={{ backgroundColor: ruleInk, opacity: 0.5 }} />
            </div>
            <div
              className="w-16 h-16 rounded-md border-2 bg-white/95 flex items-center justify-center"
              style={{ borderColor: theme.accentColor }}
            >
              <div className="w-10 h-10 bg-zinc-900/80 rounded-xs" />
            </div>
          </div>
        </div>
      </div>

      {/* Category Corner Badge */}
      <span
        className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/75 text-white text-[11px] leading-tight font-bold uppercase tracking-wider backdrop-blur-xs"
      >
        {theme.category}
      </span>
    </div>
  );
};

/**
 * Container wrapper that measures true card width so `--thumb-scale` fits cleanly at any viewport.
 */
const ScaledThumbWrapper: React.FC<{ theme: CoverTheme }> = ({ theme }) => {
  const [scale, setScale] = React.useState(0.24);
  const hostRef = React.useRef<HTMLDivElement>(null);

  React.useLayoutEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    const update = () => {
      const w = el.getBoundingClientRect().width;
      if (w > 0) setScale(w / MINI_W);
    };
    update();
    const obs = new ResizeObserver(update);
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  return (
    <div ref={hostRef} className="w-full" style={{ '--thumb-scale': scale } as React.CSSProperties}>
      <TemplateLiveThumb theme={theme} />
    </div>
  );
};

export const ThemeSelector: React.FC<ThemeSelectorProps> = ({
  selectedThemeId,
  onSelectTheme,
  onPreviewCover,
  isPreparingPreview = false,
}) => {
  const [filterCategory, setFilterCategory] = useState<string>('All');
  const [hasChangedTheme, setHasChangedTheme] = useState(false);

  const categories = [
    'All',
    'Corporate',
    'Editorial',
    'Modern',
    'Minimalist',
    'Creative',
    'Academic',
    'Official',
    'Luxury',
    'Plain',
  ];

  const filteredThemes =
    filterCategory === 'All'
      ? COVER_THEMES
      : COVER_THEMES.filter((t) => t.category === filterCategory);

  return (
    <div className="space-y-3">
      {/* Compact Header + Category Filter Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-blue-500/12 dark:bg-yellow-400/15 text-blue-700 dark:text-yellow-400 border border-blue-500/25 dark:border-yellow-400/30">
            Step 2
          </span>
          <h3 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-white">
            Pick a Design
          </h3>
          <span className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
            ({filteredThemes.length})
          </span>
          {onPreviewCover && (
            <FieldPreviewButton
              visible={hasChangedTheme}
              loading={isPreparingPreview}
              onClick={onPreviewCover}
              title="Preview cover with selected design"
            />
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {categories.map((cat) => {
            const active = filterCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setFilterCategory(cat)}
                className={`px-2 py-1 text-[11px] rounded-lg whitespace-nowrap transition-all cursor-pointer ${
                  active
                    ? 'bg-[var(--pl-cta-via)] text-[var(--pl-cta-text)] font-bold shadow-xs'
                    : 'bg-zinc-100 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white border border-zinc-200 dark:border-zinc-800 font-medium'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* Responsive 2 -> 3 Column Gallery Grid showing True Scaled Template Layouts */}
      <div className="grid grid-cols-2 xl:grid-cols-3 gap-2">
        {filteredThemes.map((theme) => {
          const isSelected = theme.id === selectedThemeId;
          return (
            <button
              key={theme.id}
              type="button"
              onClick={() => {
                setHasChangedTheme(true);
                onSelectTheme(theme);
              }}
              className={`group text-left rounded-xl p-2 border transition-all duration-150 relative overflow-hidden flex flex-col justify-between cursor-pointer hover:-translate-y-0.5 ${
                isSelected
                  ? 'border-[var(--pl-accent)] bg-blue-50/75 dark:bg-yellow-400/10 ring-1 ring-[var(--pl-accent)]/40 shadow-xs'
                  : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-600 bg-zinc-50/85 dark:bg-zinc-950/60'
              }`}
            >
              {isSelected && (
                <div className="absolute top-3 right-3 z-20 w-5 h-5 rounded-full bg-[var(--pl-cta-via)] text-[var(--pl-cta-text)] flex items-center justify-center shadow-sm">
                  <Check className="w-3 h-3 stroke-[3]" />
                </div>
              )}

              <div className="w-full mb-2 transition-transform duration-200 group-hover:scale-[1.015]">
                <ScaledThumbWrapper theme={theme} />
              </div>

              <div>
                <h4 className="font-bold text-xs text-zinc-900 dark:text-white group-hover:text-blue-700 dark:group-hover:text-yellow-400 transition-colors line-clamp-1">
                  {theme.name}
                </h4>
                <p className="text-[11px] text-zinc-600 dark:text-zinc-400 line-clamp-1 mt-0.5">
                  {theme.description}
                </p>
              </div>

              <div className="flex items-center gap-1.5 mt-2 pt-1.5 border-t border-zinc-200/80 dark:border-zinc-800">
                <span
                  className="w-2.5 h-2.5 rounded-full border border-zinc-300 dark:border-black shrink-0"
                  style={{ backgroundColor: theme.primaryColor }}
                />
                <span
                  className="w-2.5 h-2.5 rounded-full border border-zinc-300 dark:border-black shrink-0"
                  style={{ backgroundColor: theme.accentColor }}
                />
                <span
                  className="w-2.5 h-2.5 rounded-full border border-zinc-300 dark:border-zinc-700 shrink-0"
                  style={{ backgroundColor: theme.backgroundColor }}
                />
                <span className="text-[11px] text-zinc-500 font-mono ml-auto uppercase truncate">
                  {theme.defaultFont}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
