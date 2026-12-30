import { useEffect, useState } from 'react';
import { ArrowLeft, Swords } from 'lucide-react';
import type { FighterSide } from '../arena/FightArena';
import { FIGHTER_ROSTER, getFighterProfile, MENU_BACKDROP_SRC } from '../data/roster';

interface FightSelectScreenProps {
  playerSide: FighterSide;
  cpuSide: FighterSide;
  onSelectPlayer: (id: FighterSide) => void;
  onSelectCpu: (id: FighterSide) => void;
  onStartFight: () => void;
  onBack: () => void;
}

export default function FightSelectScreen({
  playerSide,
  cpuSide,
  onSelectPlayer,
  onSelectCpu,
  onStartFight,
  onBack
}: FightSelectScreenProps) {
  const [activeSlot, setActiveSlot] = useState<'p1' | 'p2'>('p1');
  const [hoveredId, setHoveredId] = useState<FighterSide | null>(null);

  const p1DisplayId = activeSlot === 'p1' && hoveredId ? hoveredId : playerSide;
  const p2DisplayId = activeSlot === 'p2' && hoveredId ? hoveredId : cpuSide;
  const p1 = getFighterProfile(p1DisplayId);
  const p2 = getFighterProfile(p2DisplayId);

  const handleTileClick = (id: FighterSide) => {
    if (activeSlot === 'p1') {
      onSelectPlayer(id);
      setActiveSlot('p2');
    } else {
      onSelectCpu(id);
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'escape') {
        onBack();
        return;
      }
      if (k === 'tab') {
        e.preventDefault();
        setActiveSlot((prev) => (prev === 'p1' ? 'p2' : 'p1'));
        return;
      }
      if (k === 'enter') {
        onStartFight();
        return;
      }
      if (k === 'arrowright' || k === 'd') {
        const currentId = activeSlot === 'p1' ? playerSide : cpuSide;
        const idx = FIGHTER_ROSTER.findIndex((f) => f.id === currentId);
        const next = FIGHTER_ROSTER[(idx + 1) % FIGHTER_ROSTER.length];
        if (activeSlot === 'p1') onSelectPlayer(next.id);
        else onSelectCpu(next.id);
      } else if (k === 'arrowleft' || k === 'a') {
        const currentId = activeSlot === 'p1' ? playerSide : cpuSide;
        const idx = FIGHTER_ROSTER.findIndex((f) => f.id === currentId);
        const prev = FIGHTER_ROSTER[(idx - 1 + FIGHTER_ROSTER.length) % FIGHTER_ROSTER.length];
        if (activeSlot === 'p1') onSelectPlayer(prev.id);
        else onSelectCpu(prev.id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeSlot, playerSide, cpuSide, onBack, onStartFight, onSelectPlayer, onSelectCpu]);

  return (
    <div className="relative w-full h-screen overflow-hidden bg-[#0a080c] text-stone-100 select-none flex flex-col animate-screen-enter">
      {/* Dark industrial metallic backdrop reminiscent of classic arcade stage select */}
      <div className="absolute inset-0 pointer-events-none">
        <img
          src={MENU_BACKDROP_SRC}
          alt=""
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover opacity-35"
        />
        <div
          className="absolute inset-0 opacity-30"
          style={{
            backgroundImage:
              'linear-gradient(rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.06) 1px, transparent 1px)',
            backgroundSize: '42px 42px'
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/75 via-black/40 to-black/95" />
      </div>

      {/* Compact Top Bar */}
      <header className="relative z-20 flex items-center justify-between gap-4 px-5 sm:px-8 pt-4 pb-2 shrink-0">
        <button
          onClick={onBack}
          className="flex items-center gap-2 px-4 py-2 rounded-lg border border-stone-500/45 bg-stone-950/90 hover:border-amber-300/75 hover:bg-stone-900 text-stone-100 font-arcade font-bold text-sm sm:text-base tracking-[0.14em] uppercase whitespace-nowrap shrink-0 transition-all duration-150 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back
        </button>

        <h1 className="font-cinzel-black text-lg sm:text-2xl md:text-3xl tracking-[0.16em] text-white uppercase whitespace-nowrap truncate">
          Choose Fighters
        </h1>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-stone-950/90 border border-white/15 shrink-0">
          <button
            onClick={() => setActiveSlot('p1')}
            className={`px-3 py-1.5 rounded-md font-arcade font-bold text-xs sm:text-sm tracking-[0.12em] uppercase whitespace-nowrap transition-colors cursor-pointer ${
              activeSlot === 'p1'
                ? 'bg-amber-400 text-stone-950'
                : 'text-stone-300 hover:text-white'
            }`}
          >
            Select P1
          </button>
          <button
            onClick={() => setActiveSlot('p2')}
            className={`px-3 py-1.5 rounded-md font-arcade font-bold text-xs sm:text-sm tracking-[0.12em] uppercase whitespace-nowrap transition-colors cursor-pointer ${
              activeSlot === 'p2'
                ? 'bg-rose-500 text-white'
                : 'text-stone-300 hover:text-white'
            }`}
          >
            Select P2
          </button>
        </div>
      </header>

      {/* Main Split Portrait Stage (Tekken-style giant glowing panels) */}
      <main className="relative z-10 flex-1 min-h-0 flex items-stretch justify-center gap-3 sm:gap-6 px-4 sm:px-8 py-2">
        {/* LEFT: P1 Portrait Panel */}
        <button
          type="button"
          onClick={() => setActiveSlot('p1')}
          aria-label={`Select Player 1 fighter, currently ${p1.name}`}
          className={`group relative flex-1 max-w-[440px] flex flex-col justify-end rounded-xl overflow-hidden bg-stone-950/90 border-2 transition-all duration-200 cursor-pointer text-left ${
            activeSlot === 'p1'
              ? 'border-amber-300 shadow-[0_0_38px_rgba(245,158,11,0.45)]'
              : 'border-white/15 opacity-92 hover:border-amber-300/60'
          }`}
        >
          {/* Glow wash behind portrait */}
          <div
            className={`absolute inset-0 bg-gradient-to-t ${p1.panelGlow} transition-opacity duration-300`}
          />
          <div
            className="absolute inset-0 opacity-20"
            style={{
              backgroundImage:
                'repeating-linear-gradient(0deg, rgba(255,255,255,0.08) 0px, rgba(255,255,255,0.08) 1px, transparent 1px, transparent 4px)'
            }}
          />

          {/* Sliding portrait image keyed by displayed fighter */}
          <div key={`p1-${p1.id}`} className="relative w-full h-full overflow-hidden animate-portrait-left">
            <img
              src={p1.portrait}
              alt={p1.name}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-top scale-102"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/92 via-black/15 to-transparent" />
          </div>

          {/* Corner slot indicator */}
          <div className="absolute top-3 left-3 px-2.5 py-1 rounded bg-stone-950/90 border border-amber-300/60 font-arcade font-extrabold text-xs tracking-[0.18em] text-amber-200 uppercase">
            P1 · You
          </div>

          {/* Tekken-style glowing bottom nameplate */}
          <div key={`p1-plate-${p1.id}`} className="relative z-10 w-full animate-nameplate">
            <div className={`h-1.5 w-full bg-gradient-to-r ${p1.nameplateBar}`} />
            <div className="bg-stone-950/96 px-4 py-2.5 sm:py-3 flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5">
              <div className="font-cinzel-black text-xl sm:text-2xl md:text-3xl tracking-[0.1em] text-white uppercase leading-none truncate">
                {p1.shortName}
              </div>
              <div className="font-arcade font-semibold text-xs sm:text-sm tracking-[0.12em] text-stone-300 uppercase tabular-nums whitespace-nowrap">
                {p1.hp} HP · {p1.categoryLabel}
              </div>
            </div>
          </div>
        </button>

        {/* CENTER: Dramatic VS & Start Fight Control */}
        <div className="flex flex-col items-center justify-center shrink-0 gap-3 sm:gap-5 px-1 sm:px-3">
          <div
            className="font-cinzel-black text-3xl sm:text-5xl md:text-6xl tracking-[0.06em] text-transparent bg-clip-text bg-gradient-to-b from-yellow-200 via-amber-400 to-red-600 select-none"
            style={{ filter: 'drop-shadow(0 0 22px rgba(245,158,11,0.55))' }}
          >
            VS
          </div>

          <button
            onClick={onStartFight}
            className="group relative overflow-hidden px-5 sm:px-7 py-3 sm:py-3.5 rounded-xl border-2 border-amber-200/85 bg-gradient-to-b from-amber-500 via-orange-600 to-red-700 text-white shadow-[0_10px_30px_rgba(234,88,12,0.55)] hover:shadow-[0_14px_38px_rgba(251,191,36,0.7)] hover:scale-105 active:scale-95 transition-all duration-150 whitespace-nowrap cursor-pointer"
          >
            <span
              className="hover-sheen pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/40 to-transparent -translate-x-[140%]"
              aria-hidden="true"
            />
            <span className="relative flex items-center gap-2 font-arcade font-extrabold text-base sm:text-xl tracking-[0.16em] uppercase">
              <Swords className="w-5 h-5" aria-hidden="true" />
              Fight
            </span>
          </button>

          <div className="hidden md:block text-center text-[11px] font-arcade font-semibold tracking-[0.14em] text-stone-400 uppercase leading-tight">
            {activeSlot === 'p1' ? 'Pick P1 Fighter' : 'Pick P2 Opponent'}
          </div>
        </div>

        {/* RIGHT: P2 Portrait Panel */}
        <button
          type="button"
          onClick={() => setActiveSlot('p2')}
          aria-label={`Select Player 2 opponent, currently ${p2.name}`}
          className={`group relative flex-1 max-w-[440px] flex flex-col justify-end rounded-xl overflow-hidden bg-stone-950/90 border-2 transition-all duration-200 cursor-pointer text-left ${
            activeSlot === 'p2'
              ? 'border-rose-400 shadow-[0_0_38px_rgba(244,63,94,0.45)]'
              : 'border-white/15 opacity-92 hover:border-rose-400/60'
          }`}
        >
          <div
            className={`absolute inset-0 bg-gradient-to-t ${p2.panelGlow} transition-opacity duration-300`}
          />
          <div
            className="absolute inset-0 opacity-20"
            style={{
              backgroundImage:
                'repeating-linear-gradient(0deg, rgba(255,255,255,0.08) 0px, rgba(255,255,255,0.08) 1px, transparent 1px, transparent 4px)'
            }}
          />

          <div key={`p2-${p2.id}`} className="relative w-full h-full overflow-hidden animate-portrait-right">
            <img
              src={p2.portrait}
              alt={p2.name}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-top scale-102"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/92 via-black/15 to-transparent" />
          </div>

          <div className="absolute top-3 right-3 px-2.5 py-1 rounded bg-stone-950/90 border border-rose-400/60 font-arcade font-extrabold text-xs tracking-[0.18em] text-rose-200 uppercase">
            P2 · CPU
          </div>

          <div key={`p2-plate-${p2.id}`} className="relative z-10 w-full animate-nameplate">
            <div className={`h-1.5 w-full bg-gradient-to-r ${p2.nameplateBar}`} />
            <div className="bg-stone-950/96 px-4 py-2.5 sm:py-3 flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5">
              <div className="font-cinzel-black text-xl sm:text-2xl md:text-3xl tracking-[0.1em] text-white uppercase leading-none truncate">
                {p2.shortName}
              </div>
              <div className="font-arcade font-semibold text-xs sm:text-sm tracking-[0.12em] text-stone-300 uppercase tabular-nums whitespace-nowrap">
                {p2.hp} HP · {p2.categoryLabel}
              </div>
            </div>
          </div>
        </button>
      </main>

      {/* BOTTOM: Tekken-style Horizontal Metallic Roster Card Strip */}
      <section className="relative z-20 shrink-0 px-4 sm:px-8 pt-2 pb-4 sm:pb-5">
        <div className="mx-auto max-w-6xl rounded-xl border-2 border-stone-500/60 bg-stone-950/94 p-2 shadow-[0_12px_40px_rgba(0,0,0,0.85)]">
          <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
            {FIGHTER_ROSTER.map((fighter) => {
              const isP1 = playerSide === fighter.id;
              const isP2 = cpuSide === fighter.id;
              const isFocused = (activeSlot === 'p1' && isP1) || (activeSlot === 'p2' && isP2);

              return (
                <button
                  key={fighter.id}
                  type="button"
                  onMouseEnter={() => setHoveredId(fighter.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onFocus={() => setHoveredId(fighter.id)}
                  onBlur={() => setHoveredId(null)}
                  onClick={() => handleTileClick(fighter.id)}
                  className={`group relative aspect-[3/4] sm:aspect-[4/3] md:aspect-[5/4] overflow-hidden rounded-lg border-2 bg-gradient-to-b ${fighter.fallbackGradient} transition-all duration-150 cursor-pointer ${
                    isFocused
                      ? `${fighter.tileActiveBorder} scale-[1.03] z-10`
                      : isP1
                        ? 'border-amber-300/75'
                        : isP2
                          ? 'border-rose-400/75'
                          : 'border-stone-700 hover:border-amber-200/70'
                  }`}
                >
                  <img
                    src={fighter.portrait}
                    alt={fighter.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-top group-hover:scale-110 transition-transform duration-200"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/15 to-transparent" />

                  {/* Corner P1 / P2 selection flags */}
                  <div className="absolute top-1.5 left-1.5 flex items-center gap-1">
                    {isP1 && (
                      <span className="px-1.5 py-0.5 rounded-sm bg-amber-400 text-stone-950 font-arcade font-extrabold text-[10px] sm:text-xs leading-none uppercase">
                        1P
                      </span>
                    )}
                    {isP2 && (
                      <span className="px-1.5 py-0.5 rounded-sm bg-rose-500 text-white font-arcade font-extrabold text-[10px] sm:text-xs leading-none uppercase">
                        2P
                      </span>
                    )}
                  </div>

                  {/* Card nameplate */}
                  <div className="absolute inset-x-0 bottom-0 px-2 pb-1.5 pt-4 text-center">
                    <div className="font-arcade font-extrabold text-xs sm:text-sm md:text-base tracking-[0.08em] text-white uppercase leading-tight truncate">
                      {fighter.name}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
        <div className="mt-2 text-center font-arcade text-xs tracking-[0.16em] text-stone-400 uppercase">
          Click a card to assign {activeSlot === 'p1' ? 'P1 (You)' : 'P2 (CPU)'} · Enter Start Fight · Tab Switch Slot · Esc Back
        </div>
      </section>
    </div>
  );
}
