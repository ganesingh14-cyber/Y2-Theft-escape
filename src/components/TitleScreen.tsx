import { Lock, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { LEVEL_LIST } from '../game/levels';
import { LevelId, SaveData } from '../game/types';

interface TitleScreenProps {
  saveData: SaveData;
  muted: boolean;
  onToggleMute: () => void;
  onSelectLevel: (levelId: LevelId) => void;
  onResetSave: () => void;
}

export function TitleScreen({
  saveData,
  muted,
  onToggleMute,
  onSelectLevel,
  onResetSave,
}: TitleScreenProps) {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-between px-4 py-6 sm:px-8">
      {/* Top Bar */}
      <header className="max-w-5xl w-full mx-auto flex items-center justify-between gap-4 pb-6 border-b border-slate-800/80">
        <div className="text-lg font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0">
          Y2 Theft Escape
        </div>
        <div className="flex items-center gap-6 text-sm text-slate-400">
          <span className="font-mono-tabular whitespace-nowrap shrink-0">
            Total Coins: <strong className="text-amber-400">{saveData.total_coins}</strong>
          </span>
          <span className="hidden sm:inline text-slate-600" aria-hidden="true">·</span>
          <span className="hidden sm:inline font-mono-tabular whitespace-nowrap shrink-0">
            Unlocked: <strong className="text-slate-200">{saveData.unlocked_level}/4</strong>
          </span>
          <button
            type="button"
            onClick={onToggleMute}
            className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 hover:text-white hover:border-slate-700 transition-colors cursor-pointer"
            aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-5xl w-full mx-auto my-auto py-8 space-y-10">
        {/* Hero Story & Protagonist */}
        <section className="grid md:grid-cols-[1fr_auto] gap-8 items-center">
          <div className="space-y-4">
            <p className="text-sm font-medium text-amber-400 tracking-wide">
              2D Escape Platformer · 4 Stages
            </p>
            <h1
              className="text-4xl sm:text-5xl font-extrabold tracking-tight text-white"
              style={{ textWrap: 'balance' }}
            >
              Y2 Theft Escape
            </h1>
            <p className="text-base text-slate-300 max-w-2xl leading-relaxed">
              Velu is an innocent young night watchman framed for a bank vault robbery—left
              holding the planted money bag when the alarms went off. Outrun guards, city traffic,
              and police spotlights to reach the station CCTV terminal and prove the truth.
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onSelectLevel(saveData.unlocked_level)}
                className="inline-flex items-center gap-2.5 px-6 py-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Play className="w-4 h-4 fill-current" />
                {saveData.unlocked_level > 1
                  ? `Continue Level ${saveData.unlocked_level}`
                  : 'Start Level 1'}
              </button>
              <span className="text-xs text-slate-400 font-mono-tabular">
                Move: A/D or ←/→ · Jump: W / ↑ / Space
              </span>
            </div>
          </div>

          {/* Geometric SVG Portrait of Velu */}
          <div className="hidden md:flex items-center justify-center p-6 rounded-xl bg-slate-900 border border-slate-800">
            <svg
              width="148"
              height="148"
              viewBox="0 0 148 148"
              role="img"
              aria-label="Velu the watchman holding a money bag"
            >
              <rect width="148" height="148" rx="10" fill="#0f172a" />
              {/* Spotlight triangle */}
              <polygon points="74,8 22,138 126,138" fill="rgba(251, 191, 36, 0.08)" />
              {/* Ground */}
              <rect x="14" y="124" width="120" height="8" fill="#334155" />
              {/* Money Bag */}
              <rect x="28" y="68" width="28" height="34" rx="4" fill="#b45309" />
              <rect x="32" y="72" width="20" height="26" rx="2" fill="#d97706" />
              <rect x="36" y="62" width="12" height="8" fill="#fde047" />
              <rect x="40" y="78" width="4" height="14" fill="#78350f" />
              <rect x="36" y="82" width="12" height="4" fill="#78350f" />
              {/* Velu Legs */}
              <rect x="58" y="96" width="12" height="26" fill="#1e293b" />
              <rect x="76" y="96" width="12" height="26" fill="#1e293b" />
              <rect x="58" y="120" width="14" height="5" fill="#f8fafc" />
              <rect x="76" y="120" width="14" height="5" fill="#f8fafc" />
              {/* Watchman Hoodie + Vest */}
              <rect x="54" y="60" width="38" height="38" rx="4" fill="#fbbf24" />
              <rect x="56" y="64" width="34" height="22" rx="3" fill="#0284c7" />
              <rect x="54" y="86" width="38" height="8" fill="#5b341a" />
              <rect x="70" y="86" width="7" height="8" fill="#facc15" />
              {/* Head */}
              <rect x="56" y="34" width="34" height="26" rx="10" fill="#f4c298" />
              <rect x="76" y="44" width="6" height="7" rx="2" fill="#2a1810" />
              {/* Cap */}
              <rect x="55" y="26" width="36" height="12" fill="#1e3a8a" />
              <rect x="64" y="33" width="32" height="5" fill="#1e3a8a" />
              <rect x="76" y="29" width="7" height="5" fill="#fbbf24" />
            </svg>
          </div>
        </section>

        {/* Level Select Grid */}
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-lg font-bold text-slate-100">Select Level</h2>
            {saveData.unlocked_level > 1 || saveData.total_coins > 0 ? (
              <button
                type="button"
                onClick={onResetSave}
                className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-rose-400 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Progress
              </button>
            ) : null}
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {LEVEL_LIST.map((lvl) => {
              const unlocked = lvl.id <= saveData.unlocked_level;
              return (
                <button
                  key={lvl.id}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => onSelectLevel(lvl.id)}
                  className={`text-left p-5 rounded-xl border transition-colors flex flex-col justify-between gap-4 ${
                    unlocked
                      ? 'bg-slate-900 border-slate-800 hover:border-amber-500/70 hover:bg-slate-900/90 cursor-pointer'
                      : 'bg-slate-900/40 border-slate-800/50 opacity-55 cursor-not-allowed'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs font-mono-tabular text-slate-400">
                      <span>Level {lvl.id}</span>
                      {unlocked ? (
                        <span className="text-emerald-400 font-semibold">Unlocked</span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-slate-500">
                          <Lock className="w-3.5 h-3.5" />
                          Locked
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-bold text-white">{lvl.title}</h3>
                    <p className="text-xs text-slate-400 leading-relaxed">{lvl.objectiveText}</p>
                  </div>

                  <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-xs font-semibold">
                    <span className={unlocked ? 'text-amber-400' : 'text-slate-500'}>
                      {unlocked ? 'Play Stage' : `Clear Level ${lvl.id - 1}`}
                    </span>
                    {unlocked && <Play className="w-3.5 h-3.5 text-amber-400 fill-current" />}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="max-w-5xl w-full mx-auto pt-4 border-t border-slate-900 text-xs text-slate-500 flex items-center justify-between">
        <span>Progress and total coins save automatically in your browser.</span>
        <span className="hidden sm:inline">4 Stages · Canvas 2D</span>
      </footer>
    </div>
  );
}
