import { useEffect, useRef } from 'react';
import QRCode from 'qrcode';

interface QrCodeCanvasProps {
  value: string;
  size?: number;
}

export function QrCodeCanvas({ value, size = 168 }: QrCodeCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !value) return;
    QRCode.toCanvas(
      canvas,
      value,
      {
        width: size,
        margin: 2,
        color: {
          dark: '#0f172a',
          light: '#ffffff',
        },
      },
      () => {}
    );
  }, [value, size]);

  return (
    <div className="inline-flex items-center justify-center rounded-xl bg-white p-2 border border-slate-200">
      <canvas ref={canvasRef} width={size} height={size} aria-label={`QR code for ${value}`} />
    </div>
  );
}
