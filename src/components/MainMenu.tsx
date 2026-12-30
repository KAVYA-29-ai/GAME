import React, { useMemo } from 'react';
import { Eye, Gauge, Swords } from 'lucide-react';
import {
  GRAPHICS_PRESET_ORDER,
  GRAPHICS_PRESETS,
  type GraphicsQuality
} from '../data/graphicsQuality';
import { FIGHTER_ROSTER, MENU_BACKDROP_SRC } from '../data/roster';

interface MainMenuProps {
  onPlay: () => void;
  onView: () => void;
  graphicsQuality: GraphicsQuality;
  onChangeGraphicsQuality: (quality: GraphicsQuality) => void;
}

const EMBER_CONFIGS = [
  { left: '8%', size: 3, dur: '8.5s', delay: '0s', drift: '28px', color: 'rgba(251,191,36,0.85)' },
  { left: '16%', size: 2, dur: '11s', delay: '1.4s', drift: '-18px', color: 'rgba(249,115,22,0.8)' },
  { left: '24%', size: 4, dur: '9.5s', delay: '3.2s', drift: '32px', color: 'rgba(253,224,71,0.75)' },
  { left: '34%', size: 2, dur: '12s', delay: '0.7s', drift: '-24px', color: 'rgba(244,63,94,0.85)' },
  { left: '46%', size: 3, dur: '10.2s', delay: '2.5s', drift: '20px', color: 'rgba(251,146,60,0.85)' },
  { left: '58%', size: 2, dur: '9.0s', delay: '4.1s', drift: '-30px', color: 'rgba(251,191,36,0.75)' },
  { left: '68%', size: 4, dur: '11.8s', delay: '1.9s', drift: '22px', color: 'rgba(239,68,68,0.85)' },
  { left: '77%', size: 2, dur: '8.8s', delay: '3.6s', drift: '-16px', color: 'rgba(253,224,71,0.8)' },
  { left: '86%', size: 3, dur: '10.8s', delay: '0.4s', drift: '-26px', color: 'rgba(249,115,22,0.85)' },
  { left: '93%', size: 2, dur: '9.8s', delay: '2.8s', drift: '18px', color: 'rgba(244,63,94,0.75)' }
];

