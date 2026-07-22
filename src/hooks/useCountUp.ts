import { useEffect, useRef, useState } from "react";

/**
 * Animates from 0 to `target` over `durationMs`.
 * Re-triggers whenever `target` or `key` changes.
 */
export function useCountUp(
  target: number,
  durationMs = 900,
  decimals = 0,
  key?: string | number
): string {
  const [display, setDisplay] = useState("0");
  const rafRef = useRef<number>(0);

  useEffect(() => {
    cancelAnimationFrame(rafRef.current);
    const start = performance.now();

    const tick = (now: number) => {
      const t = Math.min((now - start) / durationMs, 1);
      // ease-out cubic
      const eased = 1 - Math.pow(1 - t, 3);
      const value = eased * target;
      setDisplay(value.toFixed(decimals));
      if (t < 1) rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, durationMs, decimals, key]);

  return display;
}
