import { useEffect, useRef, useState } from 'react';
import FightArena, { FighterSide, getFighterMaxHp, getFighterName } from './arena/FightArena';
import ArchGoatDemon from './demon/ArchGoatDemon';
import KrishShowcase from './krish/KrishShowcase';
import MahoragaShowcase from './mahoraga/MahoragaShowcase';
import {
  CameraPreset,
  initSeraphimScene,
  JudgmentUiState,
  SeraphimAction,
  SeraphimController,
  SeraphimVariant
} from './seraphim/SeraphimScene';

type Mode = 'angel' | 'darkAngel' | 'demon' | 'mahoraga' | 'krish' | 'arena';

const INITIAL_JUDGMENT: JudgmentUiState = {
  active: false,
  phase: 'idle',
  titleVisible: false,
  dimOpacity: 0,
  flashOpacity: 0,
  cooldownRemaining: 0
};

const FIGHTER_OPTIONS: Array<{
  id: FighterSide;
  label: string;
  subtitle: string;
  accent: string;
  selectedClass: string;
}> = [
  {
    id: 'angel',
    label: 'Seraphim',
    subtitle: `${getFighterMaxHp('angel')} HP • Golden Judgment`,
    accent: 'text-amber-200',
    selectedClass: 'bg-amber-400/22 border-amber-300/75 text-amber-100'
  },
  {
    id: 'darkAngel',
    label: 'Dark Seraphim',
    subtitle: `${getFighterMaxHp('darkAngel')} HP • Abyssal Judgment`,
    accent: 'text-rose-300',
    selectedClass: 'bg-rose-500/25 border-rose-400/80 text-rose-100'
  },
  {
    id: 'demon',
    label: 'Arch-Goat',
    subtitle: `${getFighterMaxHp('demon')} HP • Malevolent Domain`,
    accent: 'text-red-300',
    selectedClass: 'bg-red-600/25 border-red-400/80 text-red-100'
  },
  {
    id: 'mahoraga',
    label: 'Mahoraga',
    subtitle: `${getFighterMaxHp('mahoraga')} HP • Wheel of Severance`,
    accent: 'text-cyan-200',
    selectedClass: 'bg-cyan-500/25 border-cyan-300/80 text-cyan-100'
  },
  {
    id: 'krish',
    label: 'Krish',
    subtitle: `${getFighterMaxHp('krish')} HP • Heart of Dragon`,
    accent: 'text-amber-300',
    selectedClass: 'bg-amber-500/25 border-amber-300/80 text-amber-100'
  }
];

