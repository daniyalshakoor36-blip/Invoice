import {
  CurrencyCode,
  InvoiceFieldVisibility,
  PaymentMethod,
  TemplateDefinition,
} from '../types';

export const CURRENCIES: {
  code: CurrencyCode;
  symbol: string;
  label: string;
  locale: string;
}[] = [
  { code: 'USD', symbol: '$', label: 'US Dollar', locale: 'en-US' },
  { code: 'EUR', symbol: '€', label: 'Euro', locale: 'de-DE' },
  { code: 'GBP', symbol: '£', label: 'British Pound', locale: 'en-GB' },
  { code: 'PKR', symbol: 'Rs', label: 'Pakistani Rupee', locale: 'en-PK' },
  { code: 'AED', symbol: 'AED', label: 'UAE Dirham', locale: 'en-AE' },
  { code: 'SAR', symbol: 'SAR', label: 'Saudi Riyal', locale: 'en-SA' },
  { code: 'INR', symbol: '₹', label: 'Indian Rupee', locale: 'en-IN' },
  { code: 'CAD', symbol: 'CA$', label: 'Canadian Dollar', locale: 'en-CA' },
  { code: 'AUD', symbol: 'A$', label: 'Australian Dollar', locale: 'en-AU' },
];

export const CURRENCY_SYMBOL_MAP: Record<CurrencyCode, string> = {
  USD: '$',
  EUR: '€',
  GBP: '£',
  PKR: 'Rs ',
  AED: 'AED ',
  SAR: 'SAR ',
  INR: '₹',
  CAD: 'CA$',
  AUD: 'A$',
};

export const PAYMENT_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: 'bank_transfer', label: 'Bank Transfer' },
  { value: 'paypal', label: 'PayPal' },
  { value: 'stripe', label: 'Stripe' },
  { value: 'wise', label: 'Wise' },
  { value: 'cash', label: 'Cash' },
  { value: 'other', label: 'Other' },
];

export const PAYMENT_TERMS_OPTIONS = [
  'Due on Receipt',
  'Net 7',
  'Net 15',
  'Net 30',
  'Net 45',
  'Net 60',
  'Custom',
];

export const EXPENSE_CATEGORIES = [
  'Software & SaaS',
  'Office & Equipment',
  'Contractors',
  'Marketing & Ads',
  'Travel & Meals',
  'Banking & Fees',
  'Taxes & Legal',
  'Utilities',
  'Other',
];

export const ACCENT_COLORS = [
  { name: 'Cobalt Blue', value: '#2563EB' },
  { name: 'Royal Indigo', value: '#4F46E5' },
  { name: 'Slate Navy', value: '#0F172A' },
  { name: 'Emerald', value: '#059669' },
  { name: 'Burgundy', value: '#9F1239' },
  { name: 'Burnished Gold', value: '#B45309' },
  { name: 'Deep Teal', value: '#0F766E' },
  { name: 'Violet', value: '#7C3AED' },
];

export const DEFAULT_VISIBILITY: InvoiceFieldVisibility = {
  showLogo: true,
  showBusinessAddress: true,
  showTaxNumber: true,
  showPoNumber: true,
  showShippingAddress: false,
  showItemDescription: true,
  showDiscount: true,
  showTax: true,
  showPaymentInfo: true,
  showBankDetails: true,
  showNotes: true,
  showTerms: true,
  showSignature: true,
};

