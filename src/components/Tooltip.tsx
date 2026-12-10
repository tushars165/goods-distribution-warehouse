'use client';

import { useEffect, useState } from 'react';

/** Follows the mouse over any element with a data-tip attribute. */
export default function Tooltip() {
  const [tip, setTip] = useState<{ text: string; x: number; y: number } | null>(null);
  useEffect(() => {
    const move = (e: MouseEvent) => {
      const el = (e.target as Element | null)?.closest?.('[data-tip]');
      const text = el?.getAttribute('data-tip');
      if (!text) return setTip(null);
      const x = Math.min(e.clientX + 14, window.innerWidth - 270);
      setTip({ text, x, y: e.clientY + 16 });
    };
    const hide = () => setTip(null);
    document.addEventListener('mousemove', move);
    document.addEventListener('scroll', hide, true);
    return () => {
      document.removeEventListener('mousemove', move);
      document.removeEventListener('scroll', hide, true);
    };
  }, []);
  if (!tip) return null;
  return (
    <div className="tooltip" style={{ left: tip.x, top: tip.y }}>
      {tip.text}
    </div>
  );
}
