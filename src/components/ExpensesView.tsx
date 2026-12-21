import React, { useMemo, useState } from 'react';
import { Edit3, Plus, Trash2, Wallet, X } from 'lucide-react';
import { CurrencyCode, Expense } from '../types';
import { CURRENCIES, EXPENSE_CATEGORIES } from '../lib/constants';
import { formatCurrency, todayIso } from '../lib/calculations';

interface ExpensesViewProps {
  expenses: Expense[];
  defaultCurrency: CurrencyCode;
  onSaveExpense: (
    data: Omit<Expense, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => Promise<void>;
  onDeleteExpense: (id: string) => Promise<void>;
}

export function ExpensesView({
  expenses,
  defaultCurrency,
  onSaveExpense,
  onDeleteExpense,
}: ExpensesViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [saving, setSaving] = useState(false);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [vendor, setVendor] = useState('');
  const [amount, setAmount] = useState('0');
  const [currency, setCurrency] = useState<CurrencyCode>(defaultCurrency);
  const [expenseDate, setExpenseDate] = useState(todayIso());
  const [notes, setNotes] = useState('');

  const openAdd = () => {
    setEditing(null);
    setTitle('');
    setCategory(EXPENSE_CATEGORIES[0]);
    setVendor('');
    setAmount('');
    setCurrency(defaultCurrency);
    setExpenseDate(todayIso());
    setNotes('');
    setModalOpen(true);
  };

  const openEdit = (ex: Expense) => {
    setEditing(ex);
    setTitle(ex.title);
    setCategory(ex.category);
    setVendor(ex.vendor || '');
    setAmount(String(ex.amount));
    setCurrency(ex.currency);
    setExpenseDate(ex.expenseDate);
    setNotes(ex.notes || '');
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = parseFloat(amount);
    if (!title.trim() || !Number.isFinite(numericAmount) || numericAmount < 0) return;
    setSaving(true);
    try {
      await onSaveExpense(
        {
          title: title.trim(),
          category,
          vendor: vendor.trim(),
          amount: numericAmount,
          currency,
          expenseDate,
          notes: notes.trim(),
        },
        editing?.id
      );
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const filtered = useMemo(() => {
    if (categoryFilter === 'all') return expenses;
    return expenses.filter((e) => e.category === categoryFilter);
  }, [expenses, categoryFilter]);

  const totalAmount = useMemo(
    () => filtered.reduce((acc, e) => acc + (e.amount || 0), 0),
    [filtered]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Expenses
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Track business costs to monitor net profitability alongside your revenue.
          </p>
        </div>
        <button
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Log Expense
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-xs font-medium text-slate-500 mb-1">Total Filtered Expenses</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {formatCurrency(totalAmount, defaultCurrency)}
          </div>
          <div className="text-xs text-slate-500 mt-1">{filtered.length} entries</div>
        </div>
        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center">
          <div className="w-full">
            <label className="block text-xs font-medium text-slate-500 mb-1.5">
              Filter by Category
            </label>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className={inpCls}
            >
              <option value="all">All categories</option>
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center">
            <Wallet className="w-8 h-8 text-slate-400 mx-auto mb-3" />
            <div className="text-sm font-semibold text-slate-900 dark:text-white mb-1">
              No expenses recorded
            </div>
            <p className="text-xs text-slate-500 mb-4">
              Record software, contractor, or travel expenses to calculate net business income.
            </p>
            <button
              onClick={openAdd}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
            >
              Log First Expense
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-950/60 text-xs font-medium text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="text-left px-5 py-3">Description</th>
                  <th className="text-left px-4 py-3">Category</th>
                  <th className="text-left px-4 py-3">Vendor</th>
                  <th className="text-left px-4 py-3">Date</th>
                  <th className="text-right px-4 py-3">Amount</th>
                  <th className="text-right px-5 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filtered.map((ex) => (
                  <tr key={ex.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-5 py-3 font-medium text-slate-900 dark:text-white">
                      {ex.title}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                      {ex.category}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                      {ex.vendor || '—'}
                    </td>
                    <td className="px-4 py-3 text-xs font-mono text-slate-600 dark:text-slate-400">
                      {ex.expenseDate}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                      {formatCurrency(ex.amount, ex.currency)}
                    </td>
                    <td className="px-5 py-3 text-right whitespace-nowrap">
                      <button
                        onClick={() => openEdit(ex)}
                        className="p-1.5 rounded-md text-slate-500 hover:text-blue-600"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => onDeleteExpense(ex.id)}
                        className="p-1.5 rounded-md text-slate-500 hover:text-rose-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {editing ? 'Edit Expense' : 'Log Expense'}
              </h2>
              <button onClick={() => setModalOpen(false)} className="p-1 text-slate-500">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Title *</label>
                <input required value={title} onChange={(e) => setTitle(e.target.value)} className={inpCls} placeholder="Cloud hosting" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Category</label>
                  <select value={category} onChange={(e) => setCategory(e.target.value)} className={inpCls}>
                    {EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Date</label>
                  <input type="date" value={expenseDate} onChange={(e) => setExpenseDate(e.target.value)} className={inpCls} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Amount *</label>
                  <input required type="number" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} className={`${inpCls} font-mono`} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Currency</label>
                  <select value={currency} onChange={(e) => setCurrency(e.target.value as CurrencyCode)} className={inpCls}>
                    {CURRENCIES.map((c) => <option key={c.code} value={c.code}>{c.code}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Vendor</label>
                <input value={vendor} onChange={(e) => setVendor(e.target.value)} className={inpCls} placeholder="Optional vendor name" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Notes</label>
                <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className={inpCls} />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold">
                  {saving ? 'Saving...' : 'Save Expense'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

const inpCls =
  'w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500';
