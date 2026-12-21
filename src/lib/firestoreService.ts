import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  limit,
  writeBatch,
  serverTimestamp,
  orderBy,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import {
  db,
  OperationType,
  handleFirestoreError,
  PRIMARY_ADMIN_EMAIL,
} from './firebase';
import {
  ActivityLog,
  BusinessProfile,
  Customer,
  Expense,
  Invoice,
  PaymentMethod,
  PaymentRecord,
  SupportRequest,
  TemplateDefinition,
  UserPlan,
  UserProfile,
} from '../types';
import { INVOICE_TEMPLATES } from './constants';
import {
  generateId,
  generateShareId,
  sanitizeInvoiceKey,
  todayIso,
} from './calculations';

function stripUndefined<T extends Record<string, unknown>>(obj: T): Partial<T> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      if (value !== null && typeof value === 'object' && !Array.isArray(value) && Object.getPrototypeOf(value) === Object.prototype) {
        out[key] = stripUndefined(value as Record<string, unknown>);
      } else {
        out[key] = value;
      }
    }
  }
  return out as Partial<T>;
}

export function isPrimaryAdminUser(user: User | null): boolean {
  if (!user) return false;
  return Boolean(
    user.emailVerified &&
      user.email &&
      user.email.toLowerCase() === PRIMARY_ADMIN_EMAIL.toLowerCase()
  );
}

