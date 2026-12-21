import React, { useMemo, useState } from 'react';
import {
  Copy,
  Download,
  Edit3,
  FilePlus2,
  FileSpreadsheet,
  Repeat,
  Search,
  Share2,
  Trash2,
} from 'lucide-react';
import { Invoice } from '../types';
import { exportInvoicesCsv, formatCurrency, getEffectiveStatus } from '../lib/calculations';

interface InvoicesListViewProps {
  invoices: Invoice[];
  onCreateInvoice: () => void;
  onEditInvoice: (inv: Invoice) => void;
  onDuplicateInvoice: (inv: Invoice) => void;
  onDeleteInvoice: (inv: Invoice) => void;
  onChangeStatus: (inv: Invoice, status: Invoice['status']) => void;
  onDownloadPdf: (inv: Invoice) => void;
  onShareInvoice: (inv: Invoice) => void;
}

export function InvoicesListView({
  invoices,
  onCreateInvoice,
  onEditInvoice,
  onDuplicateInvoice,
  onDeleteInvoice,
  onChangeStatus,
  onDownloadPdf,
  onShareInvoice,
}: InvoicesListViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | Invoice['status']>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invoices.filter((inv) => {
      const eff = getEffectiveStatus(inv);
      if (statusFilter !== 'all' && eff !== statusFilter) return false;
      if (dateFrom && inv.issueDate < dateFrom) return false;
      if (dateTo && inv.issueDate > dateTo) return false;
      if (!q) return true;
      return (
        inv.invoiceNumber.toLowerCase().includes(q) ||
        (inv.customerSnapshot?.name || '').toLowerCase().includes(q) ||
        (inv.customerSnapshot?.companyName || '').toLowerCase().includes(q)
      );
    });
  }, [invoices, search, statusFilter, dateFrom, dateTo]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Invoices
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Manage, duplicate, filter, export, and track every issued invoice.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => exportInvoicesCsv(filtered)}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Export CSV
          </button>
          <button
            onClick={onCreateInvoice}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            <FilePlus2 className="w-4 h-4" />
            New Invoice
          </button>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search invoice #, client, or company..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | Invoice['status'])}
          className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-800 dark:text-slate-200"
        >
          <option value="all">All statuses</option>
          <option value="paid">Paid</option>
          <option value="unpaid">Unpaid</option>
          <option value="overdue">Overdue</option>
          <option value="draft">Draft</option>
        </select>
        <input
          type="date"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
          aria-label="From date"
          className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-800 dark:text-slate-200"
        />
        <input
          type="date"
          value={dateTo}
          onChange={(e) => setDateTo(e.target.value)}
          aria-label="To date"
          className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-800 dark:text-slate-200"
        />
        {(search || statusFilter !== 'all' || dateFrom || dateTo) && (
          <button
            onClick={() => {
              setSearch('');
              setStatusFilter('all');
              setDateFrom('');
              setDateTo('');
            }}
            className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline px-2"
          >
            Clear
          </button>
        )}
      </div>

      {/* Table */}
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500 dark:text-slate-400">
            {invoices.length === 0
              ? 'No saved invoices yet. Click "New Invoice" to create one.'
              : 'No invoices match the current filters.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-950/60 text-xs font-medium text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="text-left px-5 py-3">Invoice</th>
                  <th className="text-left px-4 py-3">Customer</th>
                  <th className="text-left px-4 py-3">Dates</th>
                  <th className="text-right px-4 py-3">Total</th>
                  <th className="text-left px-4 py-3">Status</th>
                  <th className="text-right px-5 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filtered.map((inv) => {
                  const eff = getEffectiveStatus(inv);
                  return (
                    <tr
                      key={inv.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="px-5 py-3 font-mono font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          {inv.invoiceNumber}
                          {inv.recurringEnabled && (
                            <span title={`Recurring ${inv.recurringFrequency}`}>
                              <Repeat className="w-3.5 h-3.5 text-indigo-500" />
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900 dark:text-white">
                          {inv.customerSnapshot?.name || '—'}
                        </div>
                        <div className="text-xs text-slate-500">
                          {inv.customerSnapshot?.companyName || inv.customerSnapshot?.email || ''}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        <div>{inv.issueDate}</div>
                        <div className="text-slate-400">Due {inv.dueDate}</div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-white whitespace-nowrap">
                        {formatCurrency(inv.grandTotal, inv.currency)}
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={eff}
                          onChange={(e) => onChangeStatus(inv, e.target.value as Invoice['status'])}
                          className={`text-xs font-semibold rounded-md px-2 py-1 border bg-transparent ${
                            eff === 'paid'
                              ? 'text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800'
                              : eff === 'overdue'
                                ? 'text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-800'
                                : eff === 'draft'
                                  ? 'text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                                  : 'text-blue-700 dark:text-blue-400 border-blue-200 dark:border-blue-800'
                          }`}
                        >
                          <option value="draft">Draft</option>
                          <option value="unpaid">Unpaid</option>
                          <option value="paid">Paid</option>
                          <option value="overdue">Overdue</option>
                        </select>
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => onEditInvoice(inv)}
                            title="Edit"
                            className="p-1.5 rounded-md text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => onDuplicateInvoice(inv)}
                            title="Duplicate"
                            className="p-1.5 rounded-md text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-slate-800"
                          >
                            <Copy className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => onShareInvoice(inv)}
                            title="Share"
                            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <Share2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => onDownloadPdf(inv)}
                            title="Download PDF"
                            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => onDeleteInvoice(inv)}
                            title="Delete"
                            className="p-1.5 rounded-md text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-slate-800"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
