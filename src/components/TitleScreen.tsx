import { useEffect, useRef, useState } from 'react';
import {
  Lock,
  Maximize,
  Minimize,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import gameIconUrl from '../assets/images/game_icon_1797676641907.jpg';
import { LEVEL_LIST } from '../game/levels';
import { LevelId, SaveData } from '../game/types';
import { useFullscreenToggle } from '../utils/fullscreen';

interface TitleScreenProps {
  saveData: SaveData;
  muted: boolean;
  onToggleMute: () => void;
  onSelectLevel: (levelId: LevelId) => void;
  onResetSave: () => void;
}

/**
 * Lightweight animated canvas backdrop showing a night city escape skyline,
 * sweeping helicopter spotlight, distant siren glow, and running Velu silhouette.
 */
function EscapeBackdropCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;
    let width = 0;
    let height = 0;

    const buildings = Array.from({ length: 22 }, (_, i) => ({
      offset: i / 22,
      wFrac: 0.042 + ((i * 19) % 5) * 0.008,
      hFrac: 0.22 + ((i * 37) % 7) * 0.055,
      windows: (i * 13) % 4,
    }));

    const stars = Array.from({ length: 42 }, (_, i) => ({
      x: ((i * 73) % 100) / 100,
      y: ((i * 41) % 48) / 100,
      r: (i % 3 === 0 ? 1.8 : 1.1),
      phase: i * 0.7,
    }));

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const draw = (timeMs: number) => {
      const t = prefersReduced ? 1.2 : timeMs * 0.001;
      const groundY = height * 0.86;

      // Night sky gradient
      const sky = ctx.createLinearGradient(0, 0, 0, height);
      sky.addColorStop(0, '#040814');
      sky.addColorStop(0.55, '#0b1630');
      sky.addColorStop(1, '#10203a');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, height);

      // Subtle moon
      const moonX = width * 0.8;
      const moonY = height * 0.22;
      const moonGlow = ctx.createRadialGradient(moonX, moonY, 6, moonX, moonY, 90);
      moonGlow.addColorStop(0, 'rgba(253, 230, 138, 0.22)');
      moonGlow.addColorStop(1, 'rgba(253, 230, 138, 0)');
      ctx.fillStyle = moonGlow;
      ctx.beginPath();
      ctx.arc(moonX, moonY, 90, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(241, 245, 249, 0.85)';
      ctx.beginPath();
      ctx.arc(moonX, moonY, Math.min(26, Math.max(16, width * 0.022)), 0, Math.PI * 2);
      ctx.fill();

      // Twinkling stars
      for (const s of stars) {
        const alpha = 0.25 + 0.45 * (0.5 + 0.5 * Math.sin(t * 1.8 + s.phase));
        ctx.fillStyle = `rgba(226, 232, 240, ${alpha.toFixed(2)})`;
        ctx.fillRect(s.x * width, s.y * height, s.r, s.r);
      }

      // Distant siren haze along horizon (warm red + cool blue)
      const sirenCycle = 0.5 + 0.5 * Math.sin(t * 3.1);
      const redGlow = ctx.createRadialGradient(
        width * 0.14,
        groundY - 12,
        10,
        width * 0.14,
        groundY - 12,
        width * 0.26
      );
      redGlow.addColorStop(0, `rgba(239, 68, 68, ${(0.08 + sirenCycle * 0.09).toFixed(3)})`);
      redGlow.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = redGlow;
      ctx.fillRect(0, groundY - width * 0.28, width * 0.45, width * 0.35);

      const blueGlow = ctx.createRadialGradient(
        width * 0.86,
        groundY - 12,
        10,
        width * 0.86,
        groundY - 12,
        width * 0.26
      );
      blueGlow.addColorStop(0, `rgba(59, 130, 246, ${(0.08 + (1 - sirenCycle) * 0.09).toFixed(3)})`);
      blueGlow.addColorStop(1, 'rgba(59, 130, 246, 0)');
      ctx.fillStyle = blueGlow;
      ctx.fillRect(width * 0.55, groundY - width * 0.28, width * 0.45, width * 0.35);

      // Sweeping helicopter spotlight beams
      const sweep1X = width * (0.28 + 0.18 * Math.sin(t * 0.65));
      const beam1 = ctx.createLinearGradient(width * 0.18, 0, sweep1X, groundY);
      beam1.addColorStop(0, 'rgba(251, 191, 36, 0.22)');
      beam1.addColorStop(1, 'rgba(251, 191, 36, 0.015)');
      ctx.fillStyle = beam1;
      ctx.beginPath();
      ctx.moveTo(width * 0.18 - 12, -10);
      ctx.lineTo(width * 0.18 + 12, -10);
      ctx.lineTo(sweep1X + 95, groundY + 12);
      ctx.lineTo(sweep1X - 95, groundY + 12);
      ctx.closePath();
      ctx.fill();

      const sweep2X = width * (0.72 + 0.16 * Math.cos(t * 0.55));
      const beam2 = ctx.createLinearGradient(width * 0.82, 0, sweep2X, groundY);
      beam2.addColorStop(0, 'rgba(125, 211, 252, 0.16)');
      beam2.addColorStop(1, 'rgba(125, 211, 252, 0.01)');
      ctx.fillStyle = beam2;
      ctx.beginPath();
      ctx.moveTo(width * 0.82 - 10, -10);
      ctx.lineTo(width * 0.82 + 10, -10);
      ctx.lineTo(sweep2X + 80, groundY + 12);
      ctx.lineTo(sweep2X - 80, groundY + 12);
      ctx.closePath();
      ctx.fill();

      // Parallax scrolling city skyline
      const scrollPx = (t * 28) % Math.max(1, width);
      for (const pass of [0, 1]) {
        for (const b of buildings) {
          const bx = b.offset * width - scrollPx + pass * width;
          const bw = b.wFrac * width + 6;
          const bh = b.hFrac * height;
          if (bx + bw < -20 || bx > width + 20) continue;

          ctx.fillStyle = '#070f1e';
          ctx.fillRect(bx, groundY - bh, bw, bh + 4);

          // Warm lit windows
          ctx.fillStyle = 'rgba(250, 204, 21, 0.28)';
          const cols = Math.max(1, Math.floor((bw - 12) / 14));
          const rows = Math.max(2, Math.floor((bh - 18) / 22));
          for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
              if ((r * 3 + c + b.windows) % 4 === 0) {
                ctx.fillRect(bx + 8 + c * 14, groundY - bh + 12 + r * 22, 6, 8);
              }
            }
          }
        }
      }

      // Ground asphalt strip + dashed yellow line
      ctx.fillStyle = '#0b1220';
      ctx.fillRect(0, groundY, width, height - groundY);
      ctx.fillStyle = '#334155';
      ctx.fillRect(0, groundY, width, 3);

      const dashScroll = (t * 140) % 72;
      ctx.fillStyle = 'rgba(250, 204, 21, 0.45)';
      for (let x = -dashScroll; x < width + 72; x += 72) {
        ctx.fillRect(x, groundY + (height - groundY) * 0.42, 38, 4);
      }

      // Tiny running Velu silhouette carrying his money bag along the street
      const runnerX = ((t * 115) % (width + 120)) - 60;
      const bounce = Math.abs(Math.sin(t * 13)) * 5;
      const stride = Math.sin(t * 13) * 8;
      const ry = groundY - bounce;

      ctx.save();
      ctx.translate(runnerX, ry);
      // Bag
      ctx.fillStyle = '#d97706';
      ctx.fillRect(-20, -34, 14, 16);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(-16, -37, 6, 4);
      // Legs
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-6 + stride * 0.6, -15, 6, 15);
      ctx.fillRect(2 - stride * 0.6, -15, 6, 15);
      // Yellow/blue watchman torso
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(-8, -34, 16, 19);
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(-7, -32, 14, 11);
      // Head & cap
      ctx.fillStyle = '#f4c298';
      ctx.fillRect(-6, -47, 13, 13);
      ctx.fillStyle = '#1e3a8a';
      ctx.fillRect(-7, -51, 16, 6);
      ctx.fillRect(0, -47, 11, 3);
      ctx.restore();

      if (!prefersReduced) {
        rafId = requestAnimationFrame(draw);
      }
    };

    if (prefersReduced) {
      draw(0);
    } else {
      rafId = requestAnimationFrame(draw);
    }

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full block"
      aria-hidden="true"
    />
  );
}

