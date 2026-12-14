import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { bitsToBarRects, encodeBarcodePattern } from '../utils/barcodeGenerator';

export const BarcodeSvg: React.FC<{
  code: string;
  height?: number;
  showText?: boolean;
  className?: string;
}> = ({ code, height = 48, showText = true, className = '' }) => {
  const encoded = useMemo(() => encodeBarcodePattern(code), [code]);
  const rects = useMemo(() => bitsToBarRects(encoded.bits), [encoded.bits]);
  const quietZone = 8;
  const totalWidth = encoded.bits.length + quietZone * 2;

  return (
    <div className={`inline-flex flex-col items-center ${className}`}>
      <svg
        viewBox={`0 0 ${totalWidth} ${height}`}
        className="w-full max-w-[230px]"
        style={{ height }}
        role="img"
        aria-label={`باركود ${encoded.text}`}
      >
        <rect x="0" y="0" width={totalWidth} height={height} fill="#FFFFFF" />
        {rects.map((r) => (
          <rect
            key={`${r.x}-${r.width}`}
            x={quietZone + r.x}
            y={0}
            width={r.width}
            height={height}
            fill="#111222"
          />
        ))}
      </svg>
      {showText && (
        <div className="mt-1 flex items-center gap-1.5 text-[11px] font-bold tracking-widest text-[#17182D] tabular-nums">
          <span>{encoded.text}</span>
          <span className="rounded bg-[#F1F2FF] px-1 py-0.5 text-[8.5px] tracking-normal text-[#633BFA]">
            {encoded.format}
          </span>
        </div>
      )}
    </div>
  );
};

export const InvoiceQrImage: React.FC<{
  value: string;
  size?: number;
  className?: string;
}> = ({ value, size = 92, className = '' }) => {
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    let mounted = true;
    QRCode.toDataURL(value, {
      width: size * 2,
      margin: 1,
      color: { dark: '#17182D', light: '#FFFFFF' },
    })
      .then((url) => {
        if (mounted) setDataUrl(url);
      })
      .catch(() => {
        // ignore QR error
      });
    return () => {
      mounted = false;
    };
  }, [value, size]);

  if (!dataUrl) {
    return (
      <div
        style={{ width: size, height: size }}
        className={`rounded-lg bg-[#F1F2FF] animate-pulse ${className}`}
      />
    );
  }

  return (
    <img
      src={dataUrl}
      alt="رمز الاستجابة السريع للفاتورة"
      width={size}
      height={size}
      referrerPolicy="no-referrer"
      className={`rounded-lg border border-[#E1E4FC] bg-white p-0.5 ${className}`}
    />
  );
};
