import React, { useEffect, useRef, useState } from 'react';
import { Download, Printer, ArrowLeft } from 'lucide-react';
import { getSharedInvoice } from '../lib/firestoreService';
import { downloadElementAsA4Pdf } from '../lib/pdf';
import { Invoice } from '../types';
import { InvoicePreview } from './InvoicePreview';
import { useToast } from './Toast';

interface SharedInvoiceViewProps {
  shareId: string;
  onHome: () => void;
}

export function SharedInvoiceView({ shareId, onHome }: SharedInvoiceViewProps) {
  const { notify } = useToast();
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setLoading(true);
    getSharedInvoice(shareId)
      .then((res) => setInvoice(res))
      .catch(() => setInvoice(null))
      .finally(() => setLoading(false));
  }, [shareId]);

  const handleDownload = async () => {
    if (!ref.current || !invoice) return;
    setDownloading(true);
    try {
      await downloadElementAsA4Pdf(ref.current, `${invoice.invoiceNumber}.pdf`);
      notify('PDF downloaded.', 'success');
    } catch {
      notify('Could not export PDF. Use Print → Save as PDF instead.', 'error');
    } finally {
      setDownloading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-100 dark:bg-slate-950 flex items-center justify-center p-6 text-sm text-slate-600 dark:text-slate-400">
        Loading shared invoice...
      </div>
    );
  }

  if (!invoice) {
    return (
      <div className="min-h-screen bg-slate-100 dark:bg-slate-950 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center">
          <h1 className="text-xl font-bold text-slate-900 dark:text-white mb-2">
            Invoice link unavailable
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mb-6">
            This share link may have been removed or is invalid.
          </p>
          <button
            onClick={onHome}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
          >
            <ArrowLeft className="w-4 h-4" />
            Go to Invoicely Pro
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-200/70 dark:bg-slate-950 py-8 px-4">
      <div className="no-print max-w-[794px] mx-auto mb-5 flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-5 py-3 shadow-sm">
        <div>
          <div className="text-sm font-bold text-slate-900 dark:text-white font-mono">
            Invoice {invoice.invoiceNumber}
          </div>
          <div className="text-xs text-slate-500">
            Shared via Invoicely Pro · Read-only view
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
          >
            <Printer className="w-3.5 h-3.5" />
            Print
          </button>
          <button
            onClick={handleDownload}
            disabled={downloading}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
          >
            <Download className="w-3.5 h-3.5" />
            {downloading ? 'Generating...' : 'Download PDF'}
          </button>
        </div>
      </div>

      <div className="max-w-[794px] mx-auto overflow-x-auto">
        <div className="print-only-container shadow-xl rounded-lg overflow-hidden bg-white inline-block">
          <InvoicePreview invoice={invoice} innerRef={ref} />
        </div>
      </div>
    </div>
  );
}
