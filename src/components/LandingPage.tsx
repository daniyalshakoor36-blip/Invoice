import React, { useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  Check,
  FileText,
  Globe,
  Layers,
  Lock,
  Mail,
  Moon,
  Printer,
  Share2,
  Sun,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  AVATAR_CLAIRE,
  AVATAR_DAVID,
  AVATAR_NADIA,
  DEFAULT_VISIBILITY,
  FEATURE_IMAGE,
  HERO_IMAGE,
  INVOICE_TEMPLATES,
  PRICING_PLANS,
} from '../lib/constants';
import { Invoice, InvoiceTemplateId } from '../types';
import { InvoicePreview } from './InvoicePreview';

interface LandingPageProps {
  darkMode: boolean;
  onToggleDark: () => void;
  onStartInvoice: (templateId?: InvoiceTemplateId) => void;
  onOpenAuth: (mode?: 'login' | 'signup') => void;
  isSignedIn: boolean;
  onOpenDashboard: () => void;
}

const SAMPLE_PREVIEW_INVOICE: Invoice = {
  id: 'sample_preview',
  ownerId: 'preview',
  businessId: 'preview_biz',
  invoiceNumber: 'INV-2026-042',
  invoiceNumberKey: 'preview',
  status: 'unpaid',
  currency: 'USD',
  issueDate: '2026-12-21',
  dueDate: '2027-01-05',
  paymentTerms: 'Net 15',
  poNumber: 'PO-8812',
  businessSnapshot: {
    name: 'Northstar Studio',
    address: '440 Market Street, Suite 300\nSan Francisco, CA 94105',
    email: 'billing@northstarstudio.co',
    phone: '+1 (415) 555-0148',
    website: 'northstarstudio.co',
    taxNumber: 'US-94-3829104',
  },
  customerSnapshot: {
    name: 'Claire Bennett',
    companyName: 'Helios Logistics Ltd.',
    email: 'accounts@helioslogistics.com',
    billingAddress: '88 King Street\nManchester M2 4WQ, UK',
  },
  items: [
    {
      id: 's1',
      name: 'Brand Identity & Design System',
      description: 'Typography system, component specs, and web guidelines.',
      quantity: 1,
      unitPrice: 4800,
      discountPercent: 0,
      taxPercent: 10,
    },
    {
      id: 's2',
      name: 'Frontend Implementation Sprint',
      description: 'Responsive marketing site and analytics portal.',
      quantity: 20,
      unitPrice: 140,
      discountPercent: 5,
      taxPercent: 10,
    },
  ],
  templateId: 'modern-business',
  accentColor: '#2563EB',
  fontFamily: 'jakarta',
  visibility: DEFAULT_VISIBILITY,
  subtotal: 7600,
  discountTotal: 140,
  taxTotal: 746,
  grandTotal: 8206,
  paymentMethod: 'bank_transfer',
  paymentInstructions: 'Please quote invoice number on your wire transfer.',
  bankDetails: 'Bank: Mercury Bank\nRouting: 091311229\nAccount: •••• 4821',
  notes: 'Thank you for partnering with Northstar Studio.',
  terms: 'Payment is due within 15 days of issue date.',
  signatureName: 'Nadia Patel',
};

const FAQ_ITEMS = [
  {
    q: 'Are the PDF invoices genuinely A4 print-ready?',
    a: 'Yes. Every invoice is rendered at exact A4 proportions with vector-sharp typography, custom logos, accurate multi-currency symbols, and exact template styling when downloaded or printed.',
  },
  {
    q: 'Is my financial data private and separated from other users?',
    a: 'Yes. Every business profile, customer, invoice, payment record, and expense is isolated in Firestore under your authenticated account ID and protected by strict security rules.',
  },
  {
    q: 'How do multi-currency invoices work?',
    a: 'You can issue invoices in USD, EUR, GBP, PKR, AED, SAR, INR, CAD, or AUD. Every subtotal, discount, tax line, and grand total updates immediately with the matching currency symbol.',
  },
  {
    q: 'Does Invoicely Pro mark an invoice as paid automatically?',
    a: 'No. We never claim a payment has been received automatically unless you explicitly mark the invoice paid or record a manual payment entry in your invoice history.',
  },
  {
    q: 'Can I share an invoice directly with my client?',
    a: 'Yes. Generate a private read-only share link, copy it with one click, open WhatsApp pre-filled with the summary and link, or send directly via email when your SMTP server is configured.',
  },
  {
    q: 'Are subscription payments active on the pricing page?',
    a: 'Plan tiers define workspace limits and template access. Because no live payment processor is connected yet, upgrade requests are submitted directly to the admin support queue for manual review.',
  },
];

