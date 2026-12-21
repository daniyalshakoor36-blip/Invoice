export type CurrencyCode =
  | 'USD'
  | 'EUR'
  | 'GBP'
  | 'PKR'
  | 'AED'
  | 'SAR'
  | 'INR'
  | 'CAD'
  | 'AUD';

export type InvoiceStatus = 'draft' | 'unpaid' | 'paid' | 'overdue';

export type PaymentMethod =
  | 'bank_transfer'
  | 'paypal'
  | 'stripe'
  | 'wise'
  | 'cash'
  | 'other';

export type InvoiceTemplateId =
  | 'modern-business'
  | 'minimal-white'
  | 'corporate-blue'
  | 'luxury-black'
  | 'creative-agency'
  | 'freelancer'
  | 'elegant-gold'
  | 'simple-professional'
  | 'colorful-business'
  | 'classic-invoice';

export type InvoiceFontFamily = 'jakarta' | 'dm-sans' | 'serif' | 'mono';

export type UserPlan = 'free' | 'pro' | 'business';
export type UserRole = 'user' | 'admin';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  role: UserRole;
  plan: UserPlan;
  status: 'active' | 'suspended';
  defaultCurrency: CurrencyCode;
  defaultPaymentTerms?: string;
  invoiceNumberFormat?: string;
  defaultNotes?: string;
  activeBusinessId?: string;
  theme?: 'light' | 'dark';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BusinessProfile {
  id: string;
  ownerId: string;
  name: string;
  address?: string;
  email?: string;
  phone?: string;
  website?: string;
  taxNumber?: string;
  logoDataUrl?: string;
  defaultCurrency: CurrencyCode;
  invoicePrefix: string;
  nextSequence: number;
  defaultPaymentTerms?: string;
  defaultNotes?: string;
  bankDetails?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Customer {
  id: string;
  ownerId: string;
  name: string;
  companyName?: string;
  email?: string;
  phone?: string;
  billingAddress?: string;
  shippingAddress?: string;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface InvoiceLineItem {
  id: string;
  name: string;
  description: string;
  quantity: number;
  unitPrice: number;
  discountPercent: number;
  taxPercent: number;
}

export interface InvoiceFieldVisibility {
  showLogo: boolean;
  showBusinessAddress: boolean;
  showTaxNumber: boolean;
  showPoNumber: boolean;
  showShippingAddress: boolean;
  showItemDescription: boolean;
  showDiscount: boolean;
  showTax: boolean;
  showPaymentInfo: boolean;
  showBankDetails: boolean;
  showNotes: boolean;
  showTerms: boolean;
  showSignature: boolean;
}

export interface BusinessSnapshot {
  name: string;
  address?: string;
  email?: string;
  phone?: string;
  website?: string;
  taxNumber?: string;
  logoDataUrl?: string;
}

export interface CustomerSnapshot {
  name: string;
  companyName?: string;
  email?: string;
  phone?: string;
  billingAddress?: string;
  shippingAddress?: string;
}

export interface Invoice {
  id: string;
  ownerId: string;
  businessId: string;
  invoiceNumber: string;
  invoiceNumberKey: string;
  status: InvoiceStatus;
  currency: CurrencyCode;
  issueDate: string;
  dueDate: string;
  paymentTerms?: string;
  poNumber?: string;
  customerId?: string;
  businessSnapshot: BusinessSnapshot;
  customerSnapshot: CustomerSnapshot;
  items: InvoiceLineItem[];
  templateId: InvoiceTemplateId;
  accentColor: string;
  fontFamily: InvoiceFontFamily;
  visibility: InvoiceFieldVisibility;
  subtotal: number;
  discountTotal: number;
  taxTotal: number;
  grandTotal: number;
  paymentMethod: PaymentMethod;
  paymentInstructions?: string;
  bankDetails?: string;
  notes?: string;
  terms?: string;
  signatureName?: string;
  recurringEnabled?: boolean;
  recurringFrequency?: 'none' | 'weekly' | 'monthly' | 'quarterly' | 'yearly';
  reminderEnabled?: boolean;
  shareId?: string;
  paidAt?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PaymentRecord {
  id: string;
  ownerId: string;
  invoiceId: string;
  amount: number;
  currency: CurrencyCode;
  method: PaymentMethod;
  reference?: string;
  paidDate: string;
  notes?: string;
  createdAt?: unknown;
}

export interface Expense {
  id: string;
  ownerId: string;
  businessId?: string;
  title: string;
  category: string;
  vendor?: string;
  amount: number;
  currency: CurrencyCode;
  expenseDate: string;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TemplateDefinition {
  id: InvoiceTemplateId;
  name: string;
  tier: UserPlan;
  enabled: boolean;
  description: string;
  defaultAccent: string;
  sortOrder: number;
}

export interface SupportRequest {
  id: string;
  ownerId: string;
  userEmail: string;
  subject: string;
  message: string;
  category: 'support' | 'billing' | 'upgrade' | 'feature';
  status: 'open' | 'in_review' | 'resolved';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ActivityLog {
  id: string;
  actorUid: string;
  actorEmail?: string;
  action: string;
  summary: string;
  createdAt?: unknown;
}

export type AppView =
  | 'landing'
  | 'auth'
  | 'dashboard'
  | 'invoices'
  | 'editor'
  | 'customers'
  | 'expenses'
  | 'reports'
  | 'templates'
  | 'settings'
  | 'pricing'
  | 'support'
  | 'admin'
  | 'shared';