export const INVOICE_TEMPLATES: TemplateDefinition[] = [
  {
    id: 'modern-business',
    name: 'Modern Business',
    tier: 'free',
    enabled: true,
    description: 'Clean Swiss-inspired header with subtle tinted summary band.',
    defaultAccent: '#2563EB',
    sortOrder: 1,
  },
  {
    id: 'minimal-white',
    name: 'Minimal White',
    tier: 'free',
    enabled: true,
    description: 'Pure editorial typography with generous whitespace and hairline rules.',
    defaultAccent: '#0F172A',
    sortOrder: 2,
  },
  {
    id: 'simple-professional',
    name: 'Simple Professional',
    tier: 'free',
    enabled: true,
    description: 'Balanced business invoice built for rapid clarity and printing.',
    defaultAccent: '#334155',
    sortOrder: 3,
  },
  {
    id: 'corporate-blue',
    name: 'Corporate Blue',
    tier: 'pro',
    enabled: true,
    description: 'Structured navy-blue masthead ideal for consulting and B2B billing.',
    defaultAccent: '#1D4ED8',
    sortOrder: 4,
  },
  {
    id: 'luxury-black',
    name: 'Luxury Black',
    tier: 'pro',
    enabled: true,
    description: 'High-contrast obsidian header tailored for premium studios and brands.',
    defaultAccent: '#18181B',
    sortOrder: 5,
  },
  {
    id: 'creative-agency',
    name: 'Creative Agency',
    tier: 'pro',
    enabled: true,
    description: 'Split-column studio layout with bold indigo geometric accents.',
    defaultAccent: '#4F46E5',
    sortOrder: 6,
  },
  {
    id: 'freelancer',
    name: 'Freelancer',
    tier: 'pro',
    enabled: true,
    description: 'Compact, personable invoice with clear hourly and project details.',
    defaultAccent: '#0284C7',
    sortOrder: 7,
  },
  {
    id: 'elegant-gold',
    name: 'Elegant Gold',
    tier: 'business',
    enabled: true,
    description: 'Serif editorial hierarchy framed with warm champagne gold rules.',
    defaultAccent: '#92400E',
    sortOrder: 8,
  },
  {
    id: 'colorful-business',
    name: 'Colorful Business',
    tier: 'business',
    enabled: true,
    description: 'Vibrant gradient masthead with clean white line-item grid.',
    defaultAccent: '#6366F1',
    sortOrder: 9,
  },
  {
    id: 'classic-invoice',
    name: 'Classic Invoice',
    tier: 'business',
    enabled: true,
    description: 'Traditional bordered ledger grid trusted by accounting teams.',
    defaultAccent: '#1E293B',
    sortOrder: 10,
  },
];

export const PRICING_PLANS = [
  {
    id: 'free' as const,
    name: 'Free',
    audience: 'For independent freelancers getting started',
    monthlyPrice: '$0',
    annualPrice: '$0',
    period: 'forever',
    limits: [
      '5 invoices per month',
      '3 invoice templates',
      'A4 PDF downloads & print',
      'Basic revenue dashboard',
      'Multi-currency formatting',
    ],
  },
  {
    id: 'pro' as const,
    name: 'Pro',
    audience: 'For active freelancers and growing studios',
    monthlyPrice: '$14',
    annualPrice: '$12',
    period: 'per month',
    highlighted: true,
    limits: [
      'Unlimited invoices',
      'All 10 professional templates',
      'Custom logo & branding colors',
      'Full customer CRM & history',
      'Revenue analytics & CSV export',
      'Direct email delivery & share links',
    ],
  },
  {
    id: 'business' as const,
    name: 'Business',
    audience: 'For agencies and multi-brand teams',
    monthlyPrice: '$39',
    annualPrice: '$32',
    period: 'per month',
    limits: [
      'Everything in Pro',
      'Multiple business profiles',
      'Expense tracking & net reports',
      'Recurring invoice schedules',
      'Payment reminders tracking',
      'Priority support',
    ],
  },
];

export const PLAN_LIMITS = {
  free: { invoicesPerMonth: 5, templates: '3 templates', maxBusinesses: 1 },
  pro: { invoicesPerMonth: Infinity, templates: 'All 10 templates', maxBusinesses: 2 },
  business: { invoicesPerMonth: Infinity, templates: 'All 10 templates', maxBusinesses: 10 },
};

export const HERO_IMAGE = '/src/assets/images/hero_invoice_workspace_1797867292481.jpg';
export const FEATURE_IMAGE = '/src/assets/images/feature_studio_desk_1797867290265.jpg';
export const AVATAR_NADIA = '/src/assets/images/avatar_nadia_founder_1797867290929.jpg';
export const AVATAR_DAVID = '/src/assets/images/avatar_david_consultant_1797867290111.jpg';
export const AVATAR_CLAIRE = '/src/assets/images/avatar_claire_director_1797867292624.jpg';