export async function logActivity(
  actorUid: string,
  actorEmail: string | undefined,
  action: string,
  summary: string
): Promise<void> {
  const id = generateId('log');
  try {
    await setDoc(doc(db, 'activityLogs', id), {
      actorUid,
      actorEmail: (actorEmail || '').slice(0, 200),
      action: action.slice(0, 80),
      summary: summary.slice(0, 300),
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking audit log
  }
}

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users/${user.uid}`);
  }

  const profileData: Record<string, unknown> = {
    uid: user.uid,
    email: (user.email || '').slice(0, 200),
    displayName: (user.displayName || user.email?.split('@')[0] || 'User').slice(0, 120),
    photoURL: (user.photoURL || '').slice(0, 600),
    role: 'user',
    plan: 'free',
    status: 'active',
    defaultCurrency: 'USD',
    defaultPaymentTerms: 'Net 15',
    invoiceNumberFormat: 'INV',
    defaultNotes: 'Thank you for your business. Please remit payment by the due date.',
    theme: 'light',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(ref, profileData);
    await logActivity(user.uid, user.email || '', 'user.created', `New account registered (${user.email})`);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `users/${user.uid}`);
  }

  return profileData as unknown as UserProfile;
}

export async function updateUserSettings(
  uid: string,
  updates: Partial<
    Pick<
      UserProfile,
      | 'displayName'
      | 'defaultCurrency'
      | 'defaultPaymentTerms'
      | 'invoiceNumberFormat'
      | 'defaultNotes'
      | 'activeBusinessId'
      | 'theme'
    >
  >
): Promise<void> {
  const ref = doc(db, 'users', uid);
  try {
    await updateDoc(ref, {
      ...stripUndefined(updates as Record<string, unknown>),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

// Businesses
export async function listBusinesses(uid: string): Promise<BusinessProfile[]> {
  try {
    const q = query(
      collection(db, 'businesses'),
      where('ownerId', '==', uid),
      limit(20)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BusinessProfile, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'businesses');
  }
}

export async function saveBusiness(
  uid: string,
  input: Omit<BusinessProfile, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<BusinessProfile> {
  const id = existingId || generateId('biz');
  const ref = doc(db, 'businesses', id);
  const payload = stripUndefined({
    ownerId: uid,
    name: input.name.trim().slice(0, 140),
    address: (input.address || '').slice(0, 400),
    email: (input.email || '').slice(0, 200),
    phone: (input.phone || '').slice(0, 60),
    website: (input.website || '').slice(0, 200),
    taxNumber: (input.taxNumber || '').slice(0, 80),
    logoDataUrl: (input.logoDataUrl || '').slice(0, 120000),
    defaultCurrency: input.defaultCurrency,
    invoicePrefix: (input.invoicePrefix || 'INV').trim().slice(0, 24),
    nextSequence: Math.max(1, Math.floor(input.nextSequence || 1)),
    defaultPaymentTerms: (input.defaultPaymentTerms || 'Net 15').slice(0, 60),
    defaultNotes: (input.defaultNotes || '').slice(0, 1000),
    bankDetails: (input.bankDetails || '').slice(0, 800),
  });

  try {
    if (existingId) {
      const { ownerId: _ignored, ...updateFields } = payload;
      await updateDoc(ref, { ...updateFields, updatedAt: serverTimestamp() });
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return { id, ...(payload as Omit<BusinessProfile, 'id'>) };
  } catch (err) {
    handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, `businesses/${id}`);
  }
}

export async function deleteBusiness(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'businesses', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `businesses/${id}`);
  }
}

// Customers
export async function listCustomers(uid: string): Promise<Customer[]> {
  try {
    const q = query(
      collection(db, 'customers'),
      where('ownerId', '==', uid),
      limit(200)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Customer, 'id'>) }))
      .sort((a, b) => a.name.localeCompare(b.name));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'customers');
  }
}

export async function saveCustomer(
  uid: string,
  input: Omit<Customer, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<Customer> {
  const id = existingId || generateId('cust');
  const ref = doc(db, 'customers', id);
  const payload = stripUndefined({
    ownerId: uid,
    name: input.name.trim().slice(0, 140),
    companyName: (input.companyName || '').slice(0, 140),
    email: (input.email || '').slice(0, 200),
    phone: (input.phone || '').slice(0, 60),
    billingAddress: (input.billingAddress || '').slice(0, 400),
    shippingAddress: (input.shippingAddress || '').slice(0, 400),
    notes: (input.notes || '').slice(0, 800),
  });

  try {
    if (existingId) {
      const { ownerId: _ignored, ...updateFields } = payload;
      await updateDoc(ref, { ...updateFields, updatedAt: serverTimestamp() });
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return { id, ...(payload as Omit<Customer, 'id'>) };
  } catch (err) {
    handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, `customers/${id}`);
  }
}

export async function deleteCustomer(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'customers', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `customers/${id}`);
  }
}

// Invoices
export async function listInvoices(uid: string): Promise<Invoice[]> {
  try {
    const q = query(
      collection(db, 'invoices'),
      where('ownerId', '==', uid),
      limit(250)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Invoice, 'id'>) }))
      .sort((a, b) => (b.issueDate || '').localeCompare(a.issueDate || '') || b.invoiceNumber.localeCompare(a.invoiceNumber));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'invoices');
  }
}

export async function saveInvoice(
  uid: string,
  userEmail: string | undefined,
  invoice: Omit<Invoice, 'id' | 'ownerId' | 'invoiceNumberKey' | 'createdAt' | 'updatedAt'>,
  existingInvoice?: Invoice | null
): Promise<Invoice> {
  const id = existingInvoice?.id || generateId('inv');
  const invoiceNumberClean = invoice.invoiceNumber.trim().slice(0, 48);
  const newKey = sanitizeInvoiceKey(invoice.businessId, invoiceNumberClean);

  // Check duplicate invoice number lock
  const lockRef = doc(db, 'businessInvoiceNumbers', newKey);
  if (!existingInvoice || existingInvoice.invoiceNumberKey !== newKey) {
    try {
      const existingLock = await getDoc(lockRef);
      if (existingLock.exists() && existingLock.data().invoiceId !== id) {
        throw new Error(`Invoice number "${invoiceNumberClean}" already exists for this business. Please choose a unique number.`);
      }
    } catch (err) {
      if (err instanceof Error && err.message.includes('already exists')) throw err;
      handleFirestoreError(err, OperationType.GET, `businessInvoiceNumbers/${newKey}`);
    }
  }

  const sanitizedItems = invoice.items.slice(0, 50).map((it) => ({
    id: it.id || generateId('item'),
    name: (it.name || '').slice(0, 200),
    description: (it.description || '').slice(0, 400),
    quantity: Math.max(0, Number(it.quantity) || 0),
    unitPrice: Math.max(0, Number(it.unitPrice) || 0),
    discountPercent: Math.min(100, Math.max(0, Number(it.discountPercent) || 0)),
    taxPercent: Math.min(100, Math.max(0, Number(it.taxPercent) || 0)),
  }));

  const payload = stripUndefined({
    ownerId: uid,
    businessId: invoice.businessId,
    invoiceNumber: invoiceNumberClean,
    invoiceNumberKey: newKey,
    status: invoice.status,
    currency: invoice.currency,
    issueDate: invoice.issueDate.slice(0, 20),
    dueDate: invoice.dueDate.slice(0, 20),
    paymentTerms: (invoice.paymentTerms || '').slice(0, 60),
    poNumber: (invoice.poNumber || '').slice(0, 60),
    customerId: (invoice.customerId || '').slice(0, 128),
    businessSnapshot: stripUndefined({
      name: (invoice.businessSnapshot?.name || '').slice(0, 140),
      address: (invoice.businessSnapshot?.address || '').slice(0, 400),
      email: (invoice.businessSnapshot?.email || '').slice(0, 200),
      phone: (invoice.businessSnapshot?.phone || '').slice(0, 60),
      website: (invoice.businessSnapshot?.website || '').slice(0, 200),
      taxNumber: (invoice.businessSnapshot?.taxNumber || '').slice(0, 80),
      logoDataUrl: (invoice.businessSnapshot?.logoDataUrl || '').slice(0, 120000),
    }),
    customerSnapshot: stripUndefined({
      name: (invoice.customerSnapshot?.name || '').slice(0, 140),
      companyName: (invoice.customerSnapshot?.companyName || '').slice(0, 140),
      email: (invoice.customerSnapshot?.email || '').slice(0, 200),
      phone: (invoice.customerSnapshot?.phone || '').slice(0, 60),
      billingAddress: (invoice.customerSnapshot?.billingAddress || '').slice(0, 400),
      shippingAddress: (invoice.customerSnapshot?.shippingAddress || '').slice(0, 400),
    }),
    items: sanitizedItems,
    templateId: invoice.templateId,
    accentColor: (invoice.accentColor || '#2563EB').slice(0, 20),
    fontFamily: (invoice.fontFamily || 'jakarta').slice(0, 40),
    visibility: invoice.visibility,
    subtotal: Math.max(0, Number(invoice.subtotal) || 0),
    discountTotal: Math.max(0, Number(invoice.discountTotal) || 0),
    taxTotal: Math.max(0, Number(invoice.taxTotal) || 0),
    grandTotal: Math.max(0, Number(invoice.grandTotal) || 0),
    paymentMethod: invoice.paymentMethod || 'bank_transfer',
    paymentInstructions: (invoice.paymentInstructions || '').slice(0, 1000),
    bankDetails: (invoice.bankDetails || '').slice(0, 1000),
    notes: (invoice.notes || '').slice(0, 1500),
    terms: (invoice.terms || '').slice(0, 1500),
    signatureName: (invoice.signatureName || '').slice(0, 120),
    recurringEnabled: Boolean(invoice.recurringEnabled),
    recurringFrequency: invoice.recurringFrequency || 'none',
    reminderEnabled: Boolean(invoice.reminderEnabled),
    shareId: (invoice.shareId || '').slice(0, 128),
    paidAt: (invoice.paidAt || '').slice(0, 40),
  });

  const batch = writeBatch(db);
  const invRef = doc(db, 'invoices', id);

  try {
    if (existingInvoice) {
      const { ownerId: _o, businessId: _b, ...updateFields } = payload;
      batch.update(invRef, { ...updateFields, updatedAt: serverTimestamp() });
      if (existingInvoice.invoiceNumberKey !== newKey) {
        if (existingInvoice.invoiceNumberKey) {
          batch.delete(doc(db, 'businessInvoiceNumbers', existingInvoice.invoiceNumberKey));
        }
        batch.set(lockRef, {
          ownerId: uid,
          businessId: invoice.businessId,
          invoiceId: id,
          invoiceNumber: invoiceNumberClean,
          createdAt: serverTimestamp(),
        });
      }
    } else {
      batch.set(invRef, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(lockRef, {
        ownerId: uid,
        businessId: invoice.businessId,
        invoiceId: id,
        invoiceNumber: invoiceNumberClean,
        createdAt: serverTimestamp(),
      });
      // Advance sequence on business
      const bizRef = doc(db, 'businesses', invoice.businessId);
      const bizSnap = await getDoc(bizRef);
      if (bizSnap.exists()) {
        const curSeq = Number(bizSnap.data().nextSequence || 1);
        batch.update(bizRef, { nextSequence: curSeq + 1, updatedAt: serverTimestamp() });
      }
    }

    await batch.commit();
    await logActivity(
      uid,
      userEmail,
      existingInvoice ? 'invoice.updated' : 'invoice.created',
      `${existingInvoice ? 'Updated' : 'Created'} invoice ${invoiceNumberClean} (${invoice.currency} ${invoice.grandTotal.toFixed(2)})`
    );

    // Keep shared snapshot in sync if already shared
    if (invoice.shareId) {
      await publishSharedInvoice(uid, { id, ...(payload as Omit<Invoice, 'id'>) });
    }

    return { id, ...(payload as Omit<Invoice, 'id'>) };
  } catch (err) {
    handleFirestoreError(
      err,
      existingInvoice ? OperationType.UPDATE : OperationType.CREATE,
      `invoices/${id}`
    );
  }
}

export async function updateInvoiceStatus(
  uid: string,
  userEmail: string | undefined,
  invoice: Invoice,
  status: Invoice['status'],
  paymentMethod?: PaymentMethod
): Promise<void> {
  const ref = doc(db, 'invoices', invoice.id);
  const paidAt = status === 'paid' ? todayIso() : '';
  try {
    await updateDoc(ref, {
      status,
      paidAt,
      updatedAt: serverTimestamp(),
    });
    if (status === 'paid') {
      const payId = generateId('pay');
      await setDoc(doc(db, 'invoices', invoice.id, 'payments', payId), {
        ownerId: uid,
        invoiceId: invoice.id,
        amount: invoice.grandTotal > 0 ? invoice.grandTotal : 0.01,
        currency: invoice.currency,
        method: paymentMethod || invoice.paymentMethod || 'bank_transfer',
        reference: `Marked paid manually (${invoice.invoiceNumber})`.slice(0, 120),
        paidDate: todayIso(),
        notes: 'Status updated manually by account owner.',
        createdAt: serverTimestamp(),
      });
    }
    if (invoice.shareId) {
      await updateDoc(doc(db, 'sharedInvoices', invoice.shareId), {
        status,
        paidAt,
        updatedAt: serverTimestamp(),
      });
    }
    await logActivity(uid, userEmail, 'invoice.status', `Invoice ${invoice.invoiceNumber} marked as ${status}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `invoices/${invoice.id}`);
  }
}

