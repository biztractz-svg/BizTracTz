import JsBarcode from "jsbarcode";

export type BarcodeFormat = "CODE128" | "CODE39" | "EAN13";

export function renderBarcodeSVG(
  value: string,
  opts: { format?: BarcodeFormat; height?: number; width?: number; displayValue?: boolean } = {}
): string {
  if (!value) return "";
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  try {
    JsBarcode(svg, value, {
      format: opts.format || "CODE128",
      height: opts.height ?? 60,
      width: opts.width ?? 2,
      displayValue: opts.displayValue ?? true,
      fontSize: 14,
      margin: 4,
    });
    return svg.outerHTML;
  } catch {
    return `<div style="color:#c00;font-size:11px">Invalid barcode</div>`;
  }
}

export function renderBarcodeToCanvas(
  canvas: HTMLCanvasElement,
  value: string,
  opts: { format?: BarcodeFormat; height?: number; width?: number; displayValue?: boolean } = {}
) {
  if (!value) return;
  try {
    JsBarcode(canvas, value, {
      format: opts.format || "CODE128",
      height: opts.height ?? 60,
      width: opts.width ?? 2,
      displayValue: opts.displayValue ?? true,
      fontSize: 14,
      margin: 4,
    });
  } catch {
    /* ignore */
  }
}

export function printLabels(
  labels: { name: string; barcode: string; price?: string; code?: string }[],
  opts: { showPrice?: boolean; showName?: boolean; showCode?: boolean; businessName?: string; labelsPerRow?: number } = {}
) {
  const { showPrice = true, showName = true, showCode = true, businessName, labelsPerRow = 3 } = opts;
  const win = window.open("", "_blank", "width=800,height=600");
  if (!win) return;

  const items = labels
    .map((l) => {
      const bc = renderBarcodeSVG(l.barcode, { height: 50, width: 1.6, displayValue: true });
      return `<div class="lbl">
        ${businessName ? `<div class="biz">${businessName}</div>` : ""}
        ${showName ? `<div class="nm">${l.name}</div>` : ""}
        <div class="bc">${bc}</div>
        ${showCode && l.code ? `<div class="code">${l.code}</div>` : ""}
        ${showPrice && l.price ? `<div class="price">${l.price}</div>` : ""}
      </div>`;
    })
    .join("");

  win.document.write(`<!doctype html><html><head><title>Barcode Labels</title>
    <style>
      @page { margin: 8mm; }
      body { font-family: system-ui, -apple-system, sans-serif; margin: 0; }
      .grid { display: grid; grid-template-columns: repeat(${labelsPerRow}, 1fr); gap: 6px; }
      .lbl { border: 1px dashed #ccc; padding: 6px; text-align: center; page-break-inside: avoid; }
      .biz { font-size: 9px; color: #555; text-transform: uppercase; letter-spacing: 0.5px; }
      .nm { font-size: 11px; font-weight: 600; margin: 2px 0; line-height: 1.2; }
      .bc svg { width: 100%; height: auto; }
      .code { font-size: 10px; color: #666; margin-top: 2px; }
      .price { font-size: 13px; font-weight: 700; margin-top: 2px; }
      @media print { .lbl { border: none; } }
    </style></head>
    <body><div class="grid">${items}</div>
    <script>window.onload=()=>{window.print();setTimeout(()=>window.close(),400)}<\/script>
    </body></html>`);
  win.document.close();
}
