import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Download,
  Palette,
  Plus,
  Printer,
  Save,
  Share2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  BusinessProfile,
  CurrencyCode,
  Customer,
  Invoice,
  InvoiceFontFamily,
  InvoiceLineItem,
  InvoiceTemplateId,
  PaymentMethod,
  TemplateDefinition,
} from '../types';
import {
  ACCENT_COLORS,
  CURRENCIES,
  DEFAULT_VISIBILITY,
  PAYMENT_METHODS,
  PAYMENT_TERMS_OPTIONS,
} from '../lib/constants';
import {
  addDaysIso,
  calculateInvoiceTotals,
  calculateLineItem,
  compressLogoToDataUrl,
  formatCurrency,
  generateId,
  makeInvoiceNumber,
  todayIso,
} from '../lib/calculations';
import { downloadElementAsA4Pdf } from '../lib/pdf';
import { InvoicePreview } from './InvoicePreview';
import { useToast } from './Toast';

interface InvoiceEditorViewProps {
  initialInvoice?: Invoice | null;
  initialTemplateId?: InvoiceTemplateId;
  businesses: BusinessProfile[];
  activeBusiness: BusinessProfile | null;
  customers: Customer[];
  templates: TemplateDefinition[];
  isSignedIn: boolean;
  defaultCurrency: CurrencyCode;
  saving: boolean;
  onSave: (invoice: Omit<Invoice, 'id' | 'ownerId' | 'invoiceNumberKey' | 'createdAt' | 'updatedAt'>, existing?: Invoice | null) => Promise<Invoice | null>;
  onShare: (invoice: Invoice) => void;
  onBack: () => void;
  onRequireAuth: () => void;
}

function buildInitialDraft(
  initialInvoice: Invoice | null | undefined,
  initialTemplateId: InvoiceTemplateId | undefined,
  activeBusiness: BusinessProfile | null,
  defaultCurrency: CurrencyCode
): Invoice {
  if (initialInvoice) {
    return {
      ...initialInvoice,
      visibility: { ...DEFAULT_VISIBILITY, ...(initialInvoice.visibility || {}) },
      items: initialInvoice.items?.length
        ? initialInvoice.items
        : [
            {
              id: generateId('item'),
              name: '',
              description: '',
              quantity: 1,
              unitPrice: 0,
              discountPercent: 0,
              taxPercent: 0,
            },
          ],
    };
  }

  const issueDate = todayIso();
  const dueDate = addDaysIso(issueDate, 15);
  const seq = activeBusiness?.nextSequence || 1;
  const prefix = activeBusiness?.invoicePrefix || 'INV';

  return {
    id: `draft_${generateId()}`,
    ownerId: activeBusiness?.ownerId || 'guest',
    businessId: activeBusiness?.id || 'guest_biz',
    invoiceNumber: makeInvoiceNumber(prefix, seq),
    invoiceNumberKey: '',
    status: 'unpaid',
    currency: activeBusiness?.defaultCurrency || defaultCurrency || 'USD',
    issueDate,
    dueDate,
    paymentTerms: activeBusiness?.defaultPaymentTerms || 'Net 15',
    poNumber: '',
    customerId: '',
    businessSnapshot: {
      name: activeBusiness?.name || '',
      address: activeBusiness?.address || '',
      email: activeBusiness?.email || '',
      phone: activeBusiness?.phone || '',
      website: activeBusiness?.website || '',
      taxNumber: activeBusiness?.taxNumber || '',
      logoDataUrl: activeBusiness?.logoDataUrl || '',
    },
    customerSnapshot: {
      name: '',
      companyName: '',
      email: '',
      phone: '',
      billingAddress: '',
      shippingAddress: '',
    },
    items: [
      {
        id: generateId('item'),
        name: '',
        description: '',
        quantity: 1,
        unitPrice: 0,
        discountPercent: 0,
        taxPercent: 0,
      },
    ],
    templateId: initialTemplateId || 'modern-business',
    accentColor: '#2563EB',
    fontFamily: 'jakarta',
    visibility: { ...DEFAULT_VISIBILITY },
    subtotal: 0,
    discountTotal: 0,
    taxTotal: 0,
    grandTotal: 0,
    paymentMethod: 'bank_transfer',
    paymentInstructions: 'Please reference the invoice number with your payment.',
    bankDetails: activeBusiness?.bankDetails || '',
    notes: activeBusiness?.defaultNotes || 'Thank you for your business.',
    terms: 'Payment is due by the date listed above.',
    signatureName: activeBusiness?.name || '',
    recurringEnabled: false,
    recurringFrequency: 'none',
    reminderEnabled: false,
  };
}

