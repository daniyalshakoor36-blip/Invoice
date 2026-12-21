import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  CreditCard,
  FilePlus2,
  FileText,
  LayoutDashboard,
  LayoutTemplate,
  LifeBuoy,
  LogOut,
  Menu,
  Moon,
  Settings,
  Shield,
  Sun,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ToastProvider, useToast } from './components/Toast';
import { LandingPage } from './components/LandingPage';
import { AuthView } from './components/AuthView';
import { DashboardView } from './components/DashboardView';
import { InvoiceEditorView } from './components/InvoiceEditorView';
import { InvoicesListView } from './components/InvoicesListView';
import { CustomersView } from './components/CustomersView';
import { ExpensesView } from './components/ExpensesView';
import { ReportsView } from './components/ReportsView';
import { SettingsView } from './components/SettingsView';
import { SupportPricingView } from './components/SupportPricingView';
import { AdminPanelView } from './components/AdminPanelView';
import { ShareModal } from './components/ShareModal';
import { SharedInvoiceView } from './components/SharedInvoiceView';
import { InvoicePreview } from './components/InvoicePreview';
import {
  AppView,
  BusinessProfile,
  Customer,
  Expense,
  Invoice,
  InvoiceTemplateId,
  SupportRequest,
  TemplateDefinition,
  UserProfile,
} from './types';
import {
  createSupportRequest,
  deleteBusiness,
  deleteCustomer,
  deleteExpense,
  deleteInvoice,
  listBusinesses,
  listCustomers,
  listExpenses,
  listInvoices,
  listTemplateSettings,
  listUserSupportRequests,
  saveBusiness,
  saveCustomer,
  saveExpense,
  saveInvoice,
  updateInvoiceStatus,
  updateUserSettings,
} from './lib/firestoreService';
import { downloadElementAsA4Pdf } from './lib/pdf';
import { formatFirestoreUserMessage } from './lib/firebase';
import { DEFAULT_VISIBILITY, INVOICE_TEMPLATES } from './lib/constants';
import { makeInvoiceNumber, todayIso, addDaysIso } from './lib/calculations';