export async function deleteInvoice(invoice: Invoice): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'invoices', invoice.id));
  if (invoice.invoiceNumberKey) {
    batch.delete(doc(db, 'businessInvoiceNumbers', invoice.invoiceNumberKey));
  }
  if (invoice.shareId) {
    batch.delete(doc(db, 'sharedInvoices', invoice.shareId));
  }
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `invoices/${invoice.id}`);
  }
}

export async function listInvoicePayments(invoiceId: string): Promise<PaymentRecord[]> {
  try {
    const q = query(
      collection(db, 'invoices', invoiceId, 'payments'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PaymentRecord, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `invoices/${invoiceId}/payments`);
  }
}

export async function publishSharedInvoice(uid: string, invoice: Invoice): Promise<string> {
  const shareId = invoice.shareId && invoice.shareId.length >= 16 ? invoice.shareId : generateShareId();
  const snapshot = stripUndefined({
    ownerId: uid,
    invoiceId: invoice.id,
    invoiceNumber: invoice.invoiceNumber.slice(0, 48),
    status: invoice.status,
    currency: invoice.currency,
    issueDate: invoice.issueDate.slice(0, 20),
    dueDate: invoice.dueDate.slice(0, 20),
    paymentTerms: (invoice.paymentTerms || '').slice(0, 60),
    poNumber: (invoice.poNumber || '').slice(0, 60),
    businessSnapshot: invoice.businessSnapshot,
    customerSnapshot: invoice.customerSnapshot,
    items: invoice.items.slice(0, 50),
    templateId: invoice.templateId,
    accentColor: (invoice.accentColor || '#2563EB').slice(0, 20),
    fontFamily: (invoice.fontFamily || 'jakarta').slice(0, 40),
    visibility: invoice.visibility,
    subtotal: invoice.subtotal,
    discountTotal: invoice.discountTotal,
    taxTotal: invoice.taxTotal,
    grandTotal: invoice.grandTotal,
    paymentMethod: invoice.paymentMethod,
    paymentInstructions: (invoice.paymentInstructions || '').slice(0, 1000),
    bankDetails: (invoice.bankDetails || '').slice(0, 1000),
    notes: (invoice.notes || '').slice(0, 1500),
    terms: (invoice.terms || '').slice(0, 1500),
    signatureName: (invoice.signatureName || '').slice(0, 120),
    paidAt: (invoice.paidAt || '').slice(0, 40),
    updatedAt: serverTimestamp(),
  });

  try {
    await setDoc(doc(db, 'sharedInvoices', shareId), snapshot);
    if (!invoice.shareId) {
      await updateDoc(doc(db, 'invoices', invoice.id), {
        shareId,
        updatedAt: serverTimestamp(),
      });
    }
    return shareId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `sharedInvoices/${shareId}`);
  }
}

