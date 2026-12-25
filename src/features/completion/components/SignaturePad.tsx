'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

/** Finger, pen or mouse signature. Returns a PNG file when the customer confirms. */
export function SignaturePad({ onSigned, disabled }: { onSigned: (file: File) => void; disabled?: boolean }) {
  const { t } = useTranslation();
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [empty, setEmpty] = useState(true);

  useEffect(() => {
    const c = canvas.current!;
    const ratio = window.devicePixelRatio || 1;
    c.width = c.clientWidth * ratio;
    c.height = c.clientHeight * ratio;
    const ctx = c.getContext('2d')!;
    ctx.scale(ratio, ratio);
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#0f172a';
  }, []);

  const point = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top] as const;
  };

  const clear = () => {
    const c = canvas.current!;
    c.getContext('2d')!.clearRect(0, 0, c.width, c.height);
    setEmpty(true);
  };

  const confirm = () =>
    canvas.current!.toBlob((b) => {
      if (b) onSigned(new File([b], `signature-${Date.now()}.png`, { type: 'image/png' }));
    }, 'image/png');

  return (
    <div className="stack" style={{ gap: 8 }}>
      <canvas
        ref={canvas}
        className="sign"
        role="img"
        aria-label={t('tw.wizard.signHere')}
        onPointerDown={(e) => {
          if (disabled) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          drawing.current = true;
          const ctx = e.currentTarget.getContext('2d')!;
          const [x, y] = point(e);
          ctx.beginPath();
          ctx.moveTo(x, y);
        }}
        onPointerMove={(e) => {
          if (!drawing.current) return;
          const ctx = e.currentTarget.getContext('2d')!;
          const [x, y] = point(e);
          ctx.lineTo(x, y);
          ctx.stroke();
          setEmpty(false);
        }}
        onPointerUp={() => (drawing.current = false)}
      />
      <div className="row">
        <span className="sub">{t('tw.wizard.signHere')}</span>
        <span className="spacer" />
        <button type="button" className="btn btn-sm" onClick={clear} disabled={empty || disabled}>{t('tw.wizard.signClear')}</button>
        <button type="button" className="btn btn-sm btn-primary" onClick={confirm} disabled={empty || disabled}>{t('tw.wizard.signConfirm')}</button>
      </div>
    </div>
  );
}
