import { ArrowLeft, ChevronRight, Eye } from 'lucide-react';
import {
  getCategoryMeta,
  getFightersByCategory,
  MENU_BACKDROP_SRC,
  ROSTER_CATEGORIES,
  type RosterCategory
} from '../data/roster';
import type { FighterSide } from '../arena/FightArena';

interface CategorySelectProps {
  onSelectCategory: (cat: RosterCategory) => void;
  onBack: () => void;
}

export function CategorySelectScreen({ onSelectCategory, onBack }: CategorySelectProps) {
  return (
    <div className="relative w-full h-screen overflow-hidden bg-[#080609] text-stone-100 select-none flex flex-col animate-screen-enter">
      {/* Background */}
      <div className="absolute inset-0 pointer-events-none">
        <img
          src={MENU_BACKDROP_SRC}
          alt=""
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover opacity-32"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/80 via-black/55 to-black/94" />
      </div>

      {/* Header */}
      <header className="relative z-20 flex items-center justify-between gap-4 px-5 sm:px-10 pt-5 pb-3 shrink-0">
        <button
          onClick={onBack}
          className="flex items-center gap-2 px-4 py-2 rounded-lg border border-stone-500/45 bg-stone-950/90 hover:border-amber-300/75 hover:bg-stone-900 text-stone-100 font-arcade font-bold text-sm sm:text-base tracking-[0.14em] uppercase whitespace-nowrap shrink-0 transition-all duration-150 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Menu
        </button>

        <div className="text-center">
          <h1 className="font-cinzel-black text-xl sm:text-3xl tracking-[0.16em] text-white uppercase">
            Select Category
          </h1>
          <div className="font-arcade text-xs sm:text-sm tracking-[0.2em] text-stone-400 uppercase mt-0.5">
            Choose a Realm to Inspect
          </div>
        </div>

        <div className="w-[88px] shrink-0 hidden sm:block" aria-hidden="true" />
      </header>

      {/* 3 Dramatic Category Cards */}
      <main className="relative z-10 flex-1 min-h-0 flex items-center justify-center px-5 sm:px-10 pb-8 pt-2 overflow-y-auto">
        <div className="w-full max-w-6xl grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-7">
          {ROSTER_CATEGORIES.map((cat, index) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelectCategory(cat.id)}
              style={{ animationDelay: `${index * 80}ms` }}
              className={`group relative overflow-hidden rounded-2xl border border-stone-600/50 bg-stone-950/92 ${cat.borderHover} hover:-translate-y-2 transition-all duration-250 text-left flex flex-col aspect-[4/5] sm:aspect-[3/4] shadow-[0_20px_50px_rgba(0,0,0,0.75)] cursor-pointer animate-card-rise focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300`}
            >
              {/* Layered cover artwork */}
              <div className="absolute inset-0 overflow-hidden">
                {cat.secondaryPortraits.length >= 2 ? (
                  <div className="grid grid-cols-3 w-full h-full">
                    <img
                      src={cat.secondaryPortraits[0]}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-top opacity-80 group-hover:scale-110 transition-transform duration-500"
                    />
                    <img
                      src={cat.coverPortrait}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-top group-hover:scale-110 transition-transform duration-500"
                    />
                    <img
                      src={cat.secondaryPortraits[1]}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-top opacity-80 group-hover:scale-110 transition-transform duration-500"
                    />
                  </div>
                ) : (
                  <img
                    src={cat.coverPortrait}
                    alt={cat.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-top group-hover:scale-108 transition-transform duration-500"
                  />
                )}
                <div className={`absolute inset-0 bg-gradient-to-t ${cat.glowGradient}`} />
                <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/45 to-black/25" />
              </div>

              <span
                className="hover-sheen pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/25 to-transparent -translate-x-[140%]"
                aria-hidden="true"
              />

              {/* Bottom editorial card copy */}
              <div className="relative z-10 mt-auto p-6">
                <div className={`font-arcade font-bold text-xs sm:text-sm tracking-[0.2em] uppercase ${cat.accentText}`}>
                  0{index + 1}. {cat.subtitle}
                </div>
                <h2 className="mt-1 font-cinzel-black text-2xl sm:text-3xl tracking-[0.08em] text-white uppercase leading-tight">
                  {cat.title}
                </h2>
                <p className="mt-2 text-sm text-stone-300 leading-snug">
                  {cat.description}
                </p>
                <div className="mt-5 flex items-center gap-2 font-arcade font-bold text-sm tracking-[0.16em] text-white uppercase group-hover:text-amber-300 transition-colors">
                  Explore
                  <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" aria-hidden="true" />
                </div>
              </div>
            </button>
          ))}
        </div>
      </main>
    </div>
  );
}