function AppShell() {
  const { user, profile, authReady, isAdmin, logout, setProfileState } = useAuth();
  const { notify } = useToast();

  // Check for public share view query param
  const [sharedId, setSharedId] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('share');
  });

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    return localStorage.getItem('invoicely_theme') === 'dark';
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem('invoicely_theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  const [view, setView] = useState<AppView>('landing');
  const [authMode, setAuthMode] = useState<'login' | 'signup' | 'forgot'>('login');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Domain state
  const [dataLoading, setDataLoading] = useState(false);
  const [savingInvoice, setSavingInvoice] = useState(false);
  const [businesses, setBusinesses] = useState<BusinessProfile[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [supportRequests, setSupportRequests] = useState<SupportRequest[]>([]);
  const [templates, setTemplates] = useState<TemplateDefinition[]>(INVOICE_TEMPLATES);

  const [editingInvoice, setEditingInvoice] = useState<Invoice | null>(null);
  const [editorTemplateId, setEditorTemplateId] = useState<InvoiceTemplateId | undefined>();
  const [shareInvoice, setShareInvoice] = useState<Invoice | null>(null);
  const [adminToken, setAdminToken] = useState<string | null>(null);

  // Off-screen invoice for one-click PDF export from tables
  const [pdfTarget, setPdfTarget] = useState<Invoice | null>(null);
  const pdfRef = useRef<HTMLDivElement | null>(null);

  const refreshTemplates = useCallback(async () => {
    const list = await listTemplateSettings();
    setTemplates(list);
  }, []);

  useEffect(() => {
    refreshTemplates();
  }, [refreshTemplates]);

  const loadWorkspaceData = useCallback(async (uid: string, email?: string | null, displayName?: string | null) => {
    setDataLoading(true);
    try {
      const [bizList, custList, invList, expList, supList] = await Promise.all([
        listBusinesses(uid),
        listCustomers(uid),
        listInvoices(uid),
        listExpenses(uid),
        listUserSupportRequests(uid),
      ]);

      let nextBusinesses = bizList;
      if (nextBusinesses.length === 0) {
        const starter = await saveBusiness(uid, {
          name: displayName ? `${displayName}'s Business` : 'My Business',
          email: email || '',
          address: '',
          phone: '',
          website: '',
          taxNumber: '',
          logoDataUrl: '',
          defaultCurrency: 'USD',
          invoicePrefix: 'INV',
          nextSequence: 1,
          defaultPaymentTerms: 'Net 15',
          defaultNotes: 'Thank you for your business. Please remit payment by the due date.',
          bankDetails: '',
        });
        nextBusinesses = [starter];
      }

      setBusinesses(nextBusinesses);
      setCustomers(custList);
      setInvoices(invList);
      setExpenses(expList);
      setSupportRequests(supList);
    } catch (err) {
      notify(formatFirestoreUserMessage(err), 'error');
    } finally {
      setDataLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    if (!authReady) return;
    if (user && user.emailVerified) {
      loadWorkspaceData(user.uid, user.email, user.displayName);
      if (view === 'auth') {
        setView('dashboard');
      }
    } else {
      setBusinesses([]);
      setCustomers([]);
      setInvoices([]);
      setExpenses([]);
      setSupportRequests([]);
    }
  }, [authReady, user?.uid, user?.emailVerified]);

  const activeBusiness = useMemo(() => {
    if (!businesses.length) return null;
    if (profile?.activeBusinessId) {
      const found = businesses.find((b) => b.id === profile.activeBusinessId);
      if (found) return found;
    }
    return businesses[0];
  }, [businesses, profile?.activeBusinessId]);

  const defaultCurrency = profile?.defaultCurrency || activeBusiness?.defaultCurrency || 'USD';

  // Trigger off-screen PDF generation when pdfTarget changes
  useEffect(() => {
    if (!pdfTarget || !pdfRef.current) return;
    const timer = window.setTimeout(async () => {
      if (!pdfRef.current) return;
      try {
        await downloadElementAsA4Pdf(pdfRef.current, `${pdfTarget.invoiceNumber}.pdf`);
        notify(`Downloaded ${pdfTarget.invoiceNumber}.pdf`, 'success');
      } catch {
        notify('PDF export failed. Please open the invoice and try Print → Save as PDF.', 'error');
      } finally {
        setPdfTarget(null);
      }
    }, 180);
    return () => window.clearTimeout(timer);
  }, [pdfTarget, notify]);

  // Handlers
  const openNewInvoice = (tplId?: InvoiceTemplateId) => {
    setEditingInvoice(null);
    setEditorTemplateId(tplId);
    setView('editor');
    setMobileNavOpen(false);
  };

  const openEditInvoice = (inv: Invoice) => {
    setEditingInvoice(inv);
    setEditorTemplateId(undefined);
    setView('editor');
    setMobileNavOpen(false);
  };

  const handleSaveInvoice = async (
    payload: Omit<Invoice, 'id' | 'ownerId' | 'invoiceNumberKey' | 'createdAt' | 'updatedAt'>,
    existing?: Invoice | null
  ): Promise<Invoice | null> => {
    if (!user || !user.emailVerified) {
      setAuthMode('login');
      setView('auth');
      return null;
    }
    setSavingInvoice(true);
    try {
      let businessId = payload.businessId;
      if (!businesses.some((b) => b.id === businessId)) {
        if (activeBusiness) {
          businessId = activeBusiness.id;
        } else {
          const createdBiz = await saveBusiness(user.uid, {
            name: payload.businessSnapshot.name || 'My Business',
            email: payload.businessSnapshot.email || user.email || '',
            address: payload.businessSnapshot.address || '',
            phone: payload.businessSnapshot.phone || '',
            website: payload.businessSnapshot.website || '',
            taxNumber: payload.businessSnapshot.taxNumber || '',
            logoDataUrl: payload.businessSnapshot.logoDataUrl || '',
            defaultCurrency: payload.currency,
            invoicePrefix: 'INV',
            nextSequence: 1,
            defaultPaymentTerms: 'Net 15',
            defaultNotes: payload.notes || '',
            bankDetails: payload.bankDetails || '',
          });
          setBusinesses([createdBiz]);
          businessId = createdBiz.id;
        }
      }

      const saved = await saveInvoice(
        user.uid,
        user.email || undefined,
        { ...payload, businessId },
        existing
      );

      setInvoices((prev) => {
        const exists = prev.some((i) => i.id === saved.id);
        return exists ? prev.map((i) => (i.id === saved.id ? saved : i)) : [saved, ...prev];
      });

      if (!existing) {
        const refreshedBiz = await listBusinesses(user.uid);
        setBusinesses(refreshedBiz);
      }

      notify(existing ? 'Invoice updated.' : 'Invoice saved to cloud.', 'success');
      return saved;
    } catch (err) {
      notify(formatFirestoreUserMessage(err), 'error');
      return null;
    } finally {
      setSavingInvoice(false);
    }
  };

  const handleDuplicateInvoice = (inv: Invoice) => {
    const seq = activeBusiness?.nextSequence || invoices.length + 1;
    const prefix = activeBusiness?.invoicePrefix || 'INV';
    const copy: Invoice = {
      ...inv,
      id: `draft_copy_${Date.now()}`,
      invoiceNumber: makeInvoiceNumber(prefix, seq),
      invoiceNumberKey: '',
      status: 'draft',
      issueDate: todayIso(),
      dueDate: addDaysIso(todayIso(), 15),
      shareId: '',
      paidAt: '',
    };
    setEditorTemplateId(copy.templateId);
    setEditingInvoice(copy);
    setView('editor');
    notify('Duplicated invoice ready to customize and save.', 'info');
  };

  const handleDeleteInvoice = async (inv: Invoice) => {
    if (!window.confirm(`Delete invoice ${inv.invoiceNumber}? This cannot be undone.`)) return;
    try {
      await deleteInvoice(inv);
      setInvoices((prev) => prev.filter((i) => i.id !== inv.id));
      notify('Invoice deleted.', 'success');
    } catch (err) {
      notify(formatFirestoreUserMessage(err), 'error');
    }
  };

  const handleChangeStatus = async (inv: Invoice, status: Invoice['status']) => {
    if (!user) return;
    try {
      await updateInvoiceStatus(user.uid, user.email || undefined, inv, status);
      setInvoices((prev) =>
        prev.map((i) =>
          i.id === inv.id ? { ...i, status, paidAt: status === 'paid' ? todayIso() : '' } : i
        )
      );
      notify(`Invoice ${inv.invoiceNumber} marked as ${status}.`, 'success');
    } catch (err) {
      notify(formatFirestoreUserMessage(err), 'error');
    }
  };

  const handleSaveCustomer = async (
    data: Omit<Customer, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => {
    if (!user) return;
    try {
      const saved = await saveCustomer(user.uid, data, existingId);
      setCustomers((prev) =>
        existingId
          ? prev.map((c) => (c.id === saved.id ? saved : c))
          : [...prev, saved].sort((a, b) => a.name.localeCompare(b.name))
      );
      notify(existingId ? 'Customer updated.' : 'Customer added.', 'success');
    } catch (err) {
      notify(formatFirestoreUserMessage(err), 'error');
    }
  };

  const handleDeleteCustomer = async (id: string) => {
    if (!window.confirm('Delete this customer record?')) return;
    try {
      await deleteCustomer(id);
      setCustomers((prev) => prev.filter((c) => c.id !== id));
      notify('Customer deleted.', 'success');
    } catch (err) {
      notify(formatFirestoreUserMessage(err), 'error');
    }
  };

  const handleSaveExpense = async (
    data: Omit<Expense, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => {
    if (!user) return;
    try {
      const saved = await saveExpense(user.uid, data, existingId);
      setExpenses((prev) =>
        existingId ? prev.map((e) => (e.id === saved.id ? saved : e)) : [saved, ...prev]
      );
      notify(existingId ? 'Expense updated.' : 'Expense logged.', 'success');
    } catch (err) {
      notify(formatFirestoreUserMessage(err), 'error');
    }
  };

  const handleDeleteExpense = async (id: string) => {
    if (!window.confirm('Delete this expense entry?')) return;
    try {
      await deleteExpense(id);
      setExpenses((prev) => prev.filter((e) => e.id !== id));
      notify('Expense deleted.', 'success');
    } catch (err) {
      notify(formatFirestoreUserMessage(err), 'error');
    }
  };

  const handleUpdateProfile = async (updates: Partial<UserProfile>) => {
    if (!user || !profile) return;
    try {
      await updateUserSettings(user.uid, updates);
      setProfileState({ ...profile, ...updates });
      notify('Preferences saved.', 'success');
    } catch (err) {
      notify(formatFirestoreUserMessage(err), 'error');
    }
  };

  const handleSaveBusiness = async (
    data: Omit<BusinessProfile, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => {
    if (!user) return;
    try {
      const saved = await saveBusiness(user.uid, data, existingId);
      setBusinesses((prev) =>
        existingId ? prev.map((b) => (b.id === saved.id ? saved : b)) : [...prev, saved]
      );
      notify(existingId ? 'Business profile updated.' : 'Business profile added.', 'success');
    } catch (err) {
      notify(formatFirestoreUserMessage(err), 'error');
    }
  };

  const handleDeleteBusiness = async (id: string) => {
    if (businesses.length <= 1) return;
    if (!window.confirm('Delete this business profile?')) return;
    try {
      await deleteBusiness(id);
      setBusinesses((prev) => prev.filter((b) => b.id !== id));
      notify('Business profile deleted.', 'success');
    } catch (err) {
      notify(formatFirestoreUserMessage(err), 'error');
    }
  };

  const handleSubmitSupport = async (input: {
    subject: string;
    message: string;
    category: SupportRequest['category'];
  }) => {
    if (!user) return;
    try {
      const created = await createSupportRequest(user.uid, user.email || '', input);
      setSupportRequests((prev) => [created, ...prev]);
      notify('Request submitted. Our team will review it shortly.', 'success');
    } catch (err) {
      notify(formatFirestoreUserMessage(err), 'error');
    }
  };

  // Public Share View bypasses auth & shell
  if (sharedId) {
    return (
      <SharedInvoiceView
        shareId={sharedId}
        onHome={() => {
          window.history.replaceState({}, '', window.location.pathname);
          setSharedId(null);
          setView('landing');
        }}
      />
    );
  }

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-sm text-slate-500">
        Loading Invoicely Pro...
      </div>
    );
  }

  if (view === 'landing') {
    return (
      <LandingPage
        darkMode={darkMode}
        onToggleDark={() => setDarkMode((d) => !d)}
        isSignedIn={Boolean(user && user.emailVerified)}
        onOpenDashboard={() => setView('dashboard')}
        onStartInvoice={(tplId) => openNewInvoice(tplId)}
        onOpenAuth={(mode = 'login') => {
          setAuthMode(mode);
          setView('auth');
        }}
      />
    );
  }

  if (view === 'auth') {
    return (
      <AuthView
        initialMode={authMode}
        onBack={() => setView('landing')}
        onSuccess={() => setView('dashboard')}
      />
    );
  }

  // Allow guest access directly into the Invoice Editor so "Create Free Invoice" works immediately!
  const isSignedInVerified = Boolean(user && user.emailVerified);
  if (!isSignedInVerified && view === 'editor') {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
        <header className="no-print sticky top-0 z-30 bg-white/95 dark:bg-slate-950/95 backdrop-blur border-b border-slate-200 dark:border-slate-800">
          <div className="max-w-[1440px] mx-auto px-5 h-14 flex items-center justify-between gap-4">
            <button
              onClick={() => setView('landing')}
              className="text-base font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
            >
              Invoicely Pro
            </button>
            <div className="flex items-center gap-3">
              <button
                onClick={() => setDarkMode((d) => !d)}
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label="Toggle theme"
              >
                {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
              <button
                onClick={() => {
                  setAuthMode('login');
                  setView('auth');
                }}
                className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap shrink-0"
              >
                Sign in to Save
              </button>
            </div>
          </div>
        </header>
        <main className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6">
          <InvoiceEditorView
            initialInvoice={editingInvoice}
            initialTemplateId={editorTemplateId}
            businesses={[]}
            activeBusiness={null}
            customers={[]}
            templates={templates}
            isSignedIn={false}
            defaultCurrency="USD"
            saving={false}
            onSave={handleSaveInvoice}
            onShare={(inv) => setShareInvoice(inv)}
            onBack={() => setView('landing')}
            onRequireAuth={() => {
              setAuthMode('signup');
              setView('auth');
            }}
          />
        </main>
        {shareInvoice && (
          <ShareModal
            open={Boolean(shareInvoice)}
            onClose={() => setShareInvoice(null)}
            invoice={shareInvoice}
          />
        )}
      </div>
    );
  }

  // Gate all other workspace pages on verified login
  if (!isSignedInVerified) {
    return (
      <AuthView
        initialMode="login"
        onBack={() => setView('landing')}
        onSuccess={() => setView('dashboard')}
      />
    );
  }

  const navItems: { id: AppView; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'invoices', label: 'Invoices', icon: FileText },
    { id: 'editor', label: 'Create Invoice', icon: FilePlus2 },
    { id: 'customers', label: 'Customers', icon: Users },
    { id: 'templates', label: 'Templates', icon: LayoutTemplate },
    { id: 'expenses', label: 'Expenses', icon: Wallet },
    { id: 'reports', label: 'Reports', icon: BarChart3 },
    { id: 'settings', label: 'Settings', icon: Settings },
    { id: 'pricing', label: 'Plans', icon: CreditCard },
    { id: 'support', label: 'Support', icon: LifeBuoy },
  ];

  if (isAdmin) {
    navItems.push({ id: 'admin', label: 'Admin Panel', icon: Shield });
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex flex-col w-60 shrink-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 sticky top-0 h-screen">
        <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
          <button
            onClick={() => setView('landing')}
            className="text-base font-bold tracking-tight text-slate-900 dark:text-white"
          >
            Invoicely Pro
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const active = view === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  if (item.id === 'editor') {
                    openNewInvoice();
                  } else {
                    setView(item.id);
                  }
                }}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <item.icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
          <div className="px-3 py-2 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                {profile?.displayName || user?.displayName || 'Account'}
              </div>
              <div className="text-[11px] text-slate-500 capitalize truncate">
                {profile?.plan || 'free'} plan
              </div>
            </div>
            <button
              onClick={() => setDarkMode((d) => !d)}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Toggle theme"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
          <button
            onClick={async () => {
              setAdminToken(null);
              await logout();
              setView('landing');
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="no-print lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="relative w-64 max-w-[80vw] bg-white dark:bg-slate-900 h-full flex flex-col border-r border-slate-200 dark:border-slate-800">
            <div className="h-14 px-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
              <span className="font-bold text-slate-900 dark:text-white">Invoicely Pro</span>
              <button onClick={() => setMobileNavOpen(false)} className="p-1.5 text-slate-500">
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  onClick={() => {
                    if (item.id === 'editor') openNewInvoice();
                    else {
                      setView(item.id);
                      setMobileNavOpen(false);
                    }
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium ${
                    view === item.id
                      ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <item.icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </button>
              ))}
            </nav>
            <div className="p-3 border-t border-slate-200 dark:border-slate-800">
              <button
                onClick={async () => {
                  setAdminToken(null);
                  await logout();
                  setView('landing');
                  setMobileNavOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-rose-600"
              >
                <LogOut className="w-4 h-4" />
                Sign out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="no-print lg:hidden sticky top-0 z-30 h-14 px-4 flex items-center justify-between bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800">
          <button
            onClick={() => setMobileNavOpen(true)}
            className="p-2 -ml-2 text-slate-600 dark:text-slate-300"
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <span className="font-bold text-sm text-slate-900 dark:text-white">Invoicely Pro</span>
          <button
            onClick={() => setDarkMode((d) => !d)}
            className="p-2 text-slate-500"
            aria-label="Toggle theme"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {view === 'dashboard' && (
            <DashboardView
              invoices={invoices}
              defaultCurrency={defaultCurrency}
              loading={dataLoading}
              onCreateInvoice={() => openNewInvoice()}
              onEditInvoice={openEditInvoice}
              onChangeStatus={handleChangeStatus}
              onDeleteInvoice={handleDeleteInvoice}
              onViewAllInvoices={() => setView('invoices')}
              onDownloadPdf={(inv) => setPdfTarget(inv)}
            />
          )}

          {view === 'invoices' && (
            <InvoicesListView
              invoices={invoices}
              onCreateInvoice={() => openNewInvoice()}
              onEditInvoice={openEditInvoice}
              onDuplicateInvoice={handleDuplicateInvoice}
              onDeleteInvoice={handleDeleteInvoice}
              onChangeStatus={handleChangeStatus}
              onDownloadPdf={(inv) => setPdfTarget(inv)}
              onShareInvoice={(inv) => setShareInvoice(inv)}
            />
          )}

          {view === 'editor' && (
            <InvoiceEditorView
              initialInvoice={editingInvoice}
              initialTemplateId={editorTemplateId}
              businesses={businesses}
              activeBusiness={activeBusiness}
              customers={customers}
              templates={templates}
              isSignedIn={true}
              defaultCurrency={defaultCurrency}
              saving={savingInvoice}
              onSave={handleSaveInvoice}
              onShare={(inv) => setShareInvoice(inv)}
              onBack={() => setView('invoices')}
              onRequireAuth={() => setView('auth')}
            />
          )}

          {view === 'customers' && (
            <CustomersView
              customers={customers}
              invoices={invoices}
              defaultCurrency={defaultCurrency}
              onSaveCustomer={handleSaveCustomer}
              onDeleteCustomer={handleDeleteCustomer}
              onEditInvoice={openEditInvoice}
            />
          )}

          {view === 'templates' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  Invoice Templates
                </h1>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
                  Pick any of our 10 A4 templates to start a new customized invoice.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-5">
                {templates
                  .filter((t) => t.enabled)
                  .map((tpl) => {
                    const sample: Invoice = {
                      id: 'tpl_preview',
                      ownerId: 'p',
                      businessId: 'b',
                      invoiceNumber: 'INV-0042',
                      invoiceNumberKey: 'k',
                      status: 'unpaid',
                      currency: defaultCurrency,
                      issueDate: todayIso(),
                      dueDate: addDaysIso(todayIso(), 15),
                      businessSnapshot: {
                        name: activeBusiness?.name || 'Your Business',
                        address: activeBusiness?.address || '440 Market Street\nSan Francisco, CA',
                        email: activeBusiness?.email || user?.email || 'billing@company.com',
                        logoDataUrl: activeBusiness?.logoDataUrl || '',
                      },
                      customerSnapshot: {
                        name: 'Client Name',
                        companyName: 'Acme Corp',
                        billingAddress: 'London, UK',
                      },
                      items: [
                        {
                          id: 'i1',
                          name: 'Consulting Services',
                          description: 'Strategy & delivery',
                          quantity: 10,
                          unitPrice: 150,
                          discountPercent: 0,
                          taxPercent: 10,
                        },
                      ],
                      templateId: tpl.id,
                      accentColor: tpl.defaultAccent,
                      fontFamily: 'jakarta',
                      visibility: DEFAULT_VISIBILITY,
                      subtotal: 1500,
                      discountTotal: 0,
                      taxTotal: 150,
                      grandTotal: 1650,
                      paymentMethod: 'bank_transfer',
                      notes: 'Thank you for your business.',
                    };
                    return (
                      <button
                        key={tpl.id}
                        onClick={() => openNewInvoice(tpl.id)}
                        className="group text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden hover:border-blue-500 transition-colors"
                      >
                        <div className="relative w-full aspect-[210/297] bg-white overflow-hidden border-b border-slate-200 dark:border-slate-800">
                          <div
                            className="origin-top-left pointer-events-none select-none"
                            style={{ transform: 'scale(0.26)', width: '794px', height: '1123px' }}
                          >
                            <InvoicePreview invoice={sample} />
                          </div>
                        </div>
                        <div className="p-3.5">
                          <div className="text-sm font-semibold text-slate-900 dark:text-white group-hover:text-blue-600">
                            {tpl.name}
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5 capitalize">{tpl.tier} tier</div>
                        </div>
                      </button>
                    );
                  })}
              </div>
            </div>
          )}

          {view === 'expenses' && (
            <ExpensesView
              expenses={expenses}
              defaultCurrency={defaultCurrency}
              onSaveExpense={handleSaveExpense}
              onDeleteExpense={handleDeleteExpense}
            />
          )}

          {view === 'reports' && (
            <ReportsView
              invoices={invoices}
              expenses={expenses}
              defaultCurrency={defaultCurrency}
            />
          )}

          {view === 'settings' && profile && (
            <SettingsView
              profile={profile}
              businesses={businesses}
              activeBusiness={activeBusiness}
              onUpdateProfile={handleUpdateProfile}
              onSaveBusiness={handleSaveBusiness}
              onDeleteBusiness={handleDeleteBusiness}
              onSelectActiveBusiness={async (id) => {
                await handleUpdateProfile({ activeBusinessId: id });
              }}
            />
          )}

          {(view === 'pricing' || view === 'support') && (
            <SupportPricingView
              mode={view}
              currentPlan={profile?.plan || 'free'}
              requests={supportRequests}
              onSubmitRequest={handleSubmitSupport}
            />
          )}

          {view === 'admin' && isAdmin && (
            <AdminPanelView
              templates={templates}
              onTemplatesChanged={refreshTemplates}
              adminToken={adminToken}
              onAdminTokenChange={setAdminToken}
            />
          )}
        </main>
      </div>

      {/* Share Modal */}
      {shareInvoice && (
        <ShareModal
          open={Boolean(shareInvoice)}
          onClose={() => setShareInvoice(null)}
          invoice={shareInvoice}
          ownerUid={user?.uid}
          onShareIdCreated={(shareId) => {
            setInvoices((prev) =>
              prev.map((i) => (i.id === shareInvoice.id ? { ...i, shareId } : i))
            );
            setShareInvoice((prev) => (prev ? { ...prev, shareId } : null));
          }}
        />
      )}

      {/* Off-screen PDF export container */}
      {pdfTarget && (
        <div
          aria-hidden="true"
          style={{
            position: 'fixed',
            left: '-10000px',
            top: 0,
            width: '794px',
            pointerEvents: 'none',
            zIndex: -1,
          }}
        >
          <InvoicePreview invoice={pdfTarget} innerRef={pdfRef} />
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AuthProvider>
          <AppShell />
        </AuthProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}
