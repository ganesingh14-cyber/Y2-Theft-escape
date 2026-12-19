import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Gamepad2,
  Home,
  Maximize,
  Maximize2,
  Minimize,
  Minimize2,
  RotateCcw,
  ShieldAlert,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { soundEngine } from '../game/audio';
import { createLevelRuntime, InputState, stepLevel } from '../game/engine';
import { LEVELS } from '../game/levels';
import { createThreeWorld, ThreeWorldController } from '../game/threeScene';
import { LevelId, LevelRuntime, PlayPhase, SaveData } from '../game/types';
import { useFullscreenToggle } from '../utils/fullscreen';

interface GameViewProps {
  levelId: LevelId;
  saveData: SaveData;
  muted: boolean;
  onToggleMute: () => void;
  onAddCoins: (count: number) => void;
  onLevelComplete: (clearedLevel: LevelId) => void;
  onAutoAdvance: (nextLevel: LevelId | 'ENDING') => void;
  onExitToTitle: () => void;
}

interface HudSnapshot {
  coinsCollected: number;
  distanceMeters: number;
  exposure: number;
  copDistanceM: number | null;
  hintMessage: string | null;
}

export function GameView({
  levelId,
  saveData,
  muted,
  onToggleMute,
  onAddCoins,
  onLevelComplete,
  onAutoAdvance,
  onExitToTitle,
}: GameViewProps) {
  const def = LEVELS[levelId];
  const { isFullscreen, toggleFullscreen } = useFullscreenToggle();
  const mountRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<ThreeWorldController | null>(null);
  const runtimeRef = useRef<LevelRuntime>(createLevelRuntime(def));
  const phaseRef = useRef<PlayPhase>('ACTIVE');
  const closeUpRef = useRef<boolean>(true);
  const keysRef = useRef<{
    left: boolean;
    right: boolean;
    jumpHeld: boolean;
    jumpQueued: boolean;
  }>({
    left: false,
    right: false,
    jumpHeld: false,
    jumpQueued: false,
  });

  const [phase, setPhase] = useState<PlayPhase>('ACTIVE');
  const [gameOverReason, setGameOverReason] = useState<string>('');
  const [closeUp, setCloseUp] = useState<boolean>(true);
  const [showTouchPad, setShowTouchPad] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 900;
  });
  const [hud, setHud] = useState<HudSnapshot>({
    coinsCollected: 0,
    distanceMeters: 0,
    exposure: 0,
    copDistanceM: null,
    hintMessage: null,
  });

  useEffect(() => {
    closeUpRef.current = closeUp;
  }, [closeUp]);

  const startFreshRun = useCallback(() => {
    const levelDef = LEVELS[levelId];
    runtimeRef.current = createLevelRuntime(levelDef);
    phaseRef.current = 'ACTIVE';
    setPhase('ACTIVE');
    setGameOverReason('');
    setHud({
      coinsCollected: 0,
      distanceMeters: 0,
      exposure: 0,
      copDistanceM: levelDef.hasTrailingPolice ? 15 : null,
      hintMessage: null,
    });
  }, [levelId]);

  // 2.5s Level Complete auto-advance timer
  useEffect(() => {
    if (phase !== 'LEVEL_COMPLETE') return;
    const timer = window.setTimeout(() => {
      if (levelId < 4) {
        onAutoAdvance((levelId + 1) as LevelId);
      } else {
        onAutoAdvance('ENDING');
      }
    }, 2500);

    return () => window.clearTimeout(timer);
  }, [phase, levelId, onAutoAdvance]);

  // Keyboard Listeners
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      soundEngine.unlock();
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        if (e.code === 'ArrowLeft') e.preventDefault();
        keysRef.current.left = true;
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        if (e.code === 'ArrowRight') e.preventDefault();
        keysRef.current.right = true;
      } else if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        if (phaseRef.current === 'GAME_OVER' && e.code === 'Space') {
          startFreshRun();
          return;
        }
        if (!keysRef.current.jumpHeld) {
          keysRef.current.jumpQueued = true;
        }
        keysRef.current.jumpHeld = true;
      } else if (e.code === 'KeyR' || (e.code === 'Enter' && phaseRef.current === 'GAME_OVER')) {
        if (phaseRef.current !== 'LEVEL_COMPLETE') {
          startFreshRun();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        keysRef.current.left = false;
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        keysRef.current.right = false;
      } else if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        keysRef.current.jumpHeld = false;
      }
    };

    const onBlur = () => {
      keysRef.current.left = false;
      keysRef.current.right = false;
      keysRef.current.jumpHeld = false;
      keysRef.current.jumpQueued = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [startFreshRun]);

  // Mount Three.js 3D scene and run 60 FPS loop (with Software WebGL pacing guard)
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    startFreshRun();
    const world = createThreeWorld(container, runtimeRef.current);
    worldRef.current = world;

    const handleResize = () => {
      if (!container) return;
      world.resize(container.clientWidth, container.clientHeight);
    };
    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => handleResize())
        : null;
    if (resizeObserver) {
      resizeObserver.observe(container);
    }
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);

    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let hudSyncCounter = 0;

    function afterDraw(cb: () => void) {
      const gl = world.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const poll = () => {
        if (disposed) {
          gl.deleteSync(sync);
          return;
        }
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const rt = runtimeRef.current;

      if (phaseRef.current === 'ACTIVE') {
        const input: InputState = {
          left: keysRef.current.left,
          right: keysRef.current.right,
          jumpHeld: keysRef.current.jumpHeld,
          jumpPressed: keysRef.current.jumpQueued,
        };
        keysRef.current.jumpQueued = false;

        const res = stepLevel(rt, input, dt);

        if (res.coinPickedUp > 0) {
          onAddCoins(res.coinPickedUp);
        }

        if (res.levelCleared) {
          phaseRef.current = 'LEVEL_COMPLETE';
          setPhase('LEVEL_COMPLETE');
          onLevelComplete(levelId);
        } else if (res.gameOverReason) {
          phaseRef.current = 'GAME_OVER';
          setPhase('GAME_OVER');
          setGameOverReason(res.gameOverReason);
        }
      }

      world.update(rt, dt, closeUpRef.current);

      hudSyncCounter += 1;
      if (hudSyncCounter >= 3 || phaseRef.current !== 'ACTIVE') {
        hudSyncCounter = 0;
        const copGap = rt.trailingPolice.active
          ? Math.max(0, Math.round((rt.player.x - (rt.trailingPolice.x + rt.trailingPolice.w)) / 12))
          : null;
        setHud({
          coinsCollected: rt.coinsCollected,
          distanceMeters: rt.distanceMeters,
          exposure: rt.helicopter.exposure,
          copDistanceM: copGap,
          hintMessage: rt.hintMessage,
        });
      }

      if (world.isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    if (world.isSoftwareGl) {
      frameId = window.setTimeout(tick, 16);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      if (resizeObserver) {
        resizeObserver.disconnect();
      }
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
      world.dispose();
      worldRef.current = null;
    };
  }, [levelId, onAddCoins, onLevelComplete, startFreshRun]);

  // Touch handlers
  const setLeftTouch = (down: boolean) => {
    soundEngine.unlock();
    keysRef.current.left = down;
  };
  const setRightTouch = (down: boolean) => {
    soundEngine.unlock();
    keysRef.current.right = down;
  };
  const setJumpTouch = (down: boolean) => {
    soundEngine.unlock();
    if (down && !keysRef.current.jumpHeld) {
      keysRef.current.jumpQueued = true;
    }
    keysRef.current.jumpHeld = down;
  };

  return (
    <div className="relative w-full h-[100dvh] overflow-hidden bg-slate-950 text-slate-100 select-none touch-none">
      {/* Dedicated Three.js WebGL Mount Container */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Top-Left Minimalist HUD (Coins, Distance, Total, Mobile Level Tag) */}
      <div className="pointer-events-none absolute top-3 left-3 sm:top-4 sm:left-4 z-10 flex flex-col gap-1.5 max-w-[calc(100vw-180px)]">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-lg bg-slate-950/80 border border-slate-800 text-xs sm:text-sm font-mono-tabular">
          <span className="sm:hidden font-bold text-amber-400">L{levelId}</span>
          {def.hasDistanceTracker && (
            <>
              <span>
                <span className="hidden sm:inline">Distance: </span>
                <strong className="text-sky-400">
                  {hud.distanceMeters}/{def.totalMeters}m
                </strong>
              </span>
              <span className="text-slate-600" aria-hidden="true">·</span>
            </>
          )}
          <span>
            Coins:{' '}
            <strong className="text-amber-400">
              {hud.coinsCollected}/{def.coinsTarget}
            </strong>
          </span>
          <span className="hidden sm:inline text-slate-600" aria-hidden="true">·</span>
          <span className="hidden sm:inline text-slate-400 text-xs">
            Saved: <strong className="text-slate-200">{saveData.total_coins}</strong>
          </span>
        </div>

        {hud.copDistanceM !== null && (
          <div className="inline-flex self-start px-2.5 py-1 rounded-md bg-rose-950/85 border border-rose-500/60 text-xs font-mono-tabular text-rose-200">
            Officer: <strong className="ml-1 text-white">{hud.copDistanceM}m</strong>
          </div>
        )}

        {def.hasHelicopter && hud.exposure > 0.05 && (
          <div className="inline-flex self-start px-2.5 py-1 rounded-md bg-rose-950/85 border border-rose-500/60 text-xs font-mono-tabular text-rose-200">
            Spotlight: <strong className="ml-1 text-white">{Math.round(hud.exposure * 100)}%</strong>
          </div>
        )}

        {hud.hintMessage && (
          <div className="inline-flex self-start px-2.5 py-1 rounded-md bg-amber-950/90 border border-amber-400/70 text-xs font-semibold text-amber-200">
            {hud.hintMessage}
          </div>
        )}
      </div>

      {/* Top-Right Compact Utility Icons */}
      <div className="absolute top-3 right-3 sm:top-4 sm:right-4 z-10 flex items-center gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={() => setCloseUp((v) => !v)}
          className="p-2 sm:p-2.5 rounded-lg bg-slate-950/80 border border-slate-800 text-slate-200 hover:text-white hover:border-slate-600 transition-colors cursor-pointer"
          title={closeUp ? 'Switch to wider view' : 'Switch to close-up camera'}
          aria-label={closeUp ? 'Wide camera' : 'Close-up camera'}
        >
          {closeUp ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
        </button>
        <button
          type="button"
          onClick={() => setShowTouchPad((v) => !v)}
          className={`p-2 sm:p-2.5 rounded-lg border transition-colors cursor-pointer ${
            showTouchPad
              ? 'bg-amber-500 text-slate-950 border-amber-400'
              : 'bg-slate-950/80 border-slate-800 text-slate-200 hover:text-white'
          }`}
          title="Toggle on-screen touch controls"
          aria-label="Toggle touch controls"
        >
          <Gamepad2 className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={startFreshRun}
          className="p-2 sm:p-2.5 rounded-lg bg-slate-950/80 border border-slate-800 text-slate-200 hover:text-white hover:border-slate-600 transition-colors cursor-pointer"
          title="Restart level (R)"
          aria-label="Restart level"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onToggleMute}
          className="p-2 sm:p-2.5 rounded-lg bg-slate-950/80 border border-slate-800 text-slate-200 hover:text-white hover:border-slate-600 transition-colors cursor-pointer"
          aria-label={muted ? 'Unmute audio' : 'Mute audio'}
        >
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>
        <button
          type="button"
          onClick={toggleFullscreen}
          className="p-2 sm:p-2.5 rounded-lg bg-slate-950/80 border border-slate-800 text-slate-200 hover:text-white hover:border-slate-600 transition-colors cursor-pointer"
          title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
          aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
        >
          {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
        </button>
        <button
          type="button"
          onClick={onExitToTitle}
          className="inline-flex items-center gap-1.5 px-2.5 py-2 sm:px-3 sm:py-2.5 rounded-lg bg-slate-950/80 border border-slate-800 text-xs font-semibold text-slate-200 hover:text-white hover:border-slate-600 transition-colors cursor-pointer"
        >
          <Home className="w-4 h-4" />
          <span className="hidden sm:inline">Menu</span>
        </button>
      </div>

      {/* Bottom-Center Subtle Objective & Controls (Desktop) */}
      <div className="pointer-events-none hidden lg:flex absolute bottom-4 left-1/2 -translate-x-1/2 z-10 px-3.5 py-1.5 rounded-lg bg-slate-950/75 border border-slate-800/90 text-xs text-slate-300 whitespace-nowrap">
        {def.objectiveText} · A/D or ←/→ Run · W/↑/Space Jump
      </div>

      {/* Bottom-Right Level Tag (Desktop / when touch pad hidden) */}
      <div
        className={`pointer-events-none hidden sm:block absolute bottom-4 right-4 z-10 px-3 py-1.5 rounded-lg bg-slate-950/80 border border-slate-800 text-xs font-bold text-amber-400 ${
          showTouchPad ? 'sm:hidden' : ''
        }`}
      >
        Level {levelId} · {def.title}
      </div>

      {/* Compact Fixed Corner Touch Controls */}
      {showTouchPad && (
        <>
          <div className="fixed bottom-3 left-3 z-10 flex items-center gap-2">
            <button
              type="button"
              className="touch-control w-12 h-11 sm:w-14 sm:h-12 rounded-xl bg-slate-950/75 active:bg-slate-800 border border-slate-700/90 flex items-center justify-center text-white"
              onPointerDown={(e) => {
                e.preventDefault();
                setLeftTouch(true);
              }}
              onPointerUp={() => setLeftTouch(false)}
              onPointerLeave={() => setLeftTouch(false)}
              onPointerCancel={() => setLeftTouch(false)}
              aria-label="Run Left"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              className="touch-control w-12 h-11 sm:w-14 sm:h-12 rounded-xl bg-slate-950/75 active:bg-slate-800 border border-slate-700/90 flex items-center justify-center text-white"
              onPointerDown={(e) => {
                e.preventDefault();
                setRightTouch(true);
              }}
              onPointerUp={() => setRightTouch(false)}
              onPointerLeave={() => setRightTouch(false)}
              onPointerCancel={() => setRightTouch(false)}
              aria-label="Run Right"
            >
              <ArrowRight className="w-5 h-5" />
            </button>
          </div>

          <div className="fixed bottom-3 right-3 z-10">
            <button
              type="button"
              className="touch-control w-16 h-11 sm:w-20 sm:h-12 rounded-xl bg-amber-500/90 active:bg-amber-400 text-slate-950 font-bold text-xs sm:text-sm flex items-center justify-center gap-1"
              onPointerDown={(e) => {
                e.preventDefault();
                setJumpTouch(true);
              }}
              onPointerUp={() => setJumpTouch(false)}
              onPointerLeave={() => setJumpTouch(false)}
              onPointerCancel={() => setJumpTouch(false)}
              aria-label="Jump"
            >
              <ArrowUp className="w-4 h-4" />
              <span>JUMP</span>
            </button>
          </div>
        </>
      )}

      {/* Level Complete 2.5s Banner */}
      {phase === 'LEVEL_COMPLETE' && (
        <div className="absolute inset-0 z-20 bg-slate-950/75 flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-slate-900 border border-emerald-500/60 rounded-xl p-6 text-center space-y-3">
            <div className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-emerald-500/15 text-emerald-400">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-white">
              {def.completeBanner}
            </h2>
            <p className="text-xs sm:text-sm text-slate-300">
              {levelId < 4
                ? `Unlocking Level ${levelId + 1} · Loading next stage...`
                : 'Opening CCTV Evidence Replay...'}
            </p>
          </div>
        </div>
      )}

      {/* Game Over Overlay */}
      {phase === 'GAME_OVER' && (
        <div className="absolute inset-0 z-20 bg-slate-950/80 flex items-center justify-center p-4">
          <div className="max-w-sm w-full bg-slate-900 border border-rose-500/60 rounded-xl p-6 text-center space-y-4">
            <div className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-rose-500/15 text-rose-400">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h2 className="text-2xl font-extrabold text-white">Caught!</h2>
              <p className="text-sm text-slate-300">{gameOverReason}</p>
            </div>
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={onExitToTitle}
                className="px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-semibold transition-colors cursor-pointer"
              >
                Menu
              </button>
              <button
                type="button"
                onClick={startFreshRun}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-bold transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Retry
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