interface CharacterCardGridProps {
  category: RosterCategory;
  onSelectFighter: (id: FighterSide) => void;
  onBackToCategories: () => void;
  onBackToMenu: () => void;
}

export function CharacterCardGridScreen({
  category,
  onSelectFighter,
  onBackToCategories,
  onBackToMenu
}: CharacterCardGridProps) {
  const meta = getCategoryMeta(category);
  const fighters = getFightersByCategory(category);

  return (
    <div className="relative w-full h-screen overflow-hidden bg-[#080609] text-stone-100 select-none flex flex-col animate-screen-enter">
      {/* Background */}
      <div className="absolute inset-0 pointer-events-none">
        <img
          src={MENU_BACKDROP_SRC}
          alt=""
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover opacity-30"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/82 via-black/58 to-black/95" />
      </div>

      {/* Header */}
      <header className="relative z-20 flex items-center justify-between gap-4 px-5 sm:px-10 pt-5 pb-3 shrink-0">
        <button
          onClick={onBackToCategories}
          className="flex items-center gap-2 px-4 py-2 rounded-lg border border-stone-500/45 bg-stone-950/90 hover:border-amber-300/75 hover:bg-stone-900 text-stone-100 font-arcade font-bold text-sm sm:text-base tracking-[0.14em] uppercase whitespace-nowrap shrink-0 transition-all duration-150 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Categories
        </button>

        <div className="text-center min-w-0">
          <div className={`font-arcade font-bold text-xs tracking-[0.22em] uppercase ${meta.accentText}`}>
            {meta.subtitle}
          </div>
          <h1 className="font-cinzel-black text-xl sm:text-3xl tracking-[0.14em] text-white uppercase truncate">
            {meta.title}
          </h1>
        </div>

        <button
          onClick={onBackToMenu}
          className="px-4 py-2 rounded-lg border border-transparent hover:border-stone-500/45 bg-stone-950/70 hover:bg-stone-900 text-stone-300 hover:text-white font-arcade font-bold text-sm tracking-[0.14em] uppercase whitespace-nowrap shrink-0 transition-colors cursor-pointer"
        >
          Menu
        </button>
      </header>

      {/* Character Cards Grid */}
      <main className="relative z-10 flex-1 min-h-0 flex items-center justify-center px-5 sm:px-10 pb-8 pt-2 overflow-y-auto">
        <div
          className={`w-full flex flex-wrap items-stretch justify-center gap-6 sm:gap-8 ${
            fighters.length === 1 ? 'max-w-sm' : 'max-w-5xl'
          }`}
        >
          {fighters.map((fighter, index) => (
            <button
              key={fighter.id}
              type="button"
              onClick={() => onSelectFighter(fighter.id)}
              style={{ animationDelay: `${index * 90}ms` }}
              className={`group relative overflow-hidden rounded-2xl border-2 border-stone-600/55 bg-gradient-to-b ${fighter.fallbackGradient} hover:border-amber-300 hover:-translate-y-2 transition-all duration-250 text-left flex flex-col w-full ${
                fighters.length === 1 ? 'max-w-[360px]' : 'sm:w-[300px]'
              } aspect-[3/4] shadow-[0_22px_55px_rgba(0,0,0,0.82)] cursor-pointer animate-card-rise focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300`}
            >
              <img
                src={fighter.portrait}
                alt={fighter.name}
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover object-top group-hover:scale-108 transition-transform duration-500"
              />
              <div className={`absolute inset-0 bg-gradient-to-t ${fighter.panelGlow} opacity-65`} />
              <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/35 to-transparent" />

              <span
                className="hover-sheen pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/30 to-transparent -translate-x-[140%]"
                aria-hidden="true"
              />

              {/* Bottom nameplate + clean unboxed stats */}
              <div className="relative z-10 mt-auto w-full">
                <div className={`h-1 w-full bg-gradient-to-r ${fighter.nameplateBar} opacity-90`} />
                <div className="p-5 bg-black/55">
                  <div className="font-arcade font-semibold text-xs tracking-[0.16em] text-stone-300 uppercase tabular-nums">
                    {fighter.hp} HP · {fighter.fightingStyle}
                  </div>
                  <h2 className="mt-1 font-cinzel-black text-2xl tracking-[0.1em] text-white uppercase leading-tight">
                    {fighter.name}
                  </h2>
                  <div className="mt-1.5 text-xs font-medium text-stone-300">
                    Ultimate: {fighter.ultimate}
                  </div>
                  <div className="mt-4 flex items-center gap-2 font-arcade font-extrabold text-sm tracking-[0.16em] text-amber-300 uppercase">
                    <Eye className="w-4 h-4" aria-hidden="true" />
                    Inspect 3D Model
                  </div>
                </div>
              </div>
            </button>
          ))}
        </div>
      </main>
    </div>
  );
}
