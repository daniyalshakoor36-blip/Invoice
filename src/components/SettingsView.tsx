import React, { useState } from 'react';
import { Building2, Check, Plus, Trash2, Upload, X } from 'lucide-react';
import { BusinessProfile, CurrencyCode, UserProfile } from '../types';
import { CURRENCIES, PAYMENT_TERMS_OPTIONS } from '../lib/constants';
import { compressLogoToDataUrl } from '../lib/calculations';
import { useToast } from './Toast';

interface SettingsViewProps {
  profile: UserProfile;
  businesses: BusinessProfile[];
  activeBusiness: BusinessProfile | null;
  onUpdateProfile: (updates: Partial<UserProfile>) => Promise<void>;
  onSaveBusiness: (
    data: Omit<BusinessProfile, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => Promise<void>;
  onDeleteBusiness: (id: string) => Promise<void>;
  onSelectActiveBusiness: (id: string) => Promise<void>;
}

export function SettingsView({
  profile,
  businesses,
  activeBusiness,
  onUpdateProfile,
  onSaveBusiness,
  onDeleteBusiness,
  onSelectActiveBusiness,
}: SettingsViewProps) {
  const { notify } = useToast();

  // User Profile Settings
  const [displayName, setDisplayName] = useState(profile.displayName || '');
  const [defaultCurrency, setDefaultCurrency] = useState<CurrencyCode>(
    profile.defaultCurrency || 'USD'
  );
  const [defaultTerms, setDefaultTerms] = useState(profile.defaultPaymentTerms || 'Net 15');
  const [invoiceFormat, setInvoiceFormat] = useState(profile.invoiceNumberFormat || 'INV');
  const [defaultNotes, setDefaultNotes] = useState(profile.defaultNotes || '');
  const [savingProfile, setSavingProfile] = useState(false);

  // Business Modal
  const [bizModalOpen, setBizModalOpen] = useState(false);
  const [editingBiz, setEditingBiz] = useState<BusinessProfile | null>(null);
  const [bizName, setBizName] = useState('');
  const [bizEmail, setBizEmail] = useState('');
  const [bizPhone, setBizPhone] = useState('');
  const [bizWebsite, setBizWebsite] = useState('');
  const [bizTax, setBizTax] = useState('');
  const [bizAddress, setBizAddress] = useState('');
  const [bizLogo, setBizLogo] = useState('');
  const [bizCurrency, setBizCurrency] = useState<CurrencyCode>('USD');
  const [bizPrefix, setBizPrefix] = useState('INV');
  const [bizSeq, setBizSeq] = useState('1');
  const [bizBank, setBizBank] = useState('');
  const [bizNotes, setBizNotes] = useState('');
  const [savingBiz, setSavingBiz] = useState(false);

  const openNewBiz = () => {
    setEditingBiz(null);
    setBizName('');
    setBizEmail(profile.email || '');
    setBizPhone('');
    setBizWebsite('');
    setBizTax('');
    setBizAddress('');
    setBizLogo('');
    setBizCurrency(defaultCurrency);
    setBizPrefix(invoiceFormat || 'INV');
    setBizSeq('1');
    setBizBank('');
    setBizNotes(defaultNotes);
    setBizModalOpen(true);
  };

  const openEditBiz = (b: BusinessProfile) => {
    setEditingBiz(b);
    setBizName(b.name);
    setBizEmail(b.email || '');
    setBizPhone(b.phone || '');
    setBizWebsite(b.website || '');
    setBizTax(b.taxNumber || '');
    setBizAddress(b.address || '');
    setBizLogo(b.logoDataUrl || '');
    setBizCurrency(b.defaultCurrency);
    setBizPrefix(b.invoicePrefix);
    setBizSeq(String(b.nextSequence || 1));
    setBizBank(b.bankDetails || '');
    setBizNotes(b.defaultNotes || '');
    setBizModalOpen(true);
  };

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await onUpdateProfile({
        displayName: displayName.trim() || profile.displayName,
        defaultCurrency,
        defaultPaymentTerms: defaultTerms,
        invoiceNumberFormat: invoiceFormat.trim() || 'INV',
        defaultNotes: defaultNotes.trim(),
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveBiz = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bizName.trim()) {
      notify('Business name is required.', 'error');
      return;
    }
    setSavingBiz(true);
    try {
      await onSaveBusiness(
        {
          name: bizName.trim(),
          email: bizEmail.trim(),
          phone: bizPhone.trim(),
          website: bizWebsite.trim(),
          taxNumber: bizTax.trim(),
          address: bizAddress.trim(),
          logoDataUrl: bizLogo,
          defaultCurrency: bizCurrency,
          invoicePrefix: bizPrefix.trim() || 'INV',
          nextSequence: Math.max(1, parseInt(bizSeq, 10) || 1),
          defaultPaymentTerms: defaultTerms,
          defaultNotes: bizNotes.trim(),
          bankDetails: bizBank.trim(),
        },
        editingBiz?.id
      );
      setBizModalOpen(false);
    } finally {
      setSavingBiz(false);
    }
  };

  const handleLogoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const url = await compressLogoToDataUrl(file);
      setBizLogo(url);
      notify('Logo ready.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to upload logo.', 'error');
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Business & Account Settings
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
          Manage your profile, invoice defaults, branding logos, and multiple business profiles.
        </p>
      </div>

      {/* Business Profiles */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Business Profiles
            </h2>
            <p className="text-xs text-slate-500">
              Switch between brands when issuing invoices. Active profile pre-fills new invoices.
            </p>
          </div>
          <button
            onClick={openNewBiz}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Business Profile
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {businesses.map((b) => {
            const isActive = activeBusiness?.id === b.id;
            return (
              <div
                key={b.id}
                className={`p-4 rounded-xl border flex flex-col justify-between gap-4 ${
                  isActive
                    ? 'border-blue-600 bg-blue-50/40 dark:bg-blue-950/20 dark:border-blue-500'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="flex items-start gap-3">
                  {b.logoDataUrl ? (
                    <img
                      src={b.logoDataUrl}
                      alt={b.name}
                      className="w-10 h-10 object-contain rounded-lg bg-white border border-slate-200 p-1 shrink-0"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 shrink-0">
                      <Building2 className="w-5 h-5" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                      {b.name}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {b.defaultCurrency} · Prefix {b.invoicePrefix} · Next #{b.nextSequence}
                    </div>
                    {b.taxNumber && (
                      <div className="text-xs text-slate-500 mt-0.5 truncate">Tax ID: {b.taxNumber}</div>
                    )}
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                  {isActive ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400">
                      <Check className="w-3.5 h-3.5" />
                      Default profile
                    </span>
                  ) : (
                    <button
                      onClick={() => onSelectActiveBusiness(b.id)}
                      className="text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-blue-600"
                    >
                      Set as default
                    </button>
                  )}
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => openEditBiz(b)}
                      className="text-xs font-semibold text-slate-700 dark:text-slate-300 hover:underline"
                    >
                      Edit
                    </button>
                    {businesses.length > 1 && (
                      <button
                        onClick={() => onDeleteBusiness(b.id)}
                        className="p-1 text-slate-400 hover:text-rose-600"
                        title="Delete business profile"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Account Defaults */}
      <form
        onSubmit={handleSaveAccount}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
      >
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Account & Default Invoice Preferences
          </h2>
          <p className="text-xs text-slate-500">
            Account email: {profile.email} · Current plan: <span className="capitalize font-medium">{profile.plan}</span>
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Display Name
            </label>
            <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} className={inpCls} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Default Currency
            </label>
            <select
              value={defaultCurrency}
              onChange={(e) => setDefaultCurrency(e.target.value as CurrencyCode)}
              className={inpCls}
            >
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} — {c.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Default Payment Terms
            </label>
            <select
              value={defaultTerms}
              onChange={(e) => setDefaultTerms(e.target.value)}
              className={inpCls}
            >
              {PAYMENT_TERMS_OPTIONS.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Invoice Number Prefix
            </label>
            <input value={invoiceFormat} onChange={(e) => setInvoiceFormat(e.target.value)} className={inpCls} />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Default Invoice Notes
            </label>
            <textarea rows={2} value={defaultNotes} onChange={(e) => setDefaultNotes(e.target.value)} className={inpCls} />
          </div>
        </div>

        <div className="pt-2">
          <button
            type="submit"
            disabled={savingProfile}
            className="px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold"
          >
            {savingProfile ? 'Saving...' : 'Save Preferences'}
          </button>
        </div>
      </form>

      {/* Business Profile Modal */}
      {bizModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {editingBiz ? 'Edit Business Profile' : 'New Business Profile'}
              </h2>
              <button onClick={() => setBizModalOpen(false)} className="p-1 text-slate-500">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveBiz} className="p-6 space-y-3.5 max-h-[80vh] overflow-y-auto">
              <div className="flex items-center gap-3">
                {bizLogo && (
                  <img src={bizLogo} alt="Logo preview" className="h-10 max-w-[120px] object-contain bg-white border rounded-md p-1" />
                )}
                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  Upload Logo
                  <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleLogoFile} className="hidden" />
                </label>
                {bizLogo && (
                  <button type="button" onClick={() => setBizLogo('')} className="text-xs text-rose-600 hover:underline">
                    Remove
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Business Name *</label>
                  <input required value={bizName} onChange={(e) => setBizName(e.target.value)} className={inpCls} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Tax / VAT Number</label>
                  <input value={bizTax} onChange={(e) => setBizTax(e.target.value)} className={inpCls} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Email</label>
                  <input type="email" value={bizEmail} onChange={(e) => setBizEmail(e.target.value)} className={inpCls} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Phone</label>
                  <input value={bizPhone} onChange={(e) => setBizPhone(e.target.value)} className={inpCls} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Website</label>
                  <input value={bizWebsite} onChange={(e) => setBizWebsite(e.target.value)} className={inpCls} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Default Currency</label>
                  <select value={bizCurrency} onChange={(e) => setBizCurrency(e.target.value as CurrencyCode)} className={inpCls}>
                    {CURRENCIES.map((c) => <option key={c.code} value={c.code}>{c.code}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Invoice Prefix</label>
                  <input value={bizPrefix} onChange={(e) => setBizPrefix(e.target.value)} className={inpCls} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Next Sequence #</label>
                  <input type="number" min="1" value={bizSeq} onChange={(e) => setBizSeq(e.target.value)} className={`${inpCls} font-mono`} />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Address</label>
                <textarea rows={2} value={bizAddress} onChange={(e) => setBizAddress(e.target.value)} className={inpCls} />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Bank Details</label>
                <textarea rows={2} value={bizBank} onChange={(e) => setBizBank(e.target.value)} className={inpCls} />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Default Notes</label>
                <textarea rows={2} value={bizNotes} onChange={(e) => setBizNotes(e.target.value)} className={inpCls} />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button type="button" onClick={() => setBizModalOpen(false)} className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold">
                  Cancel
                </button>
                <button type="submit" disabled={savingBiz} className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold">
                  {savingBiz ? 'Saving...' : 'Save Business'}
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
