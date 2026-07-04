import { useEffect, useRef } from "react";
import { renderBarcodeToCanvas, type BarcodeFormat } from "@/lib/barcode";

interface Props {
  value: string;
  format?: BarcodeFormat;
  height?: number;
  className?: string;
}

export const BarcodePreview = ({ value, format = "CODE128", height = 50, className }: Props) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (ref.current && value) renderBarcodeToCanvas(ref.current, value, { format, height, width: 1.6 });
  }, [value, format, height]);
  if (!value) return null;
  return <canvas ref={ref} className={className} />;
};
