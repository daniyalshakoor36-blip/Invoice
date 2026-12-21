import { CurrencyCode, Invoice, InvoiceLineItem } from '../types';
import { CURRENCY_SYMBOL_MAP } from './constants';

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export interface LineItemBreakdown {
  gross: number;
  discountAmount: number;
  netBeforeTax: number;
  taxAmount: number;
  total: number;
}

export function calculateLineItem(item: InvoiceLineItem): LineItemBreakdown {
  const qty = Number.isFinite(item.quantity) ? Math.max(0, item.quantity) : 0;
  const price = Number.isFinite(item.unitPrice) ? Math.max(0, item.unitPrice) : 0;
  const discPct = Number.isFinite(item.discountPercent)
    ? Math.min(100, Math.max(0, item.discountPercent))
    : 0;
  const taxPct = Number.isFinite(item.taxPercent)
    ? Math.min(100, Math.max(0, item.taxPercent))
    : 0;

  const gross = roundMoney(qty * price);
  const discountAmount = roundMoney(gross * (discPct / 100));
  const netBeforeTax = roundMoney(Math.max(0, gross - discountAmount));
  const taxAmount = roundMoney(netBeforeTax * (taxPct / 100));
  const total = roundMoney(netBeforeTax + taxAmount);

  return { gross, discountAmount, netBeforeTax, taxAmount, total };
}

export interface InvoiceTotals {
  subtotal: number;
  discountTotal: number;
  taxTotal: number;
  grandTotal: number;
}

export function calculateInvoiceTotals(items: InvoiceLineItem[]): InvoiceTotals {
  let subtotal = 0;
  let discountTotal = 0;
  let taxTotal = 0;
  let grandTotal = 0;

  for (const item of items) {
    const line = calculateLineItem(item);
    subtotal += line.gross;
    discountTotal += line.discountAmount;
    taxTotal += line.taxAmount;
    grandTotal += line.total;
  }

  return {
    subtotal: roundMoney(subtotal),
    discountTotal: roundMoney(discountTotal),
    taxTotal: roundMoney(taxTotal),
    grandTotal: roundMoney(grandTotal),
  };
}

export function formatCurrency(amount: number, currency: CurrencyCode): string {
  const symbol = CURRENCY_SYMBOL_MAP[currency] || `${currency} `;
  const safe = Number.isFinite(amount) ? amount : 0;
  const formatted = safe.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${symbol}${formatted}`;
}

export function makeInvoiceNumber(prefix: string, sequence: number): string {
  const cleanPrefix = (prefix || 'INV').trim().replace(/[^a-zA-Z0-9\-]/g, '');
  const seqStr = String(Math.max(1, Math.floor(sequence))).padStart(4, '0');
  return `${cleanPrefix}-${seqStr}`;
}

export function sanitizeInvoiceKey(businessId: string, invoiceNumber: string): string {
  const cleanNum = invoiceNumber.trim().toUpperCase().replace(/[^a-zA-Z0-9]/g, '_');
  const cleanBiz = businessId.trim().replace(/[^a-zA-Z0-9_\-]/g, '_');
  return `${cleanBiz}__${cleanNum}`.slice(0, 128);
}

export function generateId(prefix = ''): string {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return prefix ? `${prefix}_${hex}` : hex;
}

export function generateShareId(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return 'sh_' + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function addDaysIso(isoDate: string, days: number): string {
  const d = new Date(isoDate + 'T00:00:00Z');
  if (Number.isNaN(d.getTime())) return todayIso();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function getEffectiveStatus(invoice: Invoice): Invoice['status'] {
  if (invoice.status === 'paid') return 'paid';
  if (invoice.status === 'overdue') return 'overdue';
  if (invoice.status === 'unpaid' && invoice.dueDate && invoice.dueDate < todayIso()) {
    return 'overdue';
  }
  return invoice.status;
}

export function compressLogoToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const allowed = ['image/png', 'image/jpeg', 'image/webp'];
    if (!allowed.includes(file.type)) {
      reject(new Error('Please upload a PNG, JPG, or WebP logo image.'));
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      reject(new Error('Logo file must be smaller than 4 MB.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Unable to read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const maxW = 320;
        const maxH = 120;
        let width = img.width;
        let height = img.height;
        const ratio = Math.min(maxW / width, maxH / height, 1);
        width = Math.max(1, Math.round(width * ratio));
        height = Math.max(1, Math.round(height * ratio));

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        ctx.clearRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/png', 0.9);
        if (dataUrl.length > 110000) {
          resolve(canvas.toDataURL('image/jpeg', 0.8));
        } else {
          resolve(dataUrl);
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function exportInvoicesCsv(invoices: Invoice[]): void {
  const headers = [
    'Invoice Number',
    'Status',
    'Issue Date',
    'Due Date',
    'Customer',
    'Company',
    'Currency',
    'Subtotal',
    'Discount',
    'Tax',
    'Grand Total',
    'Payment Method',
  ];

  const escapeCsv = (val: unknown): string => {
    const str = String(val ?? '');
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = invoices.map((inv) => [
    inv.invoiceNumber,
    getEffectiveStatus(inv),
    inv.issueDate,
    inv.dueDate,
    inv.customerSnapshot?.name || '',
    inv.customerSnapshot?.companyName || '',
    inv.currency,
    inv.subtotal.toFixed(2),
    inv.discountTotal.toFixed(2),
    inv.taxTotal.toFixed(2),
    inv.grandTotal.toFixed(2),
    inv.paymentMethod || '',
  ]);

  const csv = [headers, ...rows].map((row) => row.map(escapeCsv).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `invoicely-pro-export-${todayIso()}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
