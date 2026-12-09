import React, { useRef, useState } from 'react';

interface TouchJoystickProps {
  onMove: (x: number, z: number) => void;
}

const OUTER_RADIUS = 44; // 88px diameter
const MAX_TRAVEL = 28;

export const TouchJoystick: React.FC<TouchJoystickProps> = React.memo(
  ({ onMove }) => {
    const baseRef = useRef<HTMLDivElement | null>(null);
    const activePointerIdRef = useRef<number | null>(null);
    const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({
      x: 0,
      y: 0,
    });

    const updateFromClientPos = (clientX: number, clientY: number) => {
      const el = baseRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;

      let dx = clientX - centerX;
      let dy = clientY - centerY;
      const dist = Math.hypot(dx, dy);

      if (dist > MAX_TRAVEL) {
        const scale = MAX_TRAVEL / dist;
        dx *= scale;
        dy *= scale;
      }

      setKnobOffset({ x: dx, y: dy });
      onMove(dx / MAX_TRAVEL, dy / MAX_TRAVEL);
    };

    const resetStick = () => {
      activePointerIdRef.current = null;
      setKnobOffset({ x: 0, y: 0 });
      onMove(0, 0);
    };

    return (
      <div
        ref={baseRef}
        role="application"
        aria-label="Kontrol Arah Jalan PM"
        onPointerDown={(e) => {
          e.stopPropagation();
          if (activePointerIdRef.current !== null) return;
          activePointerIdRef.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          updateFromClientPos(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (activePointerIdRef.current !== e.pointerId) return;
          e.stopPropagation();
          updateFromClientPos(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (activePointerIdRef.current !== e.pointerId) return;
          e.stopPropagation();
          resetStick();
        }}
        onPointerCancel={(e) => {
          if (activePointerIdRef.current !== e.pointerId) return;
          e.stopPropagation();
          resetStick();
        }}
        onTouchStart={(e) => e.stopPropagation()}
        style={{
          width: OUTER_RADIUS * 2,
          height: OUTER_RADIUS * 2,
          touchAction: 'none',
        }}
        className="pointer-events-auto relative rounded-full bg-slate-950/80 border border-slate-700/90 shadow-xl flex items-center justify-center select-none"
      >
        {/* Directional cross hair marks */}
        <div className="absolute inset-2 rounded-full border border-slate-800/90 pointer-events-none" />
        <div
          className="w-9 h-9 rounded-full bg-amber-500 border-2 border-amber-200 shadow-md pointer-events-none"
          style={{
            transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
          }}
        />
      </div>
    );
  }
);