export async function getSharedInvoice(shareId: string): Promise<Invoice | null> {
  try {
    const snap = await getDoc(doc(db, 'sharedInvoices', shareId));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      id: data.invoiceId || shareId,
      ownerId: data.ownerId,
      businessId: '',
      invoiceNumber: data.invoiceNumber,
      invoiceNumberKey: '',
      status: data.status,
      currency: data.currency,
      issueDate: data.issueDate,
      dueDate: data.dueDate,
      paymentTerms: data.paymentTerms,
      poNumber: data.poNumber,
      businessSnapshot: data.businessSnapshot || { name: '' },
      customerSnapshot: data.customerSnapshot || { name: '' },
      items: data.items || [],
      templateId: data.templateId || 'modern-business',
      accentColor: data.accentColor || '#2563EB',
      fontFamily: data.fontFamily || 'jakarta',
      visibility: data.visibility,
      subtotal: data.subtotal || 0,
      discountTotal: data.discountTotal || 0,
      taxTotal: data.taxTotal || 0,
      grandTotal: data.grandTotal || 0,
      paymentMethod: data.paymentMethod || 'bank_transfer',
      paymentInstructions: data.paymentInstructions,
      bankDetails: data.bankDetails,
      notes: data.notes,
      terms: data.terms,
      signatureName: data.signatureName,
      paidAt: data.paidAt,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `sharedInvoices/${shareId}`);
  }
}

