import React, { useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import { FileSpreadsheet } from 'lucide-react';
import { CurrencyCode, Expense, Invoice } from '../types';
import { exportInvoicesCsv, formatCurrency, getEffectiveStatus } from '../lib/calculations';

interface ReportsViewProps {
  invoices: Invoice[];
  expenses: Expense[];
  defaultCurrency: CurrencyCode;
}

export function ReportsView({ invoices, expenses, defaultCurrency }: ReportsViewProps) {
  const summary = useMemo(() => {
    const paid = invoices
      .filter((i) => getEffectiveStatus(i) === 'paid')
      .reduce((acc, i) => acc + (i.grandTotal || 0), 0);
    const pending = invoices
      .filter((i) => {
        const s = getEffectiveStatus(i);
        return s === 'unpaid' || s === 'overdue';
      })
      .reduce((acc, i) => acc + (i.grandTotal || 0), 0);
    const totalExpenses = expenses.reduce((acc, e) => acc + (e.amount || 0), 0);
    const taxCollected = invoices
      .filter((i) => getEffectiveStatus(i) === 'paid')
      .reduce((acc, i) => acc + (i.taxTotal || 0), 0);

    return {
      paid,
      pending,
      totalExpenses,
      taxCollected,
      netProfit: paid - totalExpenses,
    };
  }, [invoices, expenses]);

  const cashflowData = useMemo(() => {
    const map = new Map<string, { month: string; revenue: number; expenses: number }>();
    const now = new Date();
    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      map.set(key, {
        month: d.toLocaleDateString('en-US', { month: 'short' }),
        revenue: 0,
        expenses: 0,
      });
    }
    for (const inv of invoices) {
      if (getEffectiveStatus(inv) !== 'paid') continue;
      const b = map.get((inv.issueDate || '').slice(0, 7));
      if (b) b.revenue += inv.grandTotal || 0;
    }
    for (const ex of expenses) {
      const b = map.get((ex.expenseDate || '').slice(0, 7));
      if (b) b.expenses += ex.amount || 0;
    }
    return Array.from(map.values());
  }, [invoices, expenses]);

  const statusBreakdown = useMemo(() => {
    const counts = { paid: 0, unpaid: 0, overdue: 0, draft: 0 };
    for (const inv of invoices) {
      counts[getEffectiveStatus(inv)] += 1;
    }
    return [
      { status: 'Paid', count: counts.paid },
      { status: 'Unpaid', count: counts.unpaid },
      { status: 'Overdue', count: counts.overdue },
      { status: 'Draft', count: counts.draft },
    ];
  }, [invoices]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Business Reports
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Real-time cash flow, tax summary, and profitability calculated from your saved records.
          </p>
        </div>
        <button
          onClick={() => exportInvoicesCsv(invoices)}
          disabled={invoices.length === 0}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <FileSpreadsheet className="w-4 h-4" />
          Export Invoices CSV
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Collected Revenue', value: formatCurrency(summary.paid, defaultCurrency), color: 'text-emerald-600 dark:text-emerald-400' },
          { label: 'Operating Expenses', value: formatCurrency(summary.totalExpenses, defaultCurrency), color: 'text-rose-600 dark:text-rose-400' },
          { label: 'Net Income', value: formatCurrency(summary.netProfit, defaultCurrency), color: 'text-slate-900 dark:text-white' },
          { label: 'Tax Collected', value: formatCurrency(summary.taxCollected, defaultCurrency), color: 'text-indigo-600 dark:text-indigo-400' },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
          >
            <div className="text-xs font-medium text-slate-500 mb-1.5">{kpi.label}</div>
            <div className={`text-xl font-bold font-mono tabular-nums ${kpi.color}`}>
              {kpi.value}
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-1">
            Revenue vs Expenses
          </h2>
          <p className="text-xs text-slate-500 mb-4">6-month cash flow overview</p>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={cashflowData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid #cbd5e1', fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="revenue" name="Paid Revenue" fill="#2563EB" radius={[6, 6, 0, 0]} />
                <Bar dataKey="expenses" name="Expenses" fill="#94A3B8" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-1">
            Invoice Status Breakdown
          </h2>
          <p className="text-xs text-slate-500 mb-6">Distribution across all saved invoices</p>
          <div className="space-y-4">
            {statusBreakdown.map((item) => {
              const pct = invoices.length ? Math.round((item.count / invoices.length) * 100) : 0;
              return (
                <div key={item.status}>
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="font-medium text-slate-700 dark:text-slate-300">{item.status}</span>
                    <span className="font-mono text-slate-500">
                      {item.count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-blue-600 transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
