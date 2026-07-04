import ExcelJS from "exceljs";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { formatCurrency } from "./constants";

const NAVY = "FF0F1F4D";
const GOLD = "FFC9A227";
const LIGHT = "FFF6F2E8";
const WHITE = "FFFFFFFF";

interface Business { name: string; phone?: string | null; address?: string | null; email?: string | null; logo_url?: string | null; currency?: string; }
export interface ReportPayload {
  business: Business;
  period: { from: string; to: string };
  summary: { revenue: number; cogs: number; grossProfit: number; expenses: number; netProfit: number; stockValue: number; salesCount: number };
  sales: any[];        // raw
  saleItems: any[];    // raw
  topProducts: { name: string; qty: number; revenue: number }[];
  products: any[];
  expenses: any[];
}

const fmtDate = (s?: string) => s ? new Date(s).toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "";
const fmtMoney = (n: number, cur = "TZS") => formatCurrency(n, cur);

async function fetchImageDataUrl(url?: string | null): Promise<string | null> {
  if (!url) return null;
  try {
    const res = await fetch(url, { mode: "cors" });
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const r = new FileReader(); r.onloadend = () => resolve(r.result as string); r.readAsDataURL(blob);
    });
  } catch { return null; }
}

/* =================== EXCEL =================== */
export async function exportReportExcel(data: ReportPayload) {
  const cur = data.business.currency || "TZS";
  const wb = new ExcelJS.Workbook();
  wb.creator = "BizTrack TZ";
  wb.created = new Date();

  const styleHeader = (row: ExcelJS.Row) => {
    row.eachCell((c) => {
      c.font = { bold: true, color: { argb: WHITE }, size: 12 };
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: NAVY } };
      c.alignment = { vertical: "middle", horizontal: "center" };
      c.border = { top: { style: "thin", color: { argb: GOLD } }, bottom: { style: "thin", color: { argb: GOLD } } };
    });
    row.height = 22;
  };
  const zebra = (sh: ExcelJS.Worksheet, startRow: number) => {
    for (let r = startRow; r <= sh.rowCount; r++) {
      const row = sh.getRow(r);
      if ((r - startRow) % 2 === 1) {
        row.eachCell((c) => { c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: LIGHT } }; });
      }
      row.eachCell((c) => {
        c.alignment = { ...c.alignment, vertical: "middle" };
        c.border = { bottom: { style: "hair", color: { argb: "FFCCCCCC" } } };
      });
    }
  };

  const titleBlock = (sh: ExcelJS.Worksheet, title: string, span: number) => {
    sh.mergeCells(1, 1, 1, span);
    const c = sh.getCell(1, 1);
    c.value = `${data.business.name} — ${title}`;
    c.font = { bold: true, size: 16, color: { argb: WHITE } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: NAVY } };
    c.alignment = { vertical: "middle", horizontal: "center" };
    sh.getRow(1).height = 30;
    sh.mergeCells(2, 1, 2, span);
    const c2 = sh.getCell(2, 1);
    c2.value = `Period: ${data.period.from}  →  ${data.period.to}`;
    c2.font = { italic: true, color: { argb: NAVY } };
    c2.alignment = { horizontal: "center" };
    c2.fill = { type: "pattern", pattern: "solid", fgColor: { argb: LIGHT } };
    sh.getRow(2).height = 18;
  };

  /* Summary */
  const s1 = wb.addWorksheet("Summary", { properties: { tabColor: { argb: NAVY } } });
  s1.columns = [{ width: 32 }, { width: 24 }];
  titleBlock(s1, "Ripoti Kuu", 2);
  const sh1 = s1.addRow(["Kipimo", "Thamani"]); styleHeader(sh1);
  const rows = [
    ["Mauzo Yote (Revenue)", fmtMoney(data.summary.revenue, cur)],
    ["Gharama ya Bidhaa (COGS)", fmtMoney(data.summary.cogs, cur)],
    ["Faida Ghafi (Gross Profit)", fmtMoney(data.summary.grossProfit, cur)],
    ["Matumizi (Expenses)", fmtMoney(data.summary.expenses, cur)],
    ["Faida Halisi (Net Profit)", fmtMoney(data.summary.netProfit, cur)],
    ["Thamani ya Stock", fmtMoney(data.summary.stockValue, cur)],
    ["Idadi ya Mauzo", data.summary.salesCount],
  ];
  rows.forEach((r) => s1.addRow(r));
  zebra(s1, 4);
  // Bold the net profit row
  const netRow = s1.getRow(8);
  netRow.eachCell((c) => { c.font = { bold: true, color: { argb: NAVY }, size: 12 }; });

  /* Sales — sanitized */
  const s2 = wb.addWorksheet("Mauzo", { properties: { tabColor: { argb: GOLD } } });
  s2.columns = [{ width: 8 }, { width: 22 }, { width: 28 }, { width: 22 }, { width: 14 }, { width: 18 }, { width: 18 }];
  titleBlock(s2, "Mauzo (Sales)", 7);
  const sh2 = s2.addRow(["Batch", "Tarehe", "Cashier", "Customer", "Method", "Subtotal", "Total"]); styleHeader(sh2);
  data.sales.forEach((sale: any, i: number) => {
    s2.addRow([
      `B${String(i + 1).padStart(4, "0")}-${(sale.created_at || "").slice(0, 10).replace(/-/g, "")}`,
      fmtDate(sale.created_at),
      sale.cashier_name || "—",
      sale.customer_name || "Walk-in",
      sale.payment_method || "—",
      fmtMoney(Number(sale.subtotal || 0), cur),
      fmtMoney(Number(sale.total || 0), cur),
    ]);
  });
  zebra(s2, 4);

  /* Top Products */
  const s3 = wb.addWorksheet("Top Products", { properties: { tabColor: { argb: NAVY } } });
  s3.columns = [{ width: 8 }, { width: 36 }, { width: 14 }, { width: 22 }];
  titleBlock(s3, "Bidhaa Zinazoongoza", 4);
  const sh3 = s3.addRow(["#", "Jina la Bidhaa", "Idadi", "Mapato"]); styleHeader(sh3);
  data.topProducts.forEach((p, i) => s3.addRow([i + 1, p.name, p.qty, fmtMoney(p.revenue, cur)]));
  zebra(s3, 4);

  /* Inventory */
  const s4 = wb.addWorksheet("Inventory", { properties: { tabColor: { argb: GOLD } } });
  s4.columns = [{ width: 8 }, { width: 32 }, { width: 14 }, { width: 18 }, { width: 18 }, { width: 18 }];
  titleBlock(s4, "Inventory", 6);
  const sh4 = s4.addRow(["Batch", "Jina la Bidhaa", "Stock", "Bei ya Manunuzi", "Bei ya Mauzo", "Thamani"]); styleHeader(sh4);
  data.products.forEach((p: any, i: number) => {
    s4.addRow([
      `INV${String(i + 1).padStart(4, "0")}`,
      p.name,
      Number(p.stock_quantity || 0),
      fmtMoney(Number(p.cost_price || 0), cur),
      fmtMoney(Number(p.selling_price || 0), cur),
      fmtMoney(Number(p.stock_quantity || 0) * Number(p.cost_price || 0), cur),
    ]);
  });
  zebra(s4, 4);

  /* Expenses */
  const s5 = wb.addWorksheet("Matumizi", { properties: { tabColor: { argb: NAVY } } });
  s5.columns = [{ width: 8 }, { width: 14 }, { width: 22 }, { width: 32 }, { width: 18 }];
  titleBlock(s5, "Matumizi (Expenses)", 5);
  const sh5 = s5.addRow(["Batch", "Tarehe", "Aina", "Maelezo", "Kiasi"]); styleHeader(sh5);
  data.expenses.forEach((e: any, i: number) => {
    s5.addRow([
      `EXP${String(i + 1).padStart(4, "0")}-${(e.expense_date || "").replace(/-/g, "")}`,
      e.expense_date,
      e.category || "—",
      e.description || "—",
      fmtMoney(Number(e.amount || 0), cur),
    ]);
  });
  zebra(s5, 4);

  const buf = await wb.xlsx.writeBuffer();
  const blob = new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${data.business.name.replace(/[^\w]+/g, "_")}_Ripoti_${data.period.from}_${data.period.to}.xlsx`;
  a.click();
}

/* =================== PDF =================== */
export async function exportReportPDF(data: ReportPayload) {
  const cur = data.business.currency || "TZS";
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const PAGE_W = doc.internal.pageSize.getWidth();
  const PAGE_H = doc.internal.pageSize.getHeight();

  const logo = await fetchImageDataUrl(data.business.logo_url || null);
  const bizLogo = await fetchImageDataUrl("/biztrack-logo.png");

  const header = () => {
    doc.setFillColor(15, 31, 77); doc.rect(0, 0, PAGE_W, 28, "F");
    if (logo) { try { doc.addImage(logo, "PNG", 8, 4, 20, 20); } catch {} }
    doc.setTextColor(255, 255, 255).setFont("helvetica", "bold").setFontSize(16);
    doc.text(data.business.name, 32, 12);
    doc.setFont("helvetica", "normal").setFontSize(9);
    const subline = [data.business.phone, data.business.email, data.business.address].filter(Boolean).join(" • ");
    if (subline) doc.text(subline, 32, 18);
    doc.setFillColor(201, 162, 39); doc.rect(0, 28, PAGE_W, 1.5, "F");
    doc.setTextColor(0, 0, 0);
  };
  const footer = () => {
    const pageCount = (doc as any).internal.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setFillColor(15, 31, 77); doc.rect(0, PAGE_H - 14, PAGE_W, 14, "F");
      if (bizLogo) { try { doc.addImage(bizLogo, "PNG", 6, PAGE_H - 12, 10, 10); } catch {} }
      doc.setTextColor(255, 255, 255).setFontSize(8);
      doc.text(`${data.business.name} — Ripoti rasmi`, 18, PAGE_H - 6);
      doc.text(`Ukurasa ${i} ya ${pageCount}`, PAGE_W - 38, PAGE_H - 6);
      doc.setTextColor(201, 162, 39).setFont("helvetica", "bold");
      doc.text("Powered by BizTrack TZ", PAGE_W / 2, PAGE_H - 6, { align: "center" });
      doc.setFont("helvetica", "normal").setTextColor(0, 0, 0);
    }
  };

  header();
  doc.setFont("helvetica", "bold").setFontSize(13);
  doc.text("Ripoti ya Biashara", 14, 38);
  doc.setFont("helvetica", "normal").setFontSize(10);
  doc.text(`Kipindi: ${data.period.from}  →  ${data.period.to}`, 14, 44);

  // Summary
  autoTable(doc, {
    startY: 50,
    head: [["Kipimo", "Thamani"]],
    body: [
      ["Mauzo Yote (Revenue)", fmtMoney(data.summary.revenue, cur)],
      ["Gharama ya Bidhaa (COGS)", fmtMoney(data.summary.cogs, cur)],
      ["Faida Ghafi", fmtMoney(data.summary.grossProfit, cur)],
      ["Matumizi", fmtMoney(data.summary.expenses, cur)],
      [{ content: "FAIDA HALISI", styles: { fontStyle: "bold" } }, { content: fmtMoney(data.summary.netProfit, cur), styles: { fontStyle: "bold", textColor: [15, 31, 77] } }],
      ["Thamani ya Stock", fmtMoney(data.summary.stockValue, cur)],
      ["Idadi ya Mauzo", String(data.summary.salesCount)],
    ],
    headStyles: { fillColor: [15, 31, 77], textColor: 255, fontStyle: "bold" },
    alternateRowStyles: { fillColor: [246, 242, 232] },
    styles: { font: "helvetica", fontSize: 10, cellPadding: 3 },
    margin: { left: 14, right: 14 },
  });

  // Top products
  if (data.topProducts.length) {
    autoTable(doc, {
      startY: (doc as any).lastAutoTable.finalY + 8,
      head: [["#", "Bidhaa", "Idadi", "Mapato"]],
      body: data.topProducts.map((p, i) => [i + 1, p.name, p.qty, fmtMoney(p.revenue, cur)]),
      headStyles: { fillColor: [201, 162, 39], textColor: [15, 31, 77], fontStyle: "bold" },
      alternateRowStyles: { fillColor: [246, 242, 232] },
      styles: { font: "helvetica", fontSize: 9, cellPadding: 2.5 },
      margin: { left: 14, right: 14 },
      didDrawPage: () => header(),
    });
  }

  // Sales table (sanitized)
  if (data.sales.length) {
    autoTable(doc, {
      startY: (doc as any).lastAutoTable.finalY + 8,
      head: [["Batch", "Tarehe", "Cashier", "Customer", "Total"]],
      body: data.sales.map((s: any, i: number) => [
        `B${String(i + 1).padStart(4, "0")}`,
        fmtDate(s.created_at),
        s.cashier_name || "—",
        s.customer_name || "Walk-in",
        fmtMoney(Number(s.total || 0), cur),
      ]),
      headStyles: { fillColor: [15, 31, 77], textColor: 255, fontStyle: "bold" },
      alternateRowStyles: { fillColor: [246, 242, 232] },
      styles: { font: "helvetica", fontSize: 9, cellPadding: 2.5 },
      margin: { left: 14, right: 14 },
      didDrawPage: () => header(),
    });
  }

  footer();
  doc.save(`${data.business.name.replace(/[^\w]+/g, "_")}_Ripoti_${data.period.from}_${data.period.to}.pdf`);
}

/* =================== INVOICE PDF =================== */
export async function exportInvoicePDF(opts: {
  business: Business;
  invoice: { invoice_number: string; issue_date: string; due_date?: string | null; status: string; subtotal: number; discount: number; tax: number; total: number; notes?: string | null; customer_name: string; customer_phone?: string | null; customer_address?: string | null; };
  items: { product_name: string; quantity: number; unit_price: number; line_total: number }[];
}) {
  const cur = opts.business.currency || "TZS";
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const PAGE_W = doc.internal.pageSize.getWidth();
  const PAGE_H = doc.internal.pageSize.getHeight();
  const logo = await fetchImageDataUrl(opts.business.logo_url || null);
  const bizLogo = await fetchImageDataUrl("/biztrack-logo.png");

  doc.setFillColor(15, 31, 77); doc.rect(0, 0, PAGE_W, 32, "F");
  if (logo) { try { doc.addImage(logo, "PNG", 10, 6, 20, 20); } catch {} }
  doc.setTextColor(255, 255, 255).setFont("helvetica", "bold").setFontSize(18);
  doc.text(opts.business.name, 34, 14);
  doc.setFont("helvetica", "normal").setFontSize(9);
  doc.text([opts.business.phone, opts.business.email, opts.business.address].filter(Boolean).join(" • "), 34, 21);
  doc.setFillColor(201, 162, 39); doc.rect(0, 32, PAGE_W, 2, "F");

  doc.setTextColor(15, 31, 77).setFont("helvetica", "bold").setFontSize(22);
  doc.text("INVOICE", PAGE_W - 14, 14, { align: "right" });
  doc.setFontSize(10).setFont("helvetica", "normal").setTextColor(80);
  doc.text(`#${opts.invoice.invoice_number}`, PAGE_W - 14, 21, { align: "right" });
  doc.text(`Status: ${opts.invoice.status.toUpperCase()}`, PAGE_W - 14, 26, { align: "right" });

  doc.setTextColor(0).setFontSize(10);
  doc.setFont("helvetica", "bold"); doc.text("Bill To:", 14, 46);
  doc.setFont("helvetica", "normal");
  doc.text(opts.invoice.customer_name, 14, 52);
  if (opts.invoice.customer_phone) doc.text(opts.invoice.customer_phone, 14, 57);
  if (opts.invoice.customer_address) doc.text(opts.invoice.customer_address, 14, 62);

  doc.setFont("helvetica", "bold");
  doc.text("Issue Date:", PAGE_W - 60, 46); doc.setFont("helvetica", "normal"); doc.text(opts.invoice.issue_date, PAGE_W - 14, 46, { align: "right" });
  if (opts.invoice.due_date) {
    doc.setFont("helvetica", "bold"); doc.text("Due Date:", PAGE_W - 60, 52);
    doc.setFont("helvetica", "normal"); doc.text(opts.invoice.due_date, PAGE_W - 14, 52, { align: "right" });
  }

  autoTable(doc, {
    startY: 72,
    head: [["#", "Bidhaa", "Qty", "Bei", "Jumla"]],
    body: opts.items.map((it, i) => [i + 1, it.product_name, it.quantity, formatCurrency(it.unit_price, cur), formatCurrency(it.line_total, cur)]),
    headStyles: { fillColor: [15, 31, 77], textColor: 255 },
    alternateRowStyles: { fillColor: [246, 242, 232] },
    styles: { fontSize: 10, cellPadding: 3 },
    margin: { left: 14, right: 14 },
  });

  const finalY = (doc as any).lastAutoTable.finalY + 6;
  const rightX = PAGE_W - 14;
  doc.setFontSize(10).setFont("helvetica", "normal");
  doc.text(`Subtotal: ${formatCurrency(opts.invoice.subtotal, cur)}`, rightX, finalY, { align: "right" });
  doc.text(`Discount: -${formatCurrency(opts.invoice.discount, cur)}`, rightX, finalY + 5, { align: "right" });
  doc.text(`Tax: ${formatCurrency(opts.invoice.tax, cur)}`, rightX, finalY + 10, { align: "right" });
  doc.setFillColor(15, 31, 77); doc.rect(PAGE_W - 80, finalY + 13, 66, 10, "F");
  doc.setTextColor(255).setFont("helvetica", "bold").setFontSize(12);
  doc.text(`TOTAL: ${formatCurrency(opts.invoice.total, cur)}`, rightX - 3, finalY + 20, { align: "right" });
  doc.setTextColor(0).setFont("helvetica", "normal");

  if (opts.invoice.notes) {
    doc.setFontSize(9).setTextColor(80);
    doc.text(`Notes: ${opts.invoice.notes}`, 14, finalY + 30);
  }

  // Footer
  doc.setFillColor(15, 31, 77); doc.rect(0, PAGE_H - 14, PAGE_W, 14, "F");
  if (bizLogo) { try { doc.addImage(bizLogo, "PNG", 6, PAGE_H - 12, 10, 10); } catch {} }
  doc.setTextColor(255).setFontSize(8);
  doc.text(opts.business.name, 18, PAGE_H - 6);
  doc.setTextColor(201, 162, 39).setFont("helvetica", "bold");
  doc.text("Powered by BizTrack TZ", PAGE_W / 2, PAGE_H - 6, { align: "center" });

  doc.save(`Invoice_${opts.invoice.invoice_number}.pdf`);
}