// Expenses
export async function listExpenses(uid: string): Promise<Expense[]> {
  try {
    const q = query(
      collection(db, 'expenses'),
      where('ownerId', '==', uid),
      limit(200)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Expense, 'id'>) }))
      .sort((a, b) => (b.expenseDate || '').localeCompare(a.expenseDate || ''));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'expenses');
  }
}

export async function saveExpense(
  uid: string,
  input: Omit<Expense, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<Expense> {
  const id = existingId || generateId('exp');
  const ref = doc(db, 'expenses', id);
  const payload = stripUndefined({
    ownerId: uid,
    businessId: (input.businessId || '').slice(0, 128),
    title: input.title.trim().slice(0, 140),
    category: input.category.trim().slice(0, 60),
    vendor: (input.vendor || '').slice(0, 120),
    amount: Math.max(0, Number(input.amount) || 0),
    currency: input.currency,
    expenseDate: input.expenseDate.slice(0, 20),
    notes: (input.notes || '').slice(0, 600),
  });

  try {
    if (existingId) {
      const { ownerId: _ignored, ...updateFields } = payload;
      await updateDoc(ref, { ...updateFields, updatedAt: serverTimestamp() });
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return { id, ...(payload as Omit<Expense, 'id'>) };
  } catch (err) {
    handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, `expenses/${id}`);
  }
}

export async function deleteExpense(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'expenses', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `expenses/${id}`);
  }
}

