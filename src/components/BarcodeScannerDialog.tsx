import { useEffect, useRef } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onDetected: (code: string) => void;
}

export const BarcodeScannerDialog = ({ open, onOpenChange, onDetected }: Props) => {
  const scannerRef = useRef<any>(null);
  const containerId = "barcode-scanner-region";

  useEffect(() => {
    if (!open) return;
    let stopped = false;
    (async () => {
      const { Html5Qrcode } = await import("html5-qrcode");
      if (stopped) return;
      const scanner = new Html5Qrcode(containerId);
      scannerRef.current = scanner;
      try {
        await scanner.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 250, height: 150 } },
          (decoded) => {
            onDetected(decoded);
            scanner.stop().catch(() => {});
            onOpenChange(false);
          },
          () => {}
        );
      } catch {
        /* camera error */
      }
    })();
    return () => {
      stopped = true;
      if (scannerRef.current) {
        scannerRef.current.stop().catch(() => {});
        scannerRef.current.clear?.();
      }
    };
  }, [open, onDetected, onOpenChange]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader><DialogTitle>Scan Barcode</DialogTitle></DialogHeader>
        <div id={containerId} className="rounded overflow-hidden bg-black" style={{ minHeight: 260 }} />
        <p className="text-xs text-muted-foreground">Elekeza camera kwenye barcode. Ruhusu access ya camera browserni.</p>
      </DialogContent>
    </Dialog>
  );
};
