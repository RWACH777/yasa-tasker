"use client";

import { useEffect, useRef } from "react";

/**
 * Gentle 3D tilt that follows the finger / mouse, and the phone's tilt on
 * Android. Light-weight (CSS transforms only) and switched off for people who
 * prefer reduced motion.
 */
export default function Tilt3D({
  children,
  max = 8,
  className = "",
}: {
  children: React.ReactNode;
  max?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

    let frame = 0;
    const set = (rx: number, ry: number) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        el.style.setProperty("--rx", `${rx.toFixed(2)}deg`);
        el.style.setProperty("--ry", `${ry.toFixed(2)}deg`);
        el.style.setProperty("--gx", `${50 + ry * 4}%`);
        el.style.setProperty("--gy", `${50 - rx * 4}%`);
      });
    };

    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      set(-y * max * 2, x * max * 2);
    };
    const reset = () => set(0, 0);

    const onOrient = (e: DeviceOrientationEvent) => {
      if (e.beta == null || e.gamma == null) return;
      const rx = Math.max(-max, Math.min(max, (e.beta - 45) / 4));
      const ry = Math.max(-max, Math.min(max, e.gamma / 4));
      set(-rx, ry);
    };

    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", reset);
    window.addEventListener("deviceorientation", onOrient);
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", reset);
      window.removeEventListener("deviceorientation", onOrient);
    };
  }, [max]);

  return (
    <div className={`tilt-3d-scene ${className}`}>
      <div ref={ref} className="tilt-3d">
        {children}
        <span className="tilt-3d-glare" aria-hidden />
      </div>
    </div>
  );
}
