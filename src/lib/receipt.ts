import jsPDF from "jspdf";
import QRCode from "qrcode";
import { formatCurrency } from "./constants";

export type ReceiptStyle = "classic" | "modern" | "luxury";

export interface ReceiptData {
  business: { name: string; phone?: string | null; address?: string | null; currency?: string; logo_url?: string | null };
  receipt_number: string;
  created_at: string;
  cashier_name?: string | null;
  customer_name?: string | null;
  items: { product_name: string; quantity: number; unit_price: number; line_total: number }[];
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  amount_paid: number;
  change_due: number;
  payment_method: string;
}

async function makeQR(text: string): Promise<string> {
  try { return await QRCode.toDataURL(text, { margin: 0, width: 120 }); } catch { return ""; }
}
async function fetchImageDataUrl(url?: string | null): Promise<string | null> {
  if (!url) return null;
  try {
    const res = await fetch(url, { mode: "cors" });
    const blob = await res.blob();
    return await new Promise((r) => { const f = new FileReader(); f.onloadend = () => r(f.result as string); f.readAsDataURL(blob); });
  } catch { return null; }
}

export async function generateReceiptPDF(data: ReceiptData, _style: ReceiptStyle = "modern"): Promise<jsPDF> {
  const doc = new jsPDF({ unit: "mm", format: [80, 230 + data.items.length * 6] });
  const currency = data.business.currency || "TZS";
  const logo = await fetchImageDataUrl(data.business.logo_url || null);
  let y = 8;

  // HEADER — business name + logo
  doc.setFillColor(15, 31, 77); doc.rect(0, 0, 80, 18, "F");
  if (logo) { try { doc.addImage(logo, "PNG", 4, 3, 12, 12); } catch {} }
  doc.setTextColor(255, 255, 255).setFont("helvetica", "bold").setFontSize(12);
  doc.text(data.business.name, 40, 10, { align: "center" });
  doc.setFontSize(7).setFont("helvetica", "normal");
  if (data.business.phone) doc.text(data.business.phone, 40, 15, { align: "center" });
  doc.setFillColor(201, 162, 39); doc.rect(0, 18, 80, 0.8, "F");
  doc.setTextColor(0, 0, 0);
  y = 22;

  if (data.business.address) { doc.setFontSize(8); doc.text(data.business.address, 40, y, { align: "center" }); y += 4; }
  y += 1; doc.line(4, y, 76, y); y += 4;
  doc.setFontSize(8);
  doc.text(`Receipt: ${data.receipt_number}`, 4, y); y += 4;
  doc.text(`Date: ${new Date(data.created_at).toLocaleString()}`, 4, y); y += 4;
  if (data.cashier_name) { doc.text(`Cashier: ${data.cashier_name}`, 4, y); y += 4; }
  if (data.customer_name) { doc.text(`Customer: ${data.customer_name}`, 4, y); y += 4; }
  doc.line(4, y, 76, y); y += 4;

  doc.setFont("helvetica", "bold");
  doc.text("Item", 4, y); doc.text("Qty", 44, y); doc.text("Total", 76, y, { align: "right" }); y += 4;
  doc.setFont("helvetica", "normal");
  for (const it of data.items) {
    const name = it.product_name.length > 22 ? it.product_name.slice(0, 22) : it.product_name;
    doc.text(name, 4, y);
    doc.text(String(it.quantity), 44, y);
    doc.text(formatCurrency(it.line_total, currency), 76, y, { align: "right" }); y += 4;
  }
  doc.line(4, y, 76, y); y += 4;
  const row = (label: string, val: number) => {
    doc.setFont("helvetica", "normal");
    doc.text(label, 4, y);
    doc.text(formatCurrency(val, currency), 76, y, { align: "right" }); y += 4;
  };
  row("Subtotal", data.subtotal);
  if (data.discount) row("Discount", -data.discount);
  if (data.tax) row("Tax", data.tax);
  doc.setFillColor(15, 31, 77); doc.rect(2, y - 3, 76, 6, "F");
  doc.setTextColor(255, 255, 255).setFont("helvetica", "bold").setFontSize(10);
  doc.text("TOTAL", 4, y + 1);
  doc.text(formatCurrency(data.total, currency), 76, y + 1, { align: "right" });
  doc.setTextColor(0, 0, 0).setFontSize(8); y += 6;
  row("Paid", data.amount_paid);
  if (data.change_due) row("Change", data.change_due);
  doc.setFont("helvetica", "normal");
  doc.text(`Payment: ${data.payment_method}`, 4, y); y += 5;

  const qrText = `${data.business.name}|${data.receipt_number}|${formatCurrency(data.total, currency)}|${data.created_at}`;
  const qr = await makeQR(qrText);
  if (qr) { doc.addImage(qr, "PNG", 30, y, 20, 20); y += 22; }

  doc.setFontSize(8).setFont("helvetica", "bold").setTextColor(15, 31, 77);
  doc.text("Asante kwa kutuamini", 40, y, { align: "center" }); y += 4;
  doc.setTextColor(201, 162, 39);
  doc.text("Biztrack TZ", 40, y, { align: "center" }); y += 4;
  doc.setFont("helvetica", "normal").setFontSize(7).setTextColor(120, 120, 120);
  doc.text("Powered by BizTrack TZ", 40, y, { align: "center" });
  return doc;
}

export function receiptText(data: ReceiptData): string {
  const currency = data.business.currency || "TZS";
  const lines = [
    `*${data.business.name}*`,
    data.business.phone || "",
    `Receipt: ${data.receipt_number}`,
    `Date: ${new Date(data.created_at).toLocaleString()}`,
    "------------------------",
    ...data.items.map(i => `${i.product_name} x${i.quantity} = ${formatCurrency(i.line_total, currency)}`),
    "------------------------",
    `Subtotal: ${formatCurrency(data.subtotal, currency)}`,
    data.discount ? `Discount: -${formatCurrency(data.discount, currency)}` : "",
    data.tax ? `Tax: ${formatCurrency(data.tax, currency)}` : "",
    `*TOTAL: ${formatCurrency(data.total, currency)}*`,
    `Paid: ${formatCurrency(data.amount_paid, currency)} (${data.payment_method})`,
    data.change_due ? `Change: ${formatCurrency(data.change_due, currency)}` : "",
    "",
    "Asante kwa kutuamini",
    "Biztrack TZ",
  ].filter(Boolean);
  return lines.join("\n");
}

export function shareReceiptWhatsApp(data: ReceiptData, phone?: string) {
  const text = encodeURIComponent(receiptText(data));
  const url = phone ? `https://wa.me/${phone.replace(/[^0-9]/g, "")}?text=${text}` : `https://wa.me/?text=${text}`;
  window.open(url, "_blank");
}
