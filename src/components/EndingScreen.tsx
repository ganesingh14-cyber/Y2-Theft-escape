import { useEffect, useRef } from 'react';
import { CheckCircle2, Home, RotateCcw } from 'lucide-react';
import { SaveData } from '../game/types';

interface EndingScreenProps {
  saveData: SaveData;
  onPlayAgain: () => void;
  onBackToTitle: () => void;
}

export function EndingScreen({ saveData, onPlayAgain, onBackToTitle }: EndingScreenProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Animated CCTV Replay Canvas proving Velu was framed
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const start = performance.now();

    const drawFrame = (now: number) => {
      const t = ((now - start) / 1000) % 6;

      // Dark CCTV monitor background
      ctx.fillStyle = '#07131e';
      ctx.fillRect(0, 0, 560, 260);

      // Vault floor & wall
      ctx.fillStyle = '#0f2336';
      ctx.fillRect(0, 196, 560, 64);
      ctx.fillStyle = '#1e3a5f';
      ctx.fillRect(60, 46, 120, 150);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.strokeRect(60, 46, 120, 150);

      // Real Thief (ski mask) drops bag onto unsuspecting Velu
      const thiefX = t < 2.5 ? 120 + t * 55 : 257 - (t - 2.5) * 90;
      // Thief sprite
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(thiefX, 146, 26, 50);
      ctx.fillStyle = '#334155';
      ctx.fillRect(thiefX + 4, 130, 18, 16); // mask
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(thiefX + 14, 135, 5, 4); // eye slit

      // Watchman Velu standing guard on right
      const veluX = 335;
      ctx.fillStyle = '#0ea5e9';
      ctx.fillRect(veluX, 148, 24, 28);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(veluX + 2, 176, 20, 20);
      ctx.fillStyle = '#d99b66';
      ctx.fillRect(veluX + 4, 134, 16, 14);
      ctx.fillStyle = '#1e3a8a';
      ctx.fillRect(veluX + 2, 128, 20, 6);

      // Money bag flying from thief to Velu around t = 2.0..2.8
      const bagX = t < 2.0 ? thiefX + 18 : t < 2.7 ? thiefX + 18 + ((t - 2.0) / 0.7) * (veluX - 24 - (thiefX + 18)) : veluX - 18;
      const bagY = t >= 2.0 && t < 2.7 ? 155 - Math.sin(((t - 2.0) / 0.7) * Math.PI) * 34 : 158;
      ctx.fillStyle = '#d97706';
      ctx.fillRect(bagX, bagY, 16, 18);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(bagX + 4, bagY - 3, 8, 4);

      // Scanlines
      ctx.fillStyle = 'rgba(34, 211, 238, 0.05)';
      for (let sy = 0; sy < 260; sy += 4) {
        ctx.fillRect(0, sy, 560, 1);
      }

      // Timestamp overlay
      ctx.fillStyle = '#22d3ee';
      ctx.font = '700 12px "JetBrains Mono", monospace';
      ctx.fillText('CAM-04 BANK VAULT · 02:14:09 AM', 16, 24);
      ctx.fillStyle = '#10b981';
      ctx.fillText(t > 2.7 ? 'EVIDENCE LOCKED: VELU FRAMED BY INTRUDER' : 'PLAYING FOOTAGE...', 16, 244);

      rafId = requestAnimationFrame(drawFrame);
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4 sm:p-8">
      <div className="max-w-2xl w-full bg-slate-900 border border-slate-800 rounded-xl p-6 sm:p-8 space-y-6">
        <div className="flex items-center gap-3 text-emerald-400">
          <CheckCircle2 className="w-6 h-6 shrink-0" />
          <span className="text-sm font-semibold tracking-wide">
            Case Closed · Innocent Verdict Proven
          </span>
        </div>

        <div className="space-y-2">
          <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
            Velu Is Proven Innocent!
          </h1>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            The Police Station CCTV terminal recovered the vault recording from 02:14 AM,
            showing the masked intruder planting the stolen money bag on watchman Velu before
            fleeing. All charges are cleared!
          </p>
        </div>

        {/* CCTV Evidence Playback */}
        <div className="rounded-lg overflow-hidden border border-cyan-500/40 bg-slate-950">
          <canvas
            ref={canvasRef}
            width={560}
            height={260}
            className="w-full h-auto block"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-800">
          <div className="text-sm font-mono-tabular text-slate-300">
            Total Coins Saved: <strong className="text-amber-400">{saveData.total_coins}</strong>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBackToTitle}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <Home className="w-4 h-4" />
              Level Select
            </button>
            <button
              type="button"
              onClick={onPlayAgain}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              Play Again
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