// Templates Catalog
export async function listTemplateSettings(): Promise<TemplateDefinition[]> {
  try {
    const q = query(collection(db, 'templates'), limit(50));
    const snap = await getDocs(q);
    if (snap.empty) return INVOICE_TEMPLATES;
    const overrides = new Map<string, Partial<TemplateDefinition>>();
    snap.docs.forEach((d) => {
      overrides.set(d.id, d.data() as Partial<TemplateDefinition>);
    });
    return INVOICE_TEMPLATES.map((tpl) => {
      const ov = overrides.get(tpl.id);
      if (!ov) return tpl;
      return {
        ...tpl,
        name: ov.name || tpl.name,
        tier: ov.tier || tpl.tier,
        enabled: typeof ov.enabled === 'boolean' ? ov.enabled : tpl.enabled,
        description: ov.description || tpl.description,
        sortOrder: typeof ov.sortOrder === 'number' ? ov.sortOrder : tpl.sortOrder,
      };
    }).sort((a, b) => a.sortOrder - b.sortOrder);
  } catch {
    return INVOICE_TEMPLATES;
  }
}

export async function adminSaveTemplateSetting(tpl: TemplateDefinition): Promise<void> {
  try {
    await setDoc(doc(db, 'templates', tpl.id), {
      id: tpl.id,
      name: tpl.name.slice(0, 80),
      tier: tpl.tier,
      enabled: tpl.enabled,
      description: (tpl.description || '').slice(0, 240),
      sortOrder: tpl.sortOrder,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `templates/${tpl.id}`);
  }
}

// Support Requests
export async function listUserSupportRequests(uid: string): Promise<SupportRequest[]> {
  try {
    const q = query(
      collection(db, 'supportRequests'),
      where('ownerId', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SupportRequest, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'supportRequests');
  }
}

export async function createSupportRequest(
  uid: string,
  userEmail: string,
  input: {
    subject: string;
    message: string;
    category: SupportRequest['category'];
  }
): Promise<SupportRequest> {
  const id = generateId('sup');
  const payload = {
    ownerId: uid,
    userEmail: userEmail.slice(0, 200),
    subject: input.subject.trim().slice(0, 160),
    message: input.message.trim().slice(0, 2000),
    category: input.category,
    status: 'open' as const,
  };
  try {
    await setDoc(doc(db, 'supportRequests', id), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logActivity(uid, userEmail, 'support.created', `Submitted ${input.category} request: ${payload.subject}`);
    return { id, ...payload };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `supportRequests/${id}`);
  }
}

// Admin APIs
export async function adminListUsers(): Promise<UserProfile[]> {
  try {
    const q = query(collection(db, 'users'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users');
  }
}

export async function adminUpdateUser(
  uid: string,
  updates: Partial<Pick<UserProfile, 'role' | 'plan' | 'status'>>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function adminListAllInvoices(): Promise<Invoice[]> {
  try {
    const q = query(collection(db, 'invoices'), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Invoice, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'invoices');
  }
}

export async function adminListSupportRequests(): Promise<SupportRequest[]> {
  try {
    const q = query(collection(db, 'supportRequests'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SupportRequest, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'supportRequests');
  }
}

export async function adminUpdateSupportStatus(
  id: string,
  status: SupportRequest['status']
): Promise<void> {
  try {
    await updateDoc(doc(db, 'supportRequests', id), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `supportRequests/${id}`);
  }
}

export async function adminListActivityLogs(): Promise<ActivityLog[]> {
  try {
    const q = query(
      collection(db, 'activityLogs'),
      orderBy('createdAt', 'desc'),
      limit(60)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ActivityLog, 'id'>) }));
  } catch {
    const fallbackQ = query(collection(db, 'activityLogs'), limit(60));
    const snap = await getDocs(fallbackQ);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ActivityLog, 'id'>) }));
  }
}

export function getPlanLabel(plan: UserPlan): string {
  return plan === 'business' ? 'Business' : plan === 'pro' ? 'Pro' : 'Free';
}