export function TitleScreen({
  saveData,
  muted,
  onToggleMute,
  onSelectLevel,
  onResetSave,
}: TitleScreenProps) {
  const { isFullscreen, toggleFullscreen } = useFullscreenToggle();
  const [iconFailed, setIconFailed] = useState(false);

  // Instant Enter / Space start for arcade feel & itch.io embeds
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        // Don't double-fire if user focused a specific button
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'BUTTON') return;
        e.preventDefault();
        onSelectLevel(saveData.unlocked_level);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onSelectLevel, saveData.unlocked_level]);

  const hasProgress = saveData.unlocked_level > 1 || saveData.total_coins > 0;

  return (
    <div className="relative w-full h-[100dvh] overflow-hidden bg-slate-950 text-slate-100 select-none flex flex-col justify-between">
      {/* Animated Escape Backdrop */}
      <EscapeBackdropCanvas />
      {/* Measured scrim for guaranteed contrast */}
      <div
        className="absolute inset-0 bg-gradient-to-b from-slate-950/60 via-slate-950/35 to-slate-950/80 pointer-events-none"
        aria-hidden="true"
      />

      {/* Top Bar — Clean, Minimal, Unboxed Metadata */}
      <header className="relative z-10 w-full max-w-5xl mx-auto px-4 sm:px-6 pt-4 pb-2 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 text-xs sm:text-sm font-mono-tabular text-slate-300">
          <span className="whitespace-nowrap">
            Coins <strong className="text-amber-400">{saveData.total_coins}</strong>
          </span>
          <span className="text-slate-600" aria-hidden="true">·</span>
          <span className="whitespace-nowrap">
            Stage <strong className="text-white">{saveData.unlocked_level}/4</strong>
          </span>
        </div>

        <div className="flex items-center gap-2">
          {hasProgress && (
            <button
              type="button"
              onClick={onResetSave}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-300 hover:text-rose-300 bg-slate-950/65 border border-slate-700/70 hover:border-rose-500/50 transition-colors cursor-pointer whitespace-nowrap"
              aria-label="Reset saved progress"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Reset</span>
            </button>
          )}
          <button
            type="button"
            onClick={onToggleMute}
            className="p-2.5 rounded-lg bg-slate-950/65 border border-slate-700/70 text-slate-200 hover:text-white hover:border-slate-500 transition-colors cursor-pointer"
            aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
            title={muted ? 'Unmute' : 'Mute'}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            className="p-2.5 rounded-lg bg-slate-950/65 border border-slate-700/70 text-slate-200 hover:text-white hover:border-slate-500 transition-colors cursor-pointer"
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
          >
            {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Center Focal Anchor — Title, Hook, Big Play CTA, Compact Stage Strip */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 sm:px-6 text-center gap-6 sm:gap-7">
        {/* Game Icon Emblem */}
        <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl overflow-hidden bg-slate-900 border-2 border-amber-400/60 shadow-[0_12px_36px_rgba(0,0,0,0.55)] flex items-center justify-center">
          {!iconFailed ? (
            <img
              src={gameIconUrl}
              alt="Y2 Theft Escape game icon"
              referrerPolicy="no-referrer"
              onError={() => setIconFailed(true)}
              className="w-full h-full object-cover scale-[1.06]"
            />
          ) : (
            <svg
              width="60"
              height="60"
              viewBox="0 0 148 148"
              role="img"
              aria-label="Velu the watchman"
            >
              <rect x="24" y="66" width="28" height="36" rx="4" fill="#b45309" />
              <rect x="28" y="70" width="20" height="28" rx="2" fill="#d97706" />
              <rect x="32" y="60" width="12" height="8" fill="#fde047" />
              <rect x="56" y="96" width="12" height="28" fill="#1e293b" />
              <rect x="74" y="96" width="12" height="28" fill="#1e293b" />
              <rect x="52" y="58" width="40" height="40" rx="4" fill="#fbbf24" />
              <rect x="54" y="62" width="36" height="22" rx="3" fill="#0284c7" />
              <rect x="54" y="30" width="36" height="28" rx="10" fill="#f4c298" />
              <rect x="75" y="40" width="7" height="8" rx="2" fill="#2a1810" />
              <rect x="53" y="21" width="38" height="13" fill="#1e3a8a" />
              <rect x="64" y="29" width="34" height="5" fill="#1e3a8a" />
              <rect x="76" y="25" width="7" height="5" fill="#fbbf24" />
            </svg>
          )}
        </div>

        {/* Title & 1-line hook */}
        <div className="space-y-2.5 max-w-xl">
          <h1
            className="text-4xl sm:text-6xl font-extrabold tracking-tight text-white drop-shadow-[0_4px_20px_rgba(0,0,0,0.65)]"
            style={{ textWrap: 'balance' }}
          >
            Y2 <span className="text-amber-400">Theft Escape</span>
          </h1>
          <p className="text-sm sm:text-base text-slate-200/90 leading-relaxed max-w-md mx-auto">
            Framed for a vault heist. Escape 4 action stages and reach the CCTV terminal to clear Velu&apos;s name.
          </p>
        </div>

        {/* Primary CTA */}
        <button
          type="button"
          onClick={() => onSelectLevel(saveData.unlocked_level)}
          className="inline-flex items-center justify-center gap-3 px-9 py-4 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 font-extrabold text-base sm:text-lg tracking-wide shadow-[0_10px_30px_rgba(245,158,11,0.35)] transition-all cursor-pointer whitespace-nowrap"
        >
          <Play className="w-5 h-5 fill-current" />
          {saveData.unlocked_level > 1
            ? `Continue Stage ${saveData.unlocked_level}`
            : 'Play Now'}
        </button>

        {/* Compact Stage Selector Strip (Zero-scroll for itch.io embed) */}
        <div
          className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 w-full max-w-2xl pt-1"
          role="group"
          aria-label="Select stage"
        >
          {LEVEL_LIST.map((lvl) => {
            const unlocked = lvl.id <= saveData.unlocked_level;
            return (
              <button
                key={lvl.id}
                type="button"
                disabled={!unlocked}
                onClick={() => onSelectLevel(lvl.id)}
                className={`px-3 py-2.5 rounded-lg border text-left transition-colors flex items-center justify-between gap-2 ${
                  unlocked
                    ? 'bg-slate-900/85 border-slate-700 hover:border-amber-400 text-white cursor-pointer'
                    : 'bg-slate-950/60 border-slate-800/70 text-slate-500 opacity-65 cursor-not-allowed'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-[11px] font-mono-tabular text-slate-400 leading-tight">
                    Stage {lvl.id}
                  </div>
                  <div className="text-xs sm:text-sm font-bold truncate leading-snug">
                    {lvl.title}
                  </div>
                </div>
                {unlocked ? (
                  <Play className="w-3.5 h-3.5 text-amber-400 fill-current shrink-0" />
                ) : (
                  <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                )}
              </button>
            );
          })}
        </div>
      </main>

      {/* Bottom Minimal Controls Hint */}
      <footer className="relative z-10 w-full max-w-5xl mx-auto px-4 sm:px-6 pb-4 pt-2 flex flex-wrap items-center justify-center sm:justify-between gap-x-4 gap-y-1 text-xs text-slate-400">
        <span className="font-mono-tabular">
          ← → / A D Move · W / ↑ / Space Jump · Enter Play
        </span>
        <span className="hidden sm:inline">Auto-saves progress in browser</span>
      </footer>
    </div>
  );
}
