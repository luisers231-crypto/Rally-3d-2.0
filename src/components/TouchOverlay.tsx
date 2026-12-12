import React, { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ArrowUp, ArrowDown } from 'lucide-react';
import { InputManager } from '../game/input/InputManager';
import { TouchLayoutMode } from '../game/types';

interface TouchOverlayProps {
  layout: TouchLayoutMode;
  inputManager: InputManager;
  autoTransmission: boolean;
}

export const TouchOverlay: React.FC<TouchOverlayProps> = ({
  layout,
  inputManager,
  autoTransmission,
}) => {
  const [wheelAngle, setWheelAngle] = useState(0);
  const wheelRef = useRef<HTMLDivElement | null>(null);

  const handleWheelTouch = (e: React.TouchEvent | React.PointerEvent) => {
    if (!wheelRef.current) return;
    const rect = wheelRef.current.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    const angle = Math.atan2(clientX - cx, -(clientY - cy));
    const norm = Math.max(-1, Math.min(1, angle / 1.25));
    setWheelAngle(norm * 68);
    inputManager.setTouchControls({ steer: norm });
  };

  const resetWheel = () => {
    setWheelAngle(0);
    inputManager.setTouchControls({ steer: 0 });
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-30 flex items-end justify-between px-4 sm:px-8">
      {/* Left Zone: Steering */}
      <div className="pointer-events-auto flex items-center gap-3">
        {layout === 'buttons' && (
          <>
            <button
              onPointerDown={() => inputManager.setTouchControls({ steer: -1 })}
              onPointerUp={() => inputManager.setTouchControls({ steer: 0 })}
              onPointerLeave={() => inputManager.setTouchControls({ steer: 0 })}
              className="w-16 h-16 rounded-xl bg-[#0F131A]/90 border border-white/20 flex items-center justify-center active:bg-amber-500 active:text-slate-950"
              aria-label="Girar izquierda"
            >
              <ChevronLeft className="w-8 h-8" />
            </button>
            <button
              onPointerDown={() => inputManager.setTouchControls({ steer: 1 })}
              onPointerUp={() => inputManager.setTouchControls({ steer: 0 })}
              onPointerLeave={() => inputManager.setTouchControls({ steer: 0 })}
              className="w-16 h-16 rounded-xl bg-[#0F131A]/90 border border-white/20 flex items-center justify-center active:bg-amber-500 active:text-slate-950"
              aria-label="Girar derecha"
            >
              <ChevronRight className="w-8 h-8" />
            </button>
          </>
        )}

        {layout === 'wheel' && (
          <div
            ref={wheelRef}
            onPointerDown={handleWheelTouch}
            onPointerMove={(e) => {
              if (e.buttons > 0) handleWheelTouch(e);
            }}
            onPointerUp={resetWheel}
            onPointerCancel={resetWheel}
            onPointerLeave={resetWheel}
            style={{ transform: `rotate(${wheelAngle}deg)` }}
            className="w-32 h-32 rounded-full border-4 border-amber-500/80 bg-[#0F131A]/85 flex items-center justify-center relative cursor-grab active:cursor-grabbing"
          >
            <div className="w-4 h-4 rounded-full bg-amber-500" />
            <div className="absolute top-1 w-2 h-4 bg-red-500 rounded-sm" />
            <div className="absolute inset-x-3 h-2 bg-slate-600/70 rounded" />
          </div>
        )}

        {layout === 'gyro' && (
          <div className="rounded-lg bg-[#0F131A]/90 border border-white/15 px-3 py-2 text-xs text-slate-300">
            Giroscopio Activo · Inclina el dispositivo
          </div>
        )}
      </div>

      {/* Right Zone: Pedals & Handbrake & Sequential Shift */}
      <div className="pointer-events-auto flex items-end gap-3">
        {!autoTransmission && (
          <div className="flex flex-col gap-2">
            <button
              onClick={() => inputManager.triggerShiftUp()}
              className="w-12 h-12 rounded-lg bg-[#0F131A]/90 border border-white/20 flex items-center justify-center active:bg-amber-500"
              aria-label="Subir marcha"
            >
              <ArrowUp className="w-5 h-5" />
            </button>
            <button
              onClick={() => inputManager.triggerShiftDown()}
              className="w-12 h-12 rounded-lg bg-[#0F131A]/90 border border-white/20 flex items-center justify-center active:bg-amber-500"
              aria-label="Bajar marcha"
            >
              <ArrowDown className="w-5 h-5" />
            </button>
          </div>
        )}

        <button
          onPointerDown={() => inputManager.setTouchControls({ handbrake: true })}
          onPointerUp={() => inputManager.setTouchControls({ handbrake: false })}
          onPointerLeave={() => inputManager.setTouchControls({ handbrake: false })}
          className="w-14 h-16 rounded-xl bg-rose-950/90 border border-rose-500/50 text-xs font-bold text-rose-200 active:bg-rose-500 active:text-white"
        >
          HB
        </button>

        <button
          onPointerDown={() => inputManager.setTouchControls({ brake: 1 })}
          onPointerUp={() => inputManager.setTouchControls({ brake: 0 })}
          onPointerLeave={() => inputManager.setTouchControls({ brake: 0 })}
          className="w-16 h-20 rounded-xl bg-[#0F131A]/90 border border-red-500/50 text-xs font-bold text-red-300 active:bg-red-600 active:text-white"
        >
          FRENO
        </button>

        <button
          onPointerDown={() => inputManager.setTouchControls({ throttle: 1 })}
          onPointerUp={() => inputManager.setTouchControls({ throttle: 0 })}
          onPointerLeave={() => inputManager.setTouchControls({ throttle: 0 })}
          className="w-16 h-24 rounded-xl bg-emerald-950/90 border border-emerald-500/60 text-xs font-bold text-emerald-300 active:bg-emerald-500 active:text-slate-950"
        >
          GAS
        </button>
      </div>
    </div>
  );
};
