import React, { useMemo, useState } from 'react';
import { Edit3, Plus, Search, Trash2, Users, X } from 'lucide-react';
import { CurrencyCode, Customer, Invoice } from '../types';
import { formatCurrency, getEffectiveStatus } from '../lib/calculations';

interface CustomersViewProps {
  customers: Customer[];
  invoices: Invoice[];
  defaultCurrency: CurrencyCode;
  onSaveCustomer: (
    data: Omit<Customer, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => Promise<void>;
  onDeleteCustomer: (id: string) => Promise<void>;
  onEditInvoice: (inv: Invoice) => void;
}

export function CustomersView({
  customers,
  invoices,
  defaultCurrency,
  onSaveCustomer,
  onDeleteCustomer,
  onEditInvoice,
}: CustomersViewProps) {
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [selectedHistory, setSelectedHistory] = useState<Customer | null>(null);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [billingAddress, setBillingAddress] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [notes, setNotes] = useState('');

  const openAdd = () => {
    setEditing(null);
    setName('');
    setCompanyName('');
    setEmail('');
    setPhone('');
    setBillingAddress('');
    setShippingAddress('');
    setNotes('');
    setModalOpen(true);
  };

  const openEdit = (c: Customer) => {
    setEditing(c);
    setName(c.name || '');
    setCompanyName(c.companyName || '');
    setEmail(c.email || '');
    setPhone(c.phone || '');
    setBillingAddress(c.billingAddress || '');
    setShippingAddress(c.shippingAddress || '');
    setNotes(c.notes || '');
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onSaveCustomer(
        {
          name: name.trim(),
          companyName: companyName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          billingAddress: billingAddress.trim(),
          shippingAddress: shippingAddress.trim(),
          notes: notes.trim(),
        },
        editing?.id
      );
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const statsMap = useMemo(() => {
    const map = new Map<
      string,
      { count: number; paid: number; pending: number; list: Invoice[] }
    >();
    for (const c of customers) {
      map.set(c.id, { count: 0, paid: 0, pending: 0, list: [] });
    }
    for (const inv of invoices) {
      const target = inv.customerId
        ? map.get(inv.customerId)
        : customers.find(
            (c) =>
              c.email &&
              inv.customerSnapshot?.email &&
              c.email.toLowerCase() === inv.customerSnapshot.email.toLowerCase()
          )
          ? map.get(
              customers.find(
                (c) =>
                  c.email &&
                  inv.customerSnapshot?.email &&
                  c.email.toLowerCase() === inv.customerSnapshot.email.toLowerCase()
              )!.id
            )
          : undefined;
      if (!target) continue;
      target.count += 1;
      target.list.push(inv);
      const eff = getEffectiveStatus(inv);
      if (eff === 'paid') target.paid += inv.grandTotal || 0;
      else if (eff === 'unpaid' || eff === 'overdue') target.pending += inv.grandTotal || 0;
    }
    return map;
  }, [customers, invoices]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.companyName || '').toLowerCase().includes(q) ||
        (c.email || '').toLowerCase().includes(q)
    );
  }, [customers, search]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Customers
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Track client contact records, billing history, received payments, and balances.
          </p>
        </div>
        <button
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add Customer
        </button>
      </div>

      <div className="relative max-w-sm">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search customers..."
          className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
        />
      </div>

      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center">
            <Users className="w-8 h-8 text-slate-400 mx-auto mb-3" />
            <div className="text-sm font-semibold text-slate-900 dark:text-white mb-1">
              {customers.length === 0 ? 'No customers yet' : 'No matching customers'}
            </div>
            <p className="text-xs text-slate-500 mb-4">
              Save client details once to reuse them on future invoices.
            </p>
            {customers.length === 0 && (
              <button
                onClick={openAdd}
                className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
              >
                Add First Customer
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-950/60 text-xs font-medium text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="text-left px-5 py-3">Customer</th>
                  <th className="text-left px-4 py-3">Contact</th>
                  <th className="text-right px-4 py-3">Invoices</th>
                  <th className="text-right px-4 py-3">Paid</th>
                  <th className="text-right px-4 py-3">Pending</th>
                  <th className="text-right px-5 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filtered.map((c) => {
                  const st = statsMap.get(c.id) || { count: 0, paid: 0, pending: 0, list: [] };
                  return (
                    <tr
                      key={c.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="px-5 py-3">
                        <button
                          onClick={() => setSelectedHistory(c)}
                          className="text-left group"
                        >
                          <div className="font-semibold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400">
                            {c.name}
                          </div>
                          {c.companyName && (
                            <div className="text-xs text-slate-500">{c.companyName}</div>
                          )}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                        <div>{c.email || '—'}</div>
                        <div>{c.phone || ''}</div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {st.count}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums font-medium text-emerald-600 dark:text-emerald-400">
                        {formatCurrency(st.paid, defaultCurrency)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums font-medium text-indigo-600 dark:text-indigo-400">
                        {formatCurrency(st.pending, defaultCurrency)}
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => openEdit(c)}
                            className="p-1.5 rounded-md text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800"
                            title="Edit customer"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => onDeleteCustomer(c.id)}
                            className="p-1.5 rounded-md text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-slate-800"
                            title="Delete customer"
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

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {editing ? 'Edit Customer' : 'Add Customer'}
              </h2>
              <button onClick={() => setModalOpen(false)} className="p-1 text-slate-500">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-3.5 max-h-[80vh] overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Name *</label>
                  <input required value={name} onChange={(e) => setName(e.target.value)} className={inpCls} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Company</label>
                  <input value={companyName} onChange={(e) => setCompanyName(e.target.value)} className={inpCls} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Email</label>
                  <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inpCls} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Phone</label>
                  <input value={phone} onChange={(e) => setPhone(e.target.value)} className={inpCls} />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Billing Address</label>
                <textarea rows={2} value={billingAddress} onChange={(e) => setBillingAddress(e.target.value)} className={inpCls} />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Shipping Address</label>
                <textarea rows={2} value={shippingAddress} onChange={(e) => setShippingAddress(e.target.value)} className={inpCls} />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Notes</label>
                <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className={inpCls} />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                >
                  {saving ? 'Saving...' : 'Save Customer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Customer History Modal */}
      {selectedHistory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  {selectedHistory.name}
                </h2>
                <p className="text-xs text-slate-500">
                  {selectedHistory.companyName || selectedHistory.email || 'Customer history'}
                </p>
              </div>
              <button onClick={() => setSelectedHistory(null)} className="p-1 text-slate-500">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 max-h-[70vh] overflow-y-auto space-y-3">
              {(statsMap.get(selectedHistory.id)?.list || []).length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-6">
                  No invoices linked to this customer yet.
                </p>
              ) : (
                (statsMap.get(selectedHistory.id)?.list || []).map((inv) => (
                  <div
                    key={inv.id}
                    className="flex items-center justify-between gap-4 p-3.5 rounded-lg border border-slate-200 dark:border-slate-800"
                  >
                    <div>
                      <div className="font-mono text-sm font-semibold text-slate-900 dark:text-white">
                        {inv.invoiceNumber}
                      </div>
                      <div className="text-xs text-slate-500">
                        {inv.issueDate} · Due {inv.dueDate} · {getEffectiveStatus(inv)}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-sm font-semibold text-slate-900 dark:text-white">
                        {formatCurrency(inv.grandTotal, inv.currency)}
                      </span>
                      <button
                        onClick={() => {
                          setSelectedHistory(null);
                          onEditInvoice(inv);
                        }}
                        className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                      >
                        Open
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const inpCls =
  'w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500';
