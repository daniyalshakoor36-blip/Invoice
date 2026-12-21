import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar,
} from 'recharts';
import {
  Download,
  Edit3,
  FilePlus2,
  FileText,
  Search,
  Trash2,
} from 'lucide-react';
import { CurrencyCode, Invoice } from '../types';
import { formatCurrency, getEffectiveStatus } from '../lib/calculations';

interface DashboardViewProps {
  invoices: Invoice[];
  defaultCurrency: CurrencyCode;
  loading: boolean;
  onCreateInvoice: () => void;
  onEditInvoice: (inv: Invoice) => void;
  onChangeStatus: (inv: Invoice, status: Invoice['status']) => void;
  onDeleteInvoice: (inv: Invoice) => void;
  onViewAllInvoices: () => void;
  onDownloadPdf: (inv: Invoice) => void;
}

export function DashboardView({
  invoices,
  defaultCurrency,
  loading,
  onCreateInvoice,
  onEditInvoice,
  onChangeStatus,
  onDeleteInvoice,
  onViewAllInvoices,
  onDownloadPdf,
}: DashboardViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | Invoice['status']>('all');

  const stats = useMemo(() => {
    let paidCount = 0;
    let unpaidCount = 0;
    let overdueCount = 0;
    let totalRevenue = 0;
    let pendingPayments = 0;

    for (const inv of invoices) {
      const eff = getEffectiveStatus(inv);
      if (eff === 'paid') {
        paidCount += 1;
        totalRevenue += inv.grandTotal || 0;
      } else if (eff === 'overdue') {
        overdueCount += 1;
        pendingPayments += inv.grandTotal || 0;
      } else if (eff === 'unpaid') {
        unpaidCount += 1;
        pendingPayments += inv.grandTotal || 0;
      }
    }

    return {
      totalInvoices: invoices.length,
      paidCount,
      unpaidCount,
      overdueCount,
      totalRevenue,
      pendingPayments,
    };
  }, [invoices]);

  const monthlyData = useMemo(() => {
    const map = new Map<string, { month: string; revenue: number; count: number; pending: number }>();
    const now = new Date();
    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-US', { month: 'short' });
      map.set(key, { month: label, revenue: 0, count: 0, pending: 0 });
    }
    for (const inv of invoices) {
      const key = (inv.issueDate || '').slice(0, 7);
      const bucket = map.get(key);
      if (!bucket) continue;
      bucket.count += 1;
      const eff = getEffectiveStatus(inv);
      if (eff === 'paid') bucket.revenue += inv.grandTotal || 0;
      else if (eff === 'unpaid' || eff === 'overdue') bucket.pending += inv.grandTotal || 0;
    }
    return Array.from(map.values());
  }, [invoices]);

  const recentFiltered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invoices
      .filter((inv) => {
        const eff = getEffectiveStatus(inv);
        if (statusFilter !== 'all' && eff !== statusFilter) return false;
        if (!q) return true;
        return (
          inv.invoiceNumber.toLowerCase().includes(q) ||
          (inv.customerSnapshot?.name || '').toLowerCase().includes(q) ||
          (inv.customerSnapshot?.companyName || '').toLowerCase().includes(q)
        );
      })
      .slice(0, 8);
  }, [invoices, search, statusFilter]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-24 rounded-xl bg-slate-200/70 dark:bg-slate-800/70 animate-pulse" />
          ))}
        </div>
        <div className="h-72 rounded-xl bg-slate-200/70 dark:bg-slate-800/70 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Dashboard
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Overview of your invoices, revenue received, and pending balances.
          </p>
        </div>
        <button
          onClick={onCreateInvoice}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
        >
          <FilePlus2 className="w-4 h-4" />
          Quick Create Invoice
        </button>
      </div>

      {/* 6 KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        {[
          { label: 'Total Invoices', value: String(stats.totalInvoices), sub: 'Saved records' },
          { label: 'Paid Invoices', value: String(stats.paidCount), sub: 'Marked as received', accent: 'text-emerald-600 dark:text-emerald-400' },
          { label: 'Unpaid Invoices', value: String(stats.unpaidCount), sub: 'Awaiting payment', accent: 'text-blue-600 dark:text-blue-400' },
          { label: 'Overdue Invoices', value: String(stats.overdueCount), sub: 'Past due date', accent: 'text-rose-600 dark:text-rose-400' },
          { label: 'Total Revenue', value: formatCurrency(stats.totalRevenue, defaultCurrency), sub: 'Sum of paid invoices', accent: 'text-emerald-600 dark:text-emerald-400' },
          { label: 'Pending Payments', value: formatCurrency(stats.pendingPayments, defaultCurrency), sub: 'Unpaid & overdue total', accent: 'text-indigo-600 dark:text-indigo-400' },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
          >
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
              {kpi.label}
            </div>
            <div className={`text-2xl font-bold font-mono tabular-nums ${kpi.accent || 'text-slate-900 dark:text-white'}`}>
              {kpi.value}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">{kpi.sub}</div>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Revenue Overview
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Paid revenue vs pending balances over the last 6 months
              </p>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlyData}>
                <defs>
                  <linearGradient id="revFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563EB" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#2563EB" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: 10,
                    border: '1px solid #cbd5e1',
                    fontSize: 12,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  name="Paid Revenue"
                  stroke="#2563EB"
                  strokeWidth={2}
                  fill="url(#revFill)"
                />
                <Area
                  type="monotone"
                  dataKey="pending"
                  name="Pending"
                  stroke="#6366F1"
                  strokeWidth={2}
                  fillOpacity={0}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Monthly Invoice Volume
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Total invoices issued per month
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: 10,
                    border: '1px solid #cbd5e1',
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="count" name="Invoices" fill="#4F46E5" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Invoices Table */}
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Recent Invoices
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Search, filter, update payment status, or download PDFs.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search number or client..."
                className="pl-9 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 w-56"
              />
            </div>
            <div className="flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800">
              {(['all', 'paid', 'unpaid', 'overdue', 'draft'] as const).map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium capitalize transition-colors whitespace-nowrap shrink-0 ${
                    statusFilter === st
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>
        </div>

        {invoices.length === 0 ? (
          <div className="p-12 text-center">
            <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto mb-4">
              <FileText className="w-6 h-6" />
            </div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-1">
              No invoices yet
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-sm mx-auto mb-5">
              Create your first invoice to start tracking revenue, pending balances, and client history.
            </p>
            <button
              onClick={onCreateInvoice}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors"
            >
              <FilePlus2 className="w-4 h-4" />
              Create First Invoice
            </button>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 dark:bg-slate-950/60 text-xs font-medium text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="text-left px-5 py-3">Invoice</th>
                    <th className="text-left px-4 py-3">Client</th>
                    <th className="text-left px-4 py-3">Issue Date</th>
                    <th className="text-left px-4 py-3">Due Date</th>
                    <th className="text-right px-4 py-3">Total</th>
                    <th className="text-left px-4 py-3">Status</th>
                    <th className="text-right px-5 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {recentFiltered.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-5 py-10 text-center text-sm text-slate-500">
                        No invoices match your search filter.
                      </td>
                    </tr>
                  ) : (
                    recentFiltered.map((inv) => {
                      const eff = getEffectiveStatus(inv);
                      return (
                        <tr
                          key={inv.id}
                          className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                        >
                          <td className="px-5 py-3 font-mono font-medium text-slate-900 dark:text-white whitespace-nowrap">
                            {inv.invoiceNumber}
                          </td>
                          <td className="px-4 py-3 text-slate-700 dark:text-slate-300">
                            <div className="font-medium truncate max-w-[200px]">
                              {inv.customerSnapshot?.name || '—'}
                            </div>
                            {inv.customerSnapshot?.companyName && (
                              <div className="text-xs text-slate-500 truncate max-w-[200px]">
                                {inv.customerSnapshot.companyName}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                            {inv.issueDate}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                            {inv.dueDate}
                          </td>
                          <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-white whitespace-nowrap">
                            {formatCurrency(inv.grandTotal, inv.currency)}
                          </td>
                          <td className="px-4 py-3">
                            <select
                              value={eff}
                              onChange={(e) =>
                                onChangeStatus(inv, e.target.value as Invoice['status'])
                              }
                              aria-label={`Change status for ${inv.invoiceNumber}`}
                              className={`text-xs font-semibold rounded-md px-2 py-1 border bg-transparent cursor-pointer ${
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
                                title="Edit invoice"
                                className="p-1.5 rounded-md text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800"
                              >
                                <Edit3 className="w-4 h-4" />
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
                                title="Delete invoice"
                                className="p-1.5 rounded-md text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-slate-800"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
            {invoices.length > 8 && (
              <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 text-right">
                <button
                  onClick={onViewAllInvoices}
                  className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                >
                  View all {invoices.length} invoices →
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