function SeraphimView({ variant }: { variant: SeraphimVariant }) {
  const isDark = variant === 'dark';
  const mountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<SeraphimController | null>(null);
  const [cameraView, setCameraView] = useState<CameraPreset>('threeQuarter');
  const [activeAction, setActiveAction] = useState<SeraphimAction>('idle');
  const [actionLabel, setActionLabel] = useState(isDark ? 'Abyssal Idle' : 'Serene Idle');
  const [judgmentState, setJudgmentState] = useState<JudgmentUiState>(INITIAL_JUDGMENT);
  const [turntable, setTurntable] = useState(false);
  const [glow, setGlow] = useState(50);
  const [hudOpen, setHudOpen] = useState(true);
  const [webglError, setWebglError] = useState<string | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    setActiveAction('idle');
    setActionLabel(isDark ? 'Abyssal Idle' : 'Serene Idle');
    setJudgmentState(INITIAL_JUDGMENT);
    setCameraView('threeQuarter');
    setTurntable(false);
    setGlow(50);
    setWebglError(null);

    try {
      const controller = initSeraphimScene(container, {
        variant,
        onStateChange: (action, label) => {
          setActiveAction(action);
          setActionLabel(label);
        },
        onCameraChange: (preset) => setCameraView(preset),
        onTurntableChange: (active) => setTurntable(active),
        onToggleHud: () => setHudOpen((open) => !open),
        onJudgmentChange: (state) => setJudgmentState(state)
      });

      controllerRef.current = controller;

      return () => {
        controller.dispose();
        controllerRef.current = null;
      };
    } catch (err) {
      setWebglError(err instanceof Error ? err.message : 'Unable to initialize 3D view.');
      return undefined;
    }
  }, [variant, isDark]);

  return (
    <div
      className={`relative w-full h-screen overflow-hidden select-none text-stone-100 ${
        isDark ? 'bg-[#181016]' : 'bg-[#76726d]'
      }`}
    >
      {/* Isolated WebGL Canvas Container */}
      <div
        ref={mountRef}
        className="w-full h-full cursor-grab active:cursor-grabbing touch-none"
      />

      {webglError && (
        <div className="fixed inset-0 flex items-center justify-center p-6 bg-[#262436]">
          <div className="max-w-sm rounded-2xl border border-amber-300/35 bg-stone-900/90 px-6 py-5 text-center shadow-2xl">
            <div className="text-xs font-bold uppercase tracking-[0.2em] text-amber-200">
              WebGL Unavailable
            </div>
            <p className="mt-2 text-xs text-stone-300 leading-relaxed">{webglError}</p>
          </div>
        </div>
      )}

      {/* Cinematic Overlays for Heaven's / Abyssal Judgment (zero backdrop-blur!) */}
      <div
        className="pointer-events-none fixed inset-0 z-20 bg-black"
        style={{ opacity: judgmentState.dimOpacity }}
      />
      <div
        className={`pointer-events-none fixed inset-0 z-30 ${isDark ? 'bg-rose-200' : 'bg-white'}`}
        style={{ opacity: judgmentState.flashOpacity }}
      />
      <div
        className={`pointer-events-none fixed inset-0 z-40 flex items-center justify-center transition-opacity duration-300 ${
          judgmentState.titleVisible ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <div className="text-center px-6">
          <div
            className={`text-3xl sm:text-5xl md:text-6xl font-serif font-bold tracking-[0.26em] uppercase ${
              isDark ? 'text-rose-100' : 'text-amber-100'
            }`}
            style={{
              textShadow: isDark
                ? '0 0 28px rgba(220,38,38,0.9), 0 0 64px rgba(153,27,27,0.55), 0 4px 18px rgba(0,0,0,0.9)'
                : '0 0 28px rgba(212,175,55,0.85), 0 0 64px rgba(255,220,120,0.45), 0 4px 18px rgba(0,0,0,0.85)'
            }}
          >
            {isDark ? 'Abyssal Judgment' : "Heaven's Judgment"}
          </div>
          <div
            className={`mt-3 mx-auto h-px w-48 sm:w-72 bg-gradient-to-r from-transparent ${
              isDark ? 'via-rose-400/90' : 'via-amber-300/90'
            } to-transparent`}
          />
        </div>
      </div>

      {/* Minimal Top-Left Identity Badge (No backdrop-blur over WebGL) */}
      <div
        className={`fixed top-4 left-4 z-40 px-4 py-2.5 rounded-xl bg-stone-950/80 border shadow-lg ${
          isDark ? 'border-rose-400/40' : 'border-amber-300/35'
        }`}
      >
        <div
          className={`text-xs font-bold tracking-[0.22em] uppercase ${
            isDark ? 'text-rose-300' : 'text-amber-200'
          }`}
        >
          {isDark ? 'Dark Seraphim' : 'Seraphim Ophanim'}
        </div>
        <div className="text-[10px] text-stone-200/90 mt-0.5 font-medium">
          State: {actionLabel}
        </div>
        <div className="text-[9px] text-stone-300/80 mt-0.5 hidden sm:block">
          WASD Fly • Shift Dash • Space Flap • F Volley • E Nova • L Judgment • H HUD
        </div>
      </div>

      {/* Collapsible Unified Bottom Control Dock (hidden during Judgment) */}
      {!judgmentState.active && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[96%] max-w-5xl flex flex-col items-center gap-1.5 pointer-events-none">
          <button
            onClick={() => setHudOpen((open) => !open)}
            className="pointer-events-auto px-3 py-1 rounded-t-lg rounded-b-sm bg-stone-950/84 border border-white/15 text-[10px] font-semibold tracking-wider uppercase text-stone-200 hover:text-amber-200 transition"
          >
            {hudOpen ? '▾ Hide Controls' : '▴ Show Controls'}
          </button>

          {hudOpen && (
            <div
              className={`pointer-events-auto w-full flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 px-3 py-2 rounded-2xl bg-stone-950/86 border shadow-2xl ${
                isDark ? 'border-rose-400/30' : 'border-amber-200/25'
              }`}
            >
              {(
                [
                  { id: 'front', label: 'Front' },
                  { id: 'threeQuarter', label: '3/4 View' },
                  { id: 'side', label: 'Side' },
                  { id: 'core', label: 'Core' }
                ] as const
              ).map((cam) => (
                <button
                  key={cam.id}
                  onClick={() => controllerRef.current?.setPreset(cam.id)}
                  className={`px-2.5 sm:px-3 py-1.5 rounded-xl text-[10px] sm:text-[11px] font-semibold tracking-wider uppercase transition ${
                    cameraView === cam.id
                      ? isDark
                        ? 'bg-rose-500/25 text-rose-200 border border-rose-400/65'
                        : 'bg-amber-400/25 text-amber-200 border border-amber-300/60'
                      : 'text-stone-300 hover:text-white border border-transparent'
                  }`}
                >
                  {cam.label}
                </button>
              ))}

              <div className="hidden sm:block w-px h-5 bg-white/15 mx-0.5" />

              <button
                onClick={() => controllerRef.current?.triggerAction('idle')}
                className={`px-2.5 py-1.5 rounded-xl text-[10px] sm:text-[11px] font-semibold border transition ${
                  activeAction === 'idle'
                    ? 'bg-white/20 border-white/35 text-white'
                    : 'bg-white/5 border-transparent hover:bg-white/15 text-stone-200'
                }`}
              >
                Idle
              </button>
              <button
                onClick={() => controllerRef.current?.triggerAction('flap')}
                className="px-3 py-1.5 rounded-xl text-[10px] sm:text-[11px] font-bold uppercase bg-stone-700 hover:bg-stone-600 border border-stone-400/40 text-stone-100 active:scale-95 transition"
              >
                Flap [Space]
              </button>
              <button
                onClick={() => controllerRef.current?.triggerAction('volley')}
                className={`px-3 py-1.5 rounded-xl text-[10px] sm:text-[11px] font-bold uppercase border text-amber-50 active:scale-95 transition ${
                  isDark
                    ? 'bg-gradient-to-r from-rose-900 to-red-700 hover:from-rose-800 hover:to-red-600 border-rose-300/50'
                    : 'bg-gradient-to-r from-sky-700 to-amber-600 hover:from-sky-600 hover:to-amber-500 border-amber-200/50'
                }`}
              >
                Volley [F]
              </button>
              <button
                onClick={() => controllerRef.current?.triggerAction('nova')}
                className={`px-3 py-1.5 rounded-xl text-[10px] sm:text-[11px] font-bold uppercase border text-amber-50 active:scale-95 transition ${
                  isDark
                    ? 'bg-gradient-to-r from-purple-950 to-rose-700 hover:from-purple-900 hover:to-rose-600 border-rose-300/55'
                    : 'bg-gradient-to-r from-amber-700 to-yellow-600 hover:from-amber-600 hover:to-yellow-500 border-amber-300/55'
                }`}
              >
                {isDark ? 'Void Nova [E]' : 'Solar Nova [E]'}
              </button>
              <button
                onClick={() => controllerRef.current?.triggerAction('eyes')}
                disabled={judgmentState.active}
                className={`px-3 py-1.5 rounded-xl text-[10px] sm:text-[11px] font-bold uppercase border transition active:scale-95 ${
                  judgmentState.active
                    ? isDark
                      ? 'bg-rose-500/35 border-rose-200/80 text-rose-100 cursor-wait'
                      : 'bg-amber-400/35 border-amber-200/80 text-amber-100 shadow-[0_0_16px_rgba(245,198,90,0.45)] cursor-wait'
                    : isDark
                      ? 'bg-rose-950/80 hover:bg-rose-900/85 border-rose-400/55 text-rose-200'
                      : 'bg-amber-950/75 hover:bg-amber-800/80 border-amber-400/45 text-amber-200'
                }`}
              >
                {judgmentState.active
                  ? isDark
                    ? 'Abyssal Judgment...'
                    : "Heaven's Judgment..."
                  : isDark
                    ? 'Abyssal Judgment [L]'
                    : "Heaven's Judgment [L]"}
              </button>
              <button
                onClick={() => controllerRef.current?.toggleTurntable()}
                className={`px-2.5 py-1.5 rounded-xl text-[10px] sm:text-[11px] font-semibold border transition ${
                  turntable
                    ? isDark
                      ? 'bg-rose-500/25 border-rose-300/60 text-rose-200'
                      : 'bg-amber-400/25 border-amber-300/60 text-amber-200'
                    : 'bg-white/5 border-transparent text-stone-300 hover:bg-white/10'
                }`}
              >
                Spin: {turntable ? 'ON' : 'OFF'}
              </button>

              <div className="hidden sm:block w-px h-5 bg-white/15 mx-0.5" />

              <label
                className={`flex items-center gap-2 px-2 py-1 rounded-xl bg-white/5 border border-white/10 text-[10px] sm:text-[11px] font-semibold ${
                  isDark ? 'text-rose-100' : 'text-amber-100'
                }`}
              >
                <span className="uppercase tracking-wider">Glow</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={glow}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setGlow(val);
                    controllerRef.current?.setGlow(val);
                  }}
                  className={`w-20 sm:w-24 cursor-pointer ${
                    isDark ? 'accent-rose-500' : 'accent-amber-400'
                  }`}
                />
                <span
                  className={`w-8 text-right tabular-nums ${
                    isDark ? 'text-rose-200' : 'text-amber-200'
                  }`}
                >
                  {glow}%
                </span>
              </label>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function App() {
  const [mode, setMode] = useState<Mode>('angel');
  const [playerSide, setPlayerSide] = useState<FighterSide>('angel');
  const [cpuSide, setCpuSide] = useState<FighterSide>('demon');
  const [setupOpen, setSetupOpen] = useState(false);

  const openArena = () => {
    setSetupOpen(false);
    setMode('arena');
  };

  return (
    <div className="relative w-full h-screen overflow-hidden bg-[#0b050a]">
      {mode === 'angel' && <SeraphimView key="angel" variant="light" />}
      {mode === 'darkAngel' && <SeraphimView key="darkAngel" variant="dark" />}
      {mode === 'demon' && <ArchGoatDemon />}
      {mode === 'mahoraga' && <MahoragaShowcase />}
      {mode === 'krish' && <KrishShowcase />}
      {mode === 'arena' && (
        <FightArena
          key={`${playerSide}-${cpuSide}`}
          playerSide={playerSide}
          cpuSide={cpuSide}
          onBackToMenu={() => setMode('angel')}
          onOpenSetup={() => setSetupOpen(true)}
        />
      )}

      {/* Top-Right Character & Arena Switcher (hidden inside active arena to keep HP HUD clean) */}
      {mode !== 'arena' && (
        <div className="fixed top-4 right-4 z-50 flex items-center gap-1 p-1 rounded-xl bg-stone-950/88 border border-white/20 shadow-2xl">
          <button
            onClick={() => setMode('angel')}
            className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-[10px] sm:text-[11px] font-bold tracking-wider uppercase transition ${
              mode === 'angel'
                ? 'bg-amber-400/30 text-amber-200 border border-amber-300/65'
                : 'text-stone-300 hover:text-amber-100 border border-transparent'
            }`}
          >
            Angel
          </button>
          <button
            onClick={() => setMode('darkAngel')}
            className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-[10px] sm:text-[11px] font-bold tracking-wider uppercase transition ${
              mode === 'darkAngel'
                ? 'bg-rose-600/35 text-rose-200 border border-rose-400/70'
                : 'text-stone-300 hover:text-rose-200 border border-transparent'
            }`}
          >
            Dark
          </button>
          <button
            onClick={() => setMode('demon')}
            className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-[10px] sm:text-[11px] font-bold tracking-wider uppercase transition ${
              mode === 'demon'
                ? 'bg-red-600/40 text-red-200 border border-red-400/70'
                : 'text-stone-300 hover:text-red-200 border border-transparent'
            }`}
          >
            Demon
          </button>
          <button
            onClick={() => setMode('mahoraga')}
            className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-[10px] sm:text-[11px] font-bold tracking-wider uppercase transition ${
              mode === 'mahoraga'
                ? 'bg-cyan-500/30 text-cyan-200 border border-cyan-300/65'
                : 'text-stone-300 hover:text-cyan-100 border border-transparent'
            }`}
          >
            Mahoraga
          </button>
          <button
            onClick={() => setMode('krish')}
            className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-[10px] sm:text-[11px] font-bold tracking-wider uppercase transition ${
              mode === 'krish'
                ? 'bg-amber-500/30 text-amber-200 border border-amber-300/65'
                : 'text-stone-300 hover:text-amber-100 border border-transparent'
            }`}
          >
            Krish
          </button>
          <button
            onClick={() => setSetupOpen(true)}
            className="px-2.5 sm:px-3 py-1.5 rounded-lg text-[10px] sm:text-[11px] font-bold tracking-wider uppercase bg-gradient-to-r from-amber-600/80 to-red-700/80 hover:from-amber-500 hover:to-red-600 text-white border border-amber-200/45 transition"
          >
            Fight
          </button>
        </div>
      )}

      {/* Fighter Setup Modal (Solid surface, no backdrop-blur over WebGL) */}
      {setupOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-2xl rounded-2xl border border-amber-300/35 bg-stone-950/96 p-6 shadow-2xl">
            <div className="text-center">
              <div className="text-[10px] font-bold uppercase tracking-[0.28em] text-amber-300/85">
                1v1 Arena
              </div>
              <h2 className="mt-1 font-cinzel-black text-2xl sm:text-3xl tracking-[0.14em] uppercase text-white">
                Choose Fighters
              </h2>
            </div>

            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-stone-400 mb-2">
                  Player (You)
                </div>
                <div className="flex flex-col gap-2">
                  {FIGHTER_OPTIONS.map((opt) => (
                    <button
                      key={`p-${opt.id}`}
                      onClick={() => setPlayerSide(opt.id)}
                      className={`text-left px-3.5 py-2.5 rounded-xl border transition ${
                        playerSide === opt.id
                          ? opt.selectedClass
                          : 'bg-white/5 border-white/10 text-stone-300 hover:bg-white/10'
                      }`}
                    >
                      <div className="text-xs font-bold uppercase tracking-wider">{opt.label}</div>
                      <div className="text-[10px] opacity-80 mt-0.5">{opt.subtitle}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-stone-400 mb-2">
                  Opponent (CPU)
                </div>
                <div className="flex flex-col gap-2">
                  {FIGHTER_OPTIONS.map((opt) => (
                    <button
                      key={`c-${opt.id}`}
                      onClick={() => setCpuSide(opt.id)}
                      className={`text-left px-3.5 py-2.5 rounded-xl border transition ${
                        cpuSide === opt.id
                          ? opt.selectedClass
                          : 'bg-white/5 border-white/10 text-stone-300 hover:bg-white/10'
                      }`}
                    >
                      <div className="text-xs font-bold uppercase tracking-wider">{opt.label}</div>
                      <div className="text-[10px] opacity-80 mt-0.5">{opt.subtitle}</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-5 text-center text-[11px] text-stone-400">
              {getFighterName(playerSide)} vs {getFighterName(cpuSide)} • WASD Move • Shift Run • Space / E / F / L Attacks
            </div>

            <div className="mt-5 flex items-center justify-center gap-3">
              <button
                onClick={() => setSetupOpen(false)}
                className="px-4 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 border border-stone-600 text-xs font-bold uppercase tracking-wider text-stone-200 transition"
              >
                Cancel
              </button>
              <button
                onClick={openArena}
                className="px-6 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-red-600 hover:from-amber-400 hover:to-red-500 border border-amber-200/70 text-xs font-bold uppercase tracking-[0.18em] text-white shadow-lg transition"
              >
                Enter Arena
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