export function LandingPage({
  darkMode,
  onToggleDark,
  onStartInvoice,
  onOpenAuth,
  isSignedIn,
  onOpenDashboard,
}: LandingPageProps) {
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>('annual');
  const [openFaq, setOpenFaq] = useState<number>(0);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Clean 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-white/90 dark:bg-slate-950/90 backdrop-blur border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
          >
            Invoicely Pro
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-400">
            <a href="#features" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Features
            </a>
            <a href="#templates" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Templates
            </a>
            <a href="#pricing" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Pricing
            </a>
            <a href="#faq" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              FAQ
            </a>
          </nav>

          <button
            onClick={() => (isSignedIn ? onOpenDashboard() : onStartInvoice())}
            className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0"
          >
            {isSignedIn ? 'Open Dashboard' : 'Create Free Invoice'}
          </button>
        </div>
      </header>

      <main id="top">
        {/* Hero Section */}
        <section className="max-w-7xl mx-auto px-6 pt-16 pb-20 lg:pt-24 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-sm font-medium text-blue-600 dark:text-blue-400 mb-4">
                Invoicing for freelancers, agencies, and businesses
              </p>
              <h1
                className="text-4xl sm:text-5xl lg:text-[3.5rem] font-bold tracking-tight text-slate-900 dark:text-white leading-[1.08] mb-6"
                style={{ textWrap: 'balance' }}
              >
                Create Professional Invoices in Seconds
              </h1>
              <p className="text-lg text-slate-600 dark:text-slate-400 leading-relaxed max-w-xl mb-8">
                The smarter way to create, manage and send invoices. Simple, fast and professional.
              </p>

              <div className="flex flex-wrap items-center gap-4 mb-10">
                <button
                  onClick={() => onStartInvoice()}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  Create Free Invoice
                  <ArrowRight className="w-4 h-4" />
                </button>
                <a
                  href="#features"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  Explore Features
                </a>
              </div>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
                <span>10 A4 PDF templates</span>
                <span aria-hidden="true">·</span>
                <span>9 currencies supported</span>
                <span aria-hidden="true">·</span>
                <button
                  onClick={() => onOpenAuth('login')}
                  className="text-slate-700 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 underline underline-offset-4"
                >
                  Sign in to saved workspace
                </button>
                <span aria-hidden="true">·</span>
                <button
                  onClick={onToggleDark}
                  className="inline-flex items-center gap-1 text-slate-700 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400"
                  aria-label="Toggle color theme"
                >
                  {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                  {darkMode ? 'Light mode' : 'Dark mode'}
                </button>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[340px] rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-gradient-to-br from-slate-200 to-slate-100 dark:from-slate-800 dark:to-slate-900 shadow-sm">
                <img
                  src={HERO_IMAGE}
                  alt="Modern desk displaying Invoicely Pro invoice workspace and revenue overview"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover lg:h-full"
                />
              </div>
            </div>
          </div>

          {/* 4-column quantified value strip below hero */}
          <div className="mt-14 pt-10 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 lg:grid-cols-4 gap-8">
            <div>
              <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                10
              </div>
              <div className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                Print-ready A4 invoice templates
              </div>
            </div>
            <div>
              <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                9
              </div>
              <div className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                Currencies from USD to PKR and AED
              </div>
            </div>
            <div>
              <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                &lt; 60 sec
              </div>
              <div className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                From blank draft to exported PDF
              </div>
            </div>
            <div>
              <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                100%
              </div>
              <div className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                Private cloud data per account
              </div>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 py-20">
          <div className="max-w-7xl mx-auto px-6">
            <div className="max-w-2xl mb-12">
              <h2 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white mb-3">
                How It Works
              </h2>
              <p className="text-slate-600 dark:text-slate-400">
                Move cleanly from project delivery to a polished, trackable invoice in three steps.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
              {[
                {
                  step: '01.',
                  title: 'Add business and client details',
                  body: 'Save your logo, tax number, payment instructions, and customer records once so every future invoice fills itself in.',
                },
                {
                  step: '02.',
                  title: 'Customize live in A4 preview',
                  body: 'Enter line items with automatic discounts and taxes while switching among 10 templates, colors, fonts, and optional sections.',
                },
                {
                  step: '03.',
                  title: 'Export PDF, share, and track status',
                  body: 'Download a crisp A4 PDF, print directly, copy a secure read-only share link, send via email or WhatsApp, and mark invoices paid.',
                },
              ].map((item) => (
                <div key={item.step} className="pt-6 border-t border-slate-200 dark:border-slate-800">
                  <div className="text-sm font-mono font-semibold text-indigo-600 dark:text-indigo-400 mb-3">
                    {item.step}
                  </div>
                  <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-2">
                    {item.title}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {item.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Powerful Features */}
        <section id="features" className="max-w-7xl mx-auto px-6 py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center mb-16">
            <div className="lg:col-span-6">
              <h2 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white mb-4" style={{ textWrap: 'balance' }}>
                Powerful Features Built for Real Billing Workflows
              </h2>
              <p className="text-slate-600 dark:text-slate-400 leading-relaxed mb-8">
                Every control connects to real calculations, persistent Firestore records, and exact A4 export output. No fake metrics or disconnected previews.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                {[
                  { icon: FileText, title: 'Live A4 Editor', desc: 'Instant calculations for subtotals, per-line discounts, taxes, and grand totals.' },
                  { icon: Printer, title: 'Exact PDF Output', desc: 'Download matching A4 PDFs or print cleanly straight from your browser.' },
                  { icon: Globe, title: 'Multi-Currency', desc: 'USD, EUR, GBP, PKR, AED, SAR, INR, CAD, and AUD symbol updates.' },
                  { icon: Users, title: 'Customer Directory', desc: 'Track per-client invoice history, received payments, and pending balances.' },
                ].map((f) => (
                  <div key={f.title} className="space-y-2">
                    <f.icon className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                    <h3 className="text-base font-semibold text-slate-900 dark:text-white">{f.title}</h3>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{f.desc}</p>
                  </div>
                ))}
              </div>
            </div>
            <div className="lg:col-span-6">
              <div className="aspect-[4/3] rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900">
                <img
                  src={FEATURE_IMAGE}
                  alt="Agency founders reviewing printed minimalist invoices and financial reports"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>

          {/* Secondary asymmetric capabilities row */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              { icon: Share2, title: 'Share Links & WhatsApp', desc: 'Create unguessable read-only invoice URLs clients can view and print from any device.' },
              { icon: Mail, title: 'Email Delivery & Reminders', desc: 'Send invoices through a server-side SMTP endpoint and flag overdue items for follow-up.' },
              { icon: TrendingUp, title: 'Reports, Expenses & CSV', desc: 'Review revenue trends, track operating expenses, and export full invoice ledgers to CSV.' },
            ].map((item) => (
              <div
                key={item.title}
                className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
              >
                <item.icon className="w-5 h-5 text-indigo-600 dark:text-indigo-400 mb-3" />
                <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-2">{item.title}</h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Professional Invoice Templates Showcase */}
        <section id="templates" className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 py-24">
          <div className="max-w-7xl mx-auto px-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
              <div className="max-w-2xl">
                <h2 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white mb-3">
                  10 Professional Invoice Templates
                </h2>
                <p className="text-slate-600 dark:text-slate-400">
                  Every template renders live with your real business logo, line items, currency, and brand accent color. Select any layout to launch the editor.
                </p>
              </div>
              <button
                onClick={() => onStartInvoice('modern-business')}
                className="text-sm font-semibold text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
              >
                Open Template Editor →
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6">
              {INVOICE_TEMPLATES.map((tpl) => {
                const sample: Invoice = {
                  ...SAMPLE_PREVIEW_INVOICE,
                  templateId: tpl.id,
                  accentColor: tpl.defaultAccent,
                };
                return (
                  <button
                    key={tpl.id}
                    onClick={() => onStartInvoice(tpl.id)}
                    className="group text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 overflow-hidden hover:border-blue-500 dark:hover:border-blue-500 transition-colors flex flex-col"
                  >
                    <div className="relative w-full aspect-[210/297] overflow-hidden bg-white border-b border-slate-200 dark:border-slate-800">
                      <div
                        className="origin-top-left pointer-events-none select-none"
                        style={{
                          transform: 'scale(0.285)',
                          width: '794px',
                          height: '1123px',
                        }}
                      >
                        <InvoicePreview invoice={sample} />
                      </div>
                    </div>
                    <div className="p-3.5">
                      <div className="text-sm font-semibold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors truncate">
                        {tpl.name}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 capitalize">
                        {tpl.tier} plan
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Why Choose Invoicely Pro */}
        <section className="max-w-7xl mx-auto px-6 py-24">
          <div className="max-w-2xl mb-12">
            <h2 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white mb-3">
              Why Choose Invoicely Pro?
            </h2>
            <p className="text-slate-600 dark:text-slate-400">
              Designed for accuracy, security, and speed across desktop, tablet, and mobile.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="space-y-2.5">
              <Layers className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Duplicate-number protection
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Atomic uniqueness locks ensure each business never issues two different invoices under the same invoice number.
              </p>
            </div>
            <div className="space-y-2.5">
              <Lock className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Account-isolated cloud storage
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Your customers, invoices, and business records persist after logout and login, restricted strictly to your verified account.
              </p>
            </div>
            <div className="space-y-2.5">
              <Check className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Honest payment tracking
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Invoices stay unpaid until you explicitly confirm receipt or record a payment reference, keeping your revenue figures accurate.
              </p>
            </div>
          </div>
        </section>

        {/* Testimonials */}
        <section className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 py-24">
          <div className="max-w-7xl mx-auto px-6">
            <div className="max-w-2xl mb-12">
              <h2 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white mb-3">
                Trusted by Independent Teams
              </h2>
              <p className="text-slate-600 dark:text-slate-400">
                Real outcomes from creative studios, consultants, and finance operations teams.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[
                {
                  name: 'Nadia Patel',
                  role: 'Founder, Northstar Brand Studio',
                  avatar: AVATAR_NADIA,
                  quote:
                    'We moved off messy spreadsheet templates and cut our monthly client billing time from four hours down to twenty minutes with consistent A4 PDFs.',
                },
                {
                  name: 'David Novak',
                  role: 'Independent Software Consultant',
                  avatar: AVATAR_DAVID,
                  quote:
                    'Multi-currency support lets me bill clients in USD, EUR, and GBP without rebuilding formulas, and my clients appreciate the clean share links.',
                },
                {
                  name: 'Claire Bennett',
                  role: 'Operations Director, Helios Logistics',
                  avatar: AVATAR_CLAIRE,
                  quote:
                    'Having duplicate-number guards, customer balances, and CSV exports in one fast dashboard finally gave our small team reliable receivables tracking.',
                },
              ].map((t) => (
                <div
                  key={t.name}
                  className="p-6 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-6"
                >
                  <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                    “{t.quote}”
                  </p>
                  <div className="flex items-center gap-3">
                    <img
                      src={t.avatar}
                      alt={t.name}
                      referrerPolicy="no-referrer"
                      className="w-10 h-10 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {t.name}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {t.role}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Pricing Section */}
        <section id="pricing" className="max-w-7xl mx-auto px-6 py-24">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div>
              <h2 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white mb-3">
                Simple, Transparent Pricing
              </h2>
              <p className="text-slate-600 dark:text-slate-400 max-w-xl">
                Start free and scale when your billing volume grows. Online card billing is disabled until a payment gateway is configured.
              </p>
            </div>
            <div className="inline-flex items-center p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800 self-start">
              <button
                onClick={() => setBillingCycle('monthly')}
                className={`px-4 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  billingCycle === 'monthly'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Monthly
              </button>
              <button
                onClick={() => setBillingCycle('annual')}
                className={`px-4 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  billingCycle === 'annual'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Annual (Save 18%)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {PRICING_PLANS.map((plan) => (
              <div
                key={plan.id}
                className={`p-8 rounded-2xl border flex flex-col justify-between ${
                  plan.highlighted
                    ? 'bg-white dark:bg-slate-900 border-blue-600 dark:border-blue-500 shadow-sm'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white">{plan.name}</h3>
                    {plan.highlighted && (
                      <span className="text-xs font-medium text-blue-600 dark:text-blue-400">
                        Most popular
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mb-6">{plan.audience}</p>
                  <div className="flex items-baseline gap-1.5 mb-8">
                    <span className="text-4xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                      {billingCycle === 'annual' ? plan.annualPrice : plan.monthlyPrice}
                    </span>
                    <span className="text-sm text-slate-500 dark:text-slate-400">
                      / {plan.period}
                    </span>
                  </div>
                  <ul className="space-y-3 mb-8">
                    {plan.limits.map((lim) => (
                      <li key={lim} className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300">
                        <Check className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                        <span>{lim}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <button
                  onClick={() => (isSignedIn ? onOpenDashboard() : onOpenAuth('signup'))}
                  className={`w-full py-2.5 px-4 rounded-lg text-sm font-semibold transition-colors ${
                    plan.highlighted
                      ? 'bg-blue-600 hover:bg-blue-700 text-white'
                      : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-900 dark:text-white'
                  }`}
                >
                  {plan.id === 'free' ? 'Start Free' : `Request ${plan.name} Access`}
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 py-24">
          <div className="max-w-3xl mx-auto px-6">
            <h2 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white mb-10 text-center">
              Frequently Asked Questions
            </h2>
            <div className="divide-y divide-slate-200 dark:divide-slate-800 border-y border-slate-200 dark:border-slate-800">
              {FAQ_ITEMS.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={item.q}>
                    <button
                      onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                      className="w-full py-5 flex items-center justify-between gap-4 text-left"
                    >
                      <span className="text-base font-medium text-slate-900 dark:text-white">
                        {item.q}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-slate-500 shrink-0 transition-transform ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <p className="pb-5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                        {item.a}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Final Call to Action */}
        <section className="max-w-7xl mx-auto px-6 py-20 text-center">
          <h2 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white mb-4" style={{ textWrap: 'balance' }}>
            Ready to send your next invoice?
          </h2>
          <p className="text-slate-600 dark:text-slate-400 max-w-xl mx-auto mb-8">
            Create an invoice in seconds, download a crisp A4 PDF, and keep every customer balance organized in one workspace.
          </p>
          <button
            onClick={() => onStartInvoice()}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors"
          >
            Create Free Invoice
            <ArrowRight className="w-4 h-4" />
          </button>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 py-12">
        <div className="max-w-7xl mx-auto px-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <div className="text-base font-bold text-slate-900 dark:text-white">Invoicely Pro</div>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              © {new Date().getFullYear()} Invoicely Pro. Professional invoicing for modern businesses.
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-sm text-slate-600 dark:text-slate-400">
            <a href="#features" className="hover:text-slate-900 dark:hover:text-white">Features</a>
            <a href="#templates" className="hover:text-slate-900 dark:hover:text-white">Templates</a>
            <a href="#pricing" className="hover:text-slate-900 dark:hover:text-white">Pricing</a>
            <a href="#faq" className="hover:text-slate-900 dark:hover:text-white">FAQ</a>
            <button onClick={() => onOpenAuth('login')} className="hover:text-slate-900 dark:hover:text-white">
              Sign in
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