export function InvoiceEditorView({
  initialInvoice,
  initialTemplateId,
  businesses,
  activeBusiness,
  customers,
  templates,
  isSignedIn,
  defaultCurrency,
  saving,
  onSave,
  onShare,
  onBack,
  onRequireAuth,
}: InvoiceEditorViewProps) {
  const { notify } = useToast();
  const [draft, setDraft] = useState<Invoice>(() =>
    buildInitialDraft(initialInvoice, initialTemplateId, activeBusiness, defaultCurrency)
  );
  const [savedInvoice, setSavedInvoice] = useState<Invoice | null>(
    initialInvoice && initialInvoice.id && !initialInvoice.id.startsWith('draft_')
      ? initialInvoice
      : null
  );
  const [activeTab, setActiveTab] = useState<'details' | 'design'>('details');
  const [mobilePane, setMobilePane] = useState<'edit' | 'preview'>('edit');
  const [exporting, setExporting] = useState(false);

  const previewRef = useRef<HTMLDivElement | null>(null);
  const previewContainerRef = useRef<HTMLDivElement | null>(null);
  const [previewScale, setPreviewScale] = useState(0.68);

  useEffect(() => {
    setDraft(buildInitialDraft(initialInvoice, initialTemplateId, activeBusiness, defaultCurrency));
    setSavedInvoice(
      initialInvoice && initialInvoice.id && !initialInvoice.id.startsWith('draft_')
        ? initialInvoice
        : null
    );
  }, [initialInvoice?.id, initialInvoice?.invoiceNumber, initialTemplateId]);

  useEffect(() => {
    const updateScale = () => {
      if (!previewContainerRef.current) return;
      const availW = previewContainerRef.current.clientWidth - 24;
      const next = Math.min(0.82, Math.max(0.32, availW / 794));
      setPreviewScale(next);
    };
    updateScale();
    window.addEventListener('resize', updateScale);
    return () => window.removeEventListener('resize', updateScale);
  }, [mobilePane]);

  const totals = useMemo(() => calculateInvoiceTotals(draft.items), [draft.items]);

  const liveInvoice: Invoice = useMemo(
    () => ({
      ...draft,
      ...totals,
    }),
    [draft, totals]
  );

  const updateBusiness = (patch: Partial<Invoice['businessSnapshot']>) => {
    setDraft((prev) => ({
      ...prev,
      businessSnapshot: { ...prev.businessSnapshot, ...patch },
    }));
  };

  const updateCustomer = (patch: Partial<Invoice['customerSnapshot']>) => {
    setDraft((prev) => ({
      ...prev,
      customerSnapshot: { ...prev.customerSnapshot, ...patch },
    }));
  };

  const handleSelectBusinessProfile = (bizId: string) => {
    const biz = businesses.find((b) => b.id === bizId);
    if (!biz) return;
    setDraft((prev) => ({
      ...prev,
      businessId: biz.id,
      currency: biz.defaultCurrency,
      businessSnapshot: {
        name: biz.name,
        address: biz.address || '',
        email: biz.email || '',
        phone: biz.phone || '',
        website: biz.website || '',
        taxNumber: biz.taxNumber || '',
        logoDataUrl: biz.logoDataUrl || '',
      },
      bankDetails: biz.bankDetails || prev.bankDetails,
      notes: biz.defaultNotes || prev.notes,
      invoiceNumber: savedInvoice ? prev.invoiceNumber : makeInvoiceNumber(biz.invoicePrefix, biz.nextSequence),
    }));
  };

  const handleSelectCustomer = (custId: string) => {
    if (!custId) {
      setDraft((prev) => ({ ...prev, customerId: '' }));
      return;
    }
    const cust = customers.find((c) => c.id === custId);
    if (!cust) return;
    setDraft((prev) => ({
      ...prev,
      customerId: cust.id,
      customerSnapshot: {
        name: cust.name,
        companyName: cust.companyName || '',
        email: cust.email || '',
        phone: cust.phone || '',
        billingAddress: cust.billingAddress || '',
        shippingAddress: cust.shippingAddress || '',
      },
    }));
  };

  const handleTermsChange = (terms: string) => {
    const daysMap: Record<string, number> = {
      'Due on Receipt': 0,
      'Net 7': 7,
      'Net 15': 15,
      'Net 30': 30,
      'Net 45': 45,
      'Net 60': 60,
    };
    setDraft((prev) => ({
      ...prev,
      paymentTerms: terms,
      dueDate: terms in daysMap ? addDaysIso(prev.issueDate, daysMap[terms]) : prev.dueDate,
    }));
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await compressLogoToDataUrl(file);
      updateBusiness({ logoDataUrl: dataUrl });
      notify('Business logo uploaded.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to upload logo.', 'error');
    }
  };

  const updateItem = (id: string, patch: Partial<InvoiceLineItem>) => {
    setDraft((prev) => ({
      ...prev,
      items: prev.items.map((it) => (it.id === id ? { ...it, ...patch } : it)),
    }));
  };

  const addItem = () => {
    if (draft.items.length >= 50) {
      notify('Maximum of 50 line items per invoice.', 'info');
      return;
    }
    setDraft((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          id: generateId('item'),
          name: '',
          description: '',
          quantity: 1,
          unitPrice: 0,
          discountPercent: 0,
          taxPercent: 0,
        },
      ],
    }));
  };

  const removeItem = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      items: prev.items.length > 1 ? prev.items.filter((it) => it.id !== id) : prev.items,
    }));
  };

  const validateBeforeSave = (): boolean => {
    if (!draft.invoiceNumber.trim()) {
      notify('Invoice number is required.', 'error');
      return false;
    }
    if (!draft.businessSnapshot.name.trim()) {
      notify('Business name is required.', 'error');
      return false;
    }
    if (!draft.customerSnapshot.name.trim()) {
      notify('Customer name is required.', 'error');
      return false;
    }
    if (!draft.issueDate || !draft.dueDate) {
      notify('Issue date and due date are required.', 'error');
      return false;
    }
    if (draft.items.every((it) => !it.name.trim())) {
      notify('Add at least one named line item.', 'error');
      return false;
    }
    return true;
  };

  const handleSave = async () => {
    if (!isSignedIn) {
      onRequireAuth();
      return;
    }
    if (!validateBeforeSave()) return;
    const result = await onSave(
      {
        businessId: draft.businessId,
        invoiceNumber: draft.invoiceNumber.trim(),
        status: draft.status,
        currency: draft.currency,
        issueDate: draft.issueDate,
        dueDate: draft.dueDate,
        paymentTerms: draft.paymentTerms,
        poNumber: draft.poNumber,
        customerId: draft.customerId,
        businessSnapshot: draft.businessSnapshot,
        customerSnapshot: draft.customerSnapshot,
        items: draft.items,
        templateId: draft.templateId,
        accentColor: draft.accentColor,
        fontFamily: draft.fontFamily,
        visibility: draft.visibility,
        subtotal: totals.subtotal,
        discountTotal: totals.discountTotal,
        taxTotal: totals.taxTotal,
        grandTotal: totals.grandTotal,
        paymentMethod: draft.paymentMethod,
        paymentInstructions: draft.paymentInstructions,
        bankDetails: draft.bankDetails,
        notes: draft.notes,
        terms: draft.terms,
        signatureName: draft.signatureName,
        recurringEnabled: draft.recurringEnabled,
        recurringFrequency: draft.recurringFrequency,
        reminderEnabled: draft.reminderEnabled,
        shareId: draft.shareId,
        paidAt: draft.paidAt,
      },
      savedInvoice
    );
    if (result) {
      setSavedInvoice(result);
      setDraft(result);
    }
  };

  const handleDownloadPdf = async () => {
    if (!previewRef.current) return;
    setExporting(true);
    try {
      await downloadElementAsA4Pdf(previewRef.current, `${draft.invoiceNumber || 'invoice'}.pdf`);
      notify('A4 PDF downloaded.', 'success');
    } catch (err) {
      console.error(err);
      notify('Unable to generate PDF. Try Print → Save as PDF as a fallback.', 'error');
    } finally {
      setExporting(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleShareClick = () => {
    onShare(savedInvoice ? { ...liveInvoice, id: savedInvoice.id, shareId: savedInvoice.shareId || draft.shareId } : liveInvoice);
  };

  const enabledTemplates = templates.filter((t) => t.enabled);

  return (
    <div className="space-y-4">
      {/* Top Action Bar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onBack}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Back"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <div className="text-sm font-bold text-slate-900 dark:text-white truncate font-mono">
              {draft.invoiceNumber || 'New Invoice'}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {savedInvoice ? 'Saved to cloud' : isSignedIn ? 'Unsaved draft' : 'Guest editor · Sign in to save'}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5" />
            Print
          </button>
          <button
            onClick={handleShareClick}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <Share2 className="w-3.5 h-3.5" />
            Share
          </button>
          <button
            onClick={handleDownloadPdf}
            disabled={exporting}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold hover:opacity-90 disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            {exporting ? 'Generating...' : 'Download PDF'}
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Saving...' : isSignedIn ? 'Save Invoice' : 'Sign in & Save'}
          </button>
        </div>
      </div>

      {/* Mobile Edit / Preview Switch */}
      <div className="no-print lg:hidden flex p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800">
        <button
          onClick={() => setMobilePane('edit')}
          className={`flex-1 py-2 rounded-md text-xs font-semibold transition-colors ${
            mobilePane === 'edit' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Edit Invoice
        </button>
        <button
          onClick={() => setMobilePane('preview')}
          className={`flex-1 py-2 rounded-md text-xs font-semibold transition-colors ${
            mobilePane === 'preview' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Live A4 Preview
        </button>
      </div>

      {/* Main Split Editor + Live Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Editor Panel */}
        <div
          className={`no-print lg:col-span-6 space-y-4 ${
            mobilePane === 'preview' ? 'hidden lg:block' : 'block'
          }`}
        >
          {/* Details / Design tabs */}
          <div className="flex p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800 w-fit">
            <button
              onClick={() => setActiveTab('details')}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'details'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Invoice Details
            </button>
            <button
              onClick={() => setActiveTab('design')}
              className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'design'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Palette className="w-3.5 h-3.5" />
              Templates & Design
            </button>
          </div>

          {activeTab === 'design' ? (
            <div className="space-y-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">
                  Choose Template ({enabledTemplates.length})
                </h3>
                <div className="grid grid-cols-2 gap-2.5">
                  {enabledTemplates.map((tpl) => {
                    const active = draft.templateId === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        onClick={() =>
                          setDraft((prev) => ({
                            ...prev,
                            templateId: tpl.id,
                            accentColor: tpl.defaultAccent,
                          }))
                        }
                        className={`text-left p-3 rounded-lg border transition-colors ${
                          active
                            ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40 dark:border-blue-500'
                            : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                            {tpl.name}
                          </span>
                          <span
                            className="w-3 h-3 rounded-full shrink-0"
                            style={{ backgroundColor: tpl.defaultAccent }}
                          />
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 capitalize">
                          {tpl.tier}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="border-t border-slate-200 dark:border-slate-800 pt-4">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">
                  Accent Color
                </h3>
                <div className="flex flex-wrap items-center gap-2.5">
                  {ACCENT_COLORS.map((c) => (
                    <button
                      key={c.value}
                      onClick={() => setDraft((prev) => ({ ...prev, accentColor: c.value }))}
                      title={c.name}
                      className={`w-7 h-7 rounded-full border-2 transition-transform ${
                        draft.accentColor === c.value
                          ? 'border-slate-900 dark:border-white scale-110'
                          : 'border-transparent'
                      }`}
                      style={{ backgroundColor: c.value }}
                    />
                  ))}
                  <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 ml-2">
                    <span>Custom</span>
                    <input
                      type="color"
                      value={draft.accentColor}
                      onChange={(e) => setDraft((prev) => ({ ...prev, accentColor: e.target.value }))}
                      className="w-7 h-7 rounded cursor-pointer border-0 bg-transparent"
                    />
                  </label>
                </div>
              </div>

              <div className="border-t border-slate-200 dark:border-slate-800 pt-4">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">
                  Typography
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(
                    [
                      { id: 'jakarta', label: 'Jakarta' },
                      { id: 'dm-sans', label: 'DM Sans' },
                      { id: 'serif', label: 'Classic Serif' },
                      { id: 'mono', label: 'Monospace' },
                    ] as { id: InvoiceFontFamily; label: string }[]
                  ).map((f) => (
                    <button
                      key={f.id}
                      onClick={() => setDraft((prev) => ({ ...prev, fontFamily: f.id }))}
                      className={`py-2 px-3 rounded-lg border text-xs font-medium transition-colors ${
                        draft.fontFamily === f.id
                          ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="border-t border-slate-200 dark:border-slate-800 pt-4">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">
                  Show / Hide Optional Fields
                </h3>
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  {(
                    [
                      ['showLogo', 'Business logo'],
                      ['showBusinessAddress', 'Business address'],
                      ['showTaxNumber', 'Tax / VAT number'],
                      ['showPoNumber', 'PO number'],
                      ['showShippingAddress', 'Shipping address'],
                      ['showItemDescription', 'Item descriptions'],
                      ['showDiscount', 'Discount column'],
                      ['showTax', 'Tax column'],
                      ['showPaymentInfo', 'Payment info'],
                      ['showBankDetails', 'Bank details'],
                      ['showNotes', 'Notes'],
                      ['showTerms', 'Terms & conditions'],
                      ['showSignature', 'Signature block'],
                    ] as const
                  ).map(([key, label]) => (
                    <label
                      key={key}
                      className="flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={draft.visibility[key]}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            visibility: { ...prev.visibility, [key]: e.target.checked },
                          }))
                        }
                        className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Invoice Meta */}
              <SectionCard title="Invoice Meta">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Field label="Invoice Number *">
                    <input
                      value={draft.invoiceNumber}
                      onChange={(e) => setDraft((p) => ({ ...p, invoiceNumber: e.target.value }))}
                      className={inputCls}
                      placeholder="INV-0001"
                    />
                  </Field>
                  <Field label="Currency">
                    <select
                      value={draft.currency}
                      onChange={(e) => setDraft((p) => ({ ...p, currency: e.target.value as CurrencyCode }))}
                      className={inputCls}
                    >
                      {CURRENCIES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.code} — {c.label} ({c.symbol})
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Invoice Date">
                    <input
                      type="date"
                      value={draft.issueDate}
                      onChange={(e) => setDraft((p) => ({ ...p, issueDate: e.target.value }))}
                      className={inputCls}
                    />
                  </Field>
                  <Field label="Due Date">
                    <input
                      type="date"
                      value={draft.dueDate}
                      onChange={(e) => setDraft((p) => ({ ...p, dueDate: e.target.value }))}
                      className={inputCls}
                    />
                  </Field>
                  <Field label="Payment Terms">
                    <select
                      value={draft.paymentTerms || 'Net 15'}
                      onChange={(e) => handleTermsChange(e.target.value)}
                      className={inputCls}
                    >
                      {PAYMENT_TERMS_OPTIONS.map((t) => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Purchase Order (PO)">
                    <input
                      value={draft.poNumber || ''}
                      onChange={(e) => setDraft((p) => ({ ...p, poNumber: e.target.value }))}
                      className={inputCls}
                      placeholder="Optional PO #"
                    />
                  </Field>
                  <Field label="Invoice Status">
                    <select
                      value={draft.status}
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, status: e.target.value as Invoice['status'] }))
                      }
                      className={inputCls}
                    >
                      <option value="draft">Draft</option>
                      <option value="unpaid">Unpaid</option>
                      <option value="paid">Paid</option>
                      <option value="overdue">Overdue</option>
                    </select>
                  </Field>
                  <Field label="Recurring Schedule">
                    <select
                      value={draft.recurringFrequency || 'none'}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          recurringFrequency: e.target.value as Invoice['recurringFrequency'],
                          recurringEnabled: e.target.value !== 'none',
                        }))
                      }
                      className={inputCls}
                    >
                      <option value="none">One-time</option>
                      <option value="weekly">Weekly</option>
                      <option value="monthly">Monthly</option>
                      <option value="quarterly">Quarterly</option>
                      <option value="yearly">Yearly</option>
                    </select>
                  </Field>
                </div>
                <label className="mt-3 inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(draft.reminderEnabled)}
                    onChange={(e) => setDraft((p) => ({ ...p, reminderEnabled: e.target.checked }))}
                    className="rounded border-slate-300 text-blue-600"
                  />
                  Flag for due-date payment reminder tracking
                </label>
              </SectionCard>

              {/* Business Information */}
              <SectionCard
                title="Business Information (From)"
                action={
                  businesses.length > 1 ? (
                    <select
                      value={draft.businessId}
                      onChange={(e) => handleSelectBusinessProfile(e.target.value)}
                      className="text-xs px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-200"
                    >
                      {businesses.map((b) => (
                        <option key={b.id} value={b.id}>{b.name}</option>
                      ))}
                    </select>
                  ) : null
                }
              >
                <div className="mb-3 flex items-center gap-3">
                  {draft.businessSnapshot.logoDataUrl ? (
                    <div className="relative inline-flex items-center gap-2 p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white">
                      <img
                        src={draft.businessSnapshot.logoDataUrl}
                        alt="Business logo"
                        className="h-9 max-w-[120px] object-contain"
                      />
                      <button
                        type="button"
                        onClick={() => updateBusiness({ logoDataUrl: '' })}
                        className="p-1 text-slate-400 hover:text-rose-600"
                        aria-label="Remove logo"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : null}
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    {draft.businessSnapshot.logoDataUrl ? 'Replace Logo' : 'Upload Business Logo'}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleLogoUpload}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Field label="Business Name *">
                    <input
                      value={draft.businessSnapshot.name}
                      onChange={(e) => updateBusiness({ name: e.target.value })}
                      className={inputCls}
                      placeholder="Northstar Studio LLC"
                    />
                  </Field>
                  <Field label="Tax / VAT Number">
                    <input
                      value={draft.businessSnapshot.taxNumber || ''}
                      onChange={(e) => updateBusiness({ taxNumber: e.target.value })}
                      className={inputCls}
                      placeholder="Optional Tax ID"
                    />
                  </Field>
                  <Field label="Email">
                    <input
                      type="email"
                      value={draft.businessSnapshot.email || ''}
                      onChange={(e) => updateBusiness({ email: e.target.value })}
                      className={inputCls}
                      placeholder="billing@business.com"
                    />
                  </Field>
                  <Field label="Phone">
                    <input
                      value={draft.businessSnapshot.phone || ''}
                      onChange={(e) => updateBusiness({ phone: e.target.value })}
                      className={inputCls}
                      placeholder="+1 (555) 000-0000"
                    />
                  </Field>
                  <Field label="Website" className="sm:col-span-2">
                    <input
                      value={draft.businessSnapshot.website || ''}
                      onChange={(e) => updateBusiness({ website: e.target.value })}
                      className={inputCls}
                      placeholder="https://yourcompany.com"
                    />
                  </Field>
                  <Field label="Business Address" className="sm:col-span-2">
                    <textarea
                      rows={2}
                      value={draft.businessSnapshot.address || ''}
                      onChange={(e) => updateBusiness({ address: e.target.value })}
                      className={inputCls}
                      placeholder="Street, City, Postal Code, Country"
                    />
                  </Field>
                </div>
              </SectionCard>

              {/* Customer Information */}
              <SectionCard
                title="Customer Information (Bill To)"
                action={
                  customers.length > 0 ? (
                    <select
                      value={draft.customerId || ''}
                      onChange={(e) => handleSelectCustomer(e.target.value)}
                      className="text-xs px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-200 max-w-[180px]"
                    >
                      <option value="">Select saved client...</option>
                      {customers.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}{c.companyName ? ` (${c.companyName})` : ''}
                        </option>
                      ))}
                    </select>
                  ) : null
                }
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Field label="Customer Name *">
                    <input
                      value={draft.customerSnapshot.name}
                      onChange={(e) => updateCustomer({ name: e.target.value })}
                      className={inputCls}
                      placeholder="Client full name"
                    />
                  </Field>
                  <Field label="Company Name">
                    <input
                      value={draft.customerSnapshot.companyName || ''}
                      onChange={(e) => updateCustomer({ companyName: e.target.value })}
                      className={inputCls}
                      placeholder="Acme Corp"
                    />
                  </Field>
                  <Field label="Customer Email">
                    <input
                      type="email"
                      value={draft.customerSnapshot.email || ''}
                      onChange={(e) => updateCustomer({ email: e.target.value })}
                      className={inputCls}
                      placeholder="accounts@client.com"
                    />
                  </Field>
                  <Field label="Phone">
                    <input
                      value={draft.customerSnapshot.phone || ''}
                      onChange={(e) => updateCustomer({ phone: e.target.value })}
                      className={inputCls}
                      placeholder="+1 (555) 123-4567"
                    />
                  </Field>
                  <Field label="Billing Address" className="sm:col-span-2">
                    <textarea
                      rows={2}
                      value={draft.customerSnapshot.billingAddress || ''}
                      onChange={(e) => updateCustomer({ billingAddress: e.target.value })}
                      className={inputCls}
                      placeholder="Street, City, State, Country"
                    />
                  </Field>
                  <Field label="Shipping Address (optional)" className="sm:col-span-2">
                    <textarea
                      rows={2}
                      value={draft.customerSnapshot.shippingAddress || ''}
                      onChange={(e) => updateCustomer({ shippingAddress: e.target.value })}
                      className={inputCls}
                      placeholder="Enable 'Shipping address' in Design tab to display"
                    />
                  </Field>
                </div>
              </SectionCard>

              {/* Line Items */}
              <SectionCard
                title="Invoice Items"
                action={
                  <button
                    type="button"
                    onClick={addItem}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add item
                  </button>
                }
              >
                <div className="space-y-3">
                  {draft.items.map((item, idx) => {
                    const line = calculateLineItem(item);
                    return (
                      <div
                        key={item.id}
                        className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold text-slate-500">
                            Item {idx + 1}
                          </span>
                          <div className="flex items-center gap-3">
                            <span className="text-xs font-mono font-semibold text-slate-900 dark:text-white">
                              {formatCurrency(line.total, draft.currency)}
                            </span>
                            {draft.items.length > 1 && (
                              <button
                                type="button"
                                onClick={() => removeItem(item.id)}
                                className="text-slate-400 hover:text-rose-600"
                                aria-label="Remove item"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                        <input
                          value={item.name}
                          onChange={(e) => updateItem(item.id, { name: e.target.value })}
                          placeholder="Product or service name"
                          className={inputCls}
                        />
                        <input
                          value={item.description}
                          onChange={(e) => updateItem(item.id, { description: e.target.value })}
                          placeholder="Optional description"
                          className={inputCls}
                        />
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          <Field label="Qty">
                            <input
                              type="number"
                              min="0"
                              step="any"
                              value={item.quantity}
                              onChange={(e) =>
                                updateItem(item.id, { quantity: parseFloat(e.target.value) || 0 })
                              }
                              className={`${inputCls} font-mono`}
                            />
                          </Field>
                          <Field label="Unit Price">
                            <input
                              type="number"
                              min="0"
                              step="any"
                              value={item.unitPrice}
                              onChange={(e) =>
                                updateItem(item.id, { unitPrice: parseFloat(e.target.value) || 0 })
                              }
                              className={`${inputCls} font-mono`}
                            />
                          </Field>
                          <Field label="Discount %">
                            <input
                              type="number"
                              min="0"
                              max="100"
                              step="any"
                              value={item.discountPercent}
                              onChange={(e) =>
                                updateItem(item.id, {
                                  discountPercent: parseFloat(e.target.value) || 0,
                                })
                              }
                              className={`${inputCls} font-mono`}
                            />
                          </Field>
                          <Field label="Tax %">
                            <input
                              type="number"
                              min="0"
                              max="100"
                              step="any"
                              value={item.taxPercent}
                              onChange={(e) =>
                                updateItem(item.id, { taxPercent: parseFloat(e.target.value) || 0 })
                              }
                              className={`${inputCls} font-mono`}
                            />
                          </Field>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap justify-between items-center gap-4 text-xs">
                  <button
                    type="button"
                    onClick={addItem}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Line Item
                  </button>
                  <div className="space-y-1 text-right font-mono tabular-nums">
                    <div className="text-slate-500">
                      Subtotal: {formatCurrency(totals.subtotal, draft.currency)}
                    </div>
                    {totals.discountTotal > 0 && (
                      <div className="text-slate-500">
                        Discount: -{formatCurrency(totals.discountTotal, draft.currency)}
                      </div>
                    )}
                    <div className="text-slate-500">
                      Tax: {formatCurrency(totals.taxTotal, draft.currency)}
                    </div>
                    <div className="text-sm font-bold text-slate-900 dark:text-white">
                      Total: {formatCurrency(totals.grandTotal, draft.currency)}
                    </div>
                  </div>
                </div>
              </SectionCard>

              {/* Payment, Notes, Terms, Signature */}
              <SectionCard title="Payment & Additional Information">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Field label="Payment Method">
                    <select
                      value={draft.paymentMethod}
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, paymentMethod: e.target.value as PaymentMethod }))
                      }
                      className={inputCls}
                    >
                      {PAYMENT_METHODS.map((m) => (
                        <option key={m.value} value={m.value}>{m.label}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Authorized Signature">
                    <input
                      value={draft.signatureName || ''}
                      onChange={(e) => setDraft((p) => ({ ...p, signatureName: e.target.value }))}
                      className={inputCls}
                      placeholder="Full name for signature line"
                    />
                  </Field>
                  <Field label="Payment Instructions" className="sm:col-span-2">
                    <textarea
                      rows={2}
                      value={draft.paymentInstructions || ''}
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, paymentInstructions: e.target.value }))
                      }
                      className={inputCls}
                      placeholder="PayPal email, Wise tag, or payment instructions"
                    />
                  </Field>
                  <Field label="Bank Details" className="sm:col-span-2">
                    <textarea
                      rows={3}
                      value={draft.bankDetails || ''}
                      onChange={(e) => setDraft((p) => ({ ...p, bankDetails: e.target.value }))}
                      className={inputCls}
                      placeholder="Bank name, Account holder, IBAN / Routing / SWIFT"
                    />
                  </Field>
                  <Field label="Notes" className="sm:col-span-2">
                    <textarea
                      rows={2}
                      value={draft.notes || ''}
                      onChange={(e) => setDraft((p) => ({ ...p, notes: e.target.value }))}
                      className={inputCls}
                      placeholder="Thank you message or project notes"
                    />
                  </Field>
                  <Field label="Terms & Conditions" className="sm:col-span-2">
                    <textarea
                      rows={2}
                      value={draft.terms || ''}
                      onChange={(e) => setDraft((p) => ({ ...p, terms: e.target.value }))}
                      className={inputCls}
                      placeholder="Late payment terms or refund policy"
                    />
                  </Field>
                </div>
              </SectionCard>
            </div>
          )}
        </div>

        {/* Right Live A4 Preview Panel */}
        <div
          ref={previewContainerRef}
          className={`lg:col-span-6 lg:sticky lg:top-20 ${
            mobilePane === 'edit' ? 'hidden lg:block' : 'block'
          }`}
        >
          <div className="bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 flex flex-col items-center overflow-hidden">
            <div className="no-print w-full flex items-center justify-between px-1 pb-2.5 text-xs text-slate-600 dark:text-slate-400">
              <span>Live A4 Preview · {Math.round(previewScale * 100)}%</span>
              <span className="capitalize">{draft.templateId.replace(/-/g, ' ')}</span>
            </div>
            <div
              className="overflow-hidden rounded-lg shadow-lg bg-white print-only-container"
              style={{
                width: `${Math.round(794 * previewScale)}px`,
                height: `${Math.round(1123 * previewScale)}px`,
              }}
            >
              <div
                style={{
                  transform: `scale(${previewScale})`,
                  transformOrigin: 'top left',
                  width: '794px',
                  height: '1123px',
                }}
              >
                <InvoicePreview invoice={liveInvoice} innerRef={previewRef} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const inputCls =
  'w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500';

function SectionCard({
  title,
  action,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
      <div className="flex items-center justify-between gap-3 mb-4">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{title}</h3>
        {action}
      </div>
      {children}
    </div>
  );
}

function Field({
  label,
  className = '',
  children,
}: {
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={className}>
      <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
        {label}
      </label>
      {children}
    </div>
  );
}