export default function MainMenu({
  onPlay,
  onView,
  graphicsQuality,
  onChangeGraphicsQuality
}: MainMenuProps) {
  const previewFighters = useMemo(() => FIGHTER_ROSTER, []);
  const activePreset = GRAPHICS_PRESETS[graphicsQuality];
  const embers = graphicsQuality === 'low' ? EMBER_CONFIGS.slice(0, 4) : EMBER_CONFIGS;

  return (
    <div className="relative w-full h-screen overflow-hidden bg-[#070508] text-stone-100 select-none animate-screen-enter">
      {/* Cinematic drifting arena background */}
      <div className="absolute inset-0 overflow-hidden">
        <img
          src={MENU_BACKDROP_SRC}
          alt="Obsidian combat arena stage"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover animate-hero-drift opacity-80"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/75 via-black/45 to-black/92" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(245,158,11,0.12)_0%,transparent_58%)]" />
      </div>

      {/* Subtle floating portrait silhouettes on outer edges for depth */}
      <div className="pointer-events-none hidden lg:block absolute inset-y-0 left-0 w-[26%] overflow-hidden opacity-28">
        <img
          src={previewFighters[0].portrait}
          alt=""
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-top scale-105"
          style={{ maskImage: 'linear-gradient(to right, rgba(0,0,0,0.85), transparent)' }}
        />
      </div>
      <div className="pointer-events-none hidden lg:block absolute inset-y-0 right-0 w-[26%] overflow-hidden opacity-28">
        <img
          src={previewFighters[2].portrait}
          alt=""
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-top scale-105"
          style={{ maskImage: 'linear-gradient(to left, rgba(0,0,0,0.85), transparent)' }}
        />
      </div>

      {/* Rising arena embers */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {embers.map((e, i) => (
          <span
            key={i}
            className="absolute bottom-[-16px] rounded-full animate-ember-rise"
            style={
              {
                left: e.left,
                width: e.size,
                height: e.size,
                backgroundColor: e.color,
                boxShadow: `0 0 10px ${e.color}`,
                '--dur': e.dur,
                '--delay': e.delay,
                '--drift-x': e.drift
              } as React.CSSProperties
            }
          />
        ))}
      </div>

      {/* Centered monumental title + 2 primary buttons */}
      <div className="relative z-10 flex flex-col items-center justify-center h-full px-6 text-center">
        <div className="text-xs sm:text-sm font-arcade font-semibold tracking-[0.3em] text-amber-200/85 uppercase animate-card-rise">
          3D Combat Roster · 10 Fighters · 3 Realms
        </div>

        <h1
          className="mt-3 font-cinzel-black text-4xl sm:text-6xl md:text-7xl tracking-[0.14em] text-white uppercase text-balance animate-card-rise"
          style={{
            animationDelay: '60ms',
            textShadow: '0 6px 32px rgba(0,0,0,0.9), 0 0 42px rgba(245,158,11,0.28)'
          }}
        >
          Mythic Arena
        </h1>

        <div
          className="mt-4 h-px w-48 sm:w-80 bg-gradient-to-r from-transparent via-amber-400/80 to-transparent animate-card-rise"
          style={{ animationDelay: '110ms' }}
        />

        {/* Exactly 2 primary choices: Play and View */}
        <div
          className="mt-10 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-4 sm:gap-6 w-full max-w-xl animate-card-rise"
          style={{ animationDelay: '170ms' }}
        >
          <button
            onClick={onPlay}
            className="group relative overflow-hidden flex-1 min-h-[68px] px-8 py-4 rounded-xl border border-amber-300/75 bg-gradient-to-br from-amber-500/90 via-orange-600/90 to-red-700/95 text-white shadow-[0_14px_40px_rgba(234,88,12,0.35)] hover:shadow-[0_18px_48px_rgba(251,191,36,0.5)] hover:-translate-y-1 active:translate-y-0 transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 cursor-pointer"
          >
            <span
              className="hover-sheen pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/35 to-transparent -translate-x-[140%]"
              aria-hidden="true"
            />
            <span className="relative flex items-center justify-center gap-3 whitespace-nowrap">
              <Swords className="w-6 h-6 shrink-0" aria-hidden="true" />
              <span className="font-arcade font-extrabold text-2xl sm:text-3xl tracking-[0.16em] uppercase">
                Play
              </span>
            </span>
            <span className="relative block mt-0.5 text-xs font-medium tracking-[0.08em] text-amber-100/90">
              1v1 Fighter Select
            </span>
          </button>

          <button
            onClick={onView}
            className="group relative overflow-hidden flex-1 min-h-[68px] px-8 py-4 rounded-xl border border-stone-400/45 bg-stone-950/88 hover:bg-stone-900/95 hover:border-amber-200/70 text-stone-100 shadow-[0_14px_40px_rgba(0,0,0,0.6)] hover:-translate-y-1 active:translate-y-0 transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 cursor-pointer"
          >
            <span
              className="hover-sheen pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-[140%]"
              aria-hidden="true"
            />
            <span className="relative flex items-center justify-center gap-3 whitespace-nowrap">
              <Eye className="w-6 h-6 shrink-0 text-amber-300" aria-hidden="true" />
              <span className="font-arcade font-extrabold text-2xl sm:text-3xl tracking-[0.16em] uppercase">
                View
              </span>
            </span>
            <span className="relative block mt-0.5 text-xs font-medium tracking-[0.08em] text-stone-300/90">
              Browse Characters
            </span>
          </button>
        </div>

        {/* Quiet unboxed roster line */}
        <div
          className="mt-10 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs font-arcade font-semibold tracking-[0.18em] text-stone-400 uppercase animate-card-rise"
          style={{ animationDelay: '240ms' }}
        >
          <span>Gods &amp; Demons</span>
          <span aria-hidden="true" className="text-stone-600">·</span>
          <span>Super Human</span>
          <span aria-hidden="true" className="text-stone-600">·</span>
          <span>Human</span>
        </div>

        {/* Graphics Quality Selector (Low / Med / High) */}
        <div
          className="mt-5 flex flex-col items-center gap-1.5 animate-card-rise"
          style={{ animationDelay: '290ms' }}
        >
          <div
            role="radiogroup"
            aria-label="Graphics quality"
            className="inline-flex items-center gap-1 rounded-xl border border-stone-600/45 bg-stone-950/88 p-1 shadow-[0_8px_24px_rgba(0,0,0,0.55)]"
          >
            <span className="flex items-center gap-1.5 pl-2.5 pr-1.5 text-[10px] font-arcade font-bold uppercase tracking-[0.18em] text-stone-400">
              <Gauge className="w-3.5 h-3.5 text-amber-300/80" aria-hidden="true" />
              Graphics
            </span>
            {GRAPHICS_PRESET_ORDER.map((q) => {
              const preset = GRAPHICS_PRESETS[q];
              const isSelected = graphicsQuality === q;
              return (
                <button
                  key={q}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => onChangeGraphicsQuality(q)}
                  className={`px-3 py-1 rounded-lg text-[11px] font-arcade font-bold uppercase tracking-[0.16em] transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 ${
                    isSelected
                      ? q === 'low'
                        ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/60 shadow-[0_0_12px_rgba(16,185,129,0.22)]'
                        : q === 'medium'
                          ? 'bg-amber-500/25 text-amber-200 border border-amber-300/65 shadow-[0_0_12px_rgba(245,158,11,0.24)]'
                          : 'bg-orange-500/30 text-orange-100 border border-orange-300/70 shadow-[0_0_12px_rgba(249,115,22,0.3)]'
                      : 'text-stone-400 hover:text-stone-100 border border-transparent hover:bg-white/5'
                  }`}
                >
                  {preset.shortLabel}
                </button>
              );
            })}
          </div>
          <div className="text-[11px] font-medium tracking-[0.04em] text-stone-400/90">
            {activePreset.hint}
          </div>
        </div>
      </div>
    </div>
  );
}
