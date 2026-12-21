import React, { useEffect, useState } from 'react';
import { Lock, RefreshCw, Shield, Unlock } from 'lucide-react';
import {
  ActivityLog,
  Invoice,
  SupportRequest,
  TemplateDefinition,
  UserPlan,
  UserProfile,
} from '../types';
import {
  adminListActivityLogs,
  adminListAllInvoices,
  adminListSupportRequests,
  adminListUsers,
  adminSaveTemplateSetting,
  adminUpdateSupportStatus,
  adminUpdateUser,
} from '../lib/firestoreService';
import { apiUrl } from '../lib/api';
import { useToast } from './Toast';

interface AdminPanelViewProps {
  templates: TemplateDefinition[];
  onTemplatesChanged: () => Promise<void>;
  adminToken: string | null;
  onAdminTokenChange: (token: string | null) => void;
}

interface ApiResult<T = Record<string, unknown>> {
  ok: boolean;
  status: number;
  data: T | null;
  error: string | null;
}

function extractApiError(parsed: unknown, url: string, status: number): string {
  if (parsed && typeof parsed === 'object') {
    const obj = parsed as Record<string, unknown>;
    if (typeof obj.error === 'string' && obj.error.trim()) {
      return obj.error.trim();
    }
    if (obj.error && typeof obj.error === 'object') {
      const nested = (obj.error as Record<string, unknown>).message;
      if (typeof nested === 'string' && nested.trim()) {
        return nested.trim();
      }
    }
    if (typeof obj.message === 'string' && obj.message.trim()) {
      return obj.message.trim();
    }
    if (typeof obj.detail === 'string' && obj.detail.trim()) {
      return obj.detail.trim();
    }
  }
  return `Endpoint ${url} returned HTTP ${status}. Ensure the latest backend server is deployed and running.`;
}

async function safeJsonRequest<T = Record<string, unknown>>(
  url: string,
  init?: RequestInit
): Promise<ApiResult<T>> {
  const targetUrl = apiUrl(url);
  let res: Response;
  try {
    res = await fetch(targetUrl, {
      ...init,
      cache: 'no-store',
      headers: {
        Accept: 'application/json',
        ...(init?.headers || {}),
      },
    });
  } catch (err) {
    const detail = err instanceof Error && err.message ? ` (${err.message})` : '';
    return {
      ok: false,
      status: 0,
      data: null,
      error: `Unable to reach the server API at ${targetUrl}${detail}. Please check that the backend server is running and try again.`,
    };
  }

  const contentType = res.headers.get('content-type') || '';
  const text = await res.text();
  let parsed: T | null = null;

  if (text && (contentType.includes('application/json') || text.trim().startsWith('{'))) {
    try {
      parsed = JSON.parse(text) as T;
    } catch {
      parsed = null;
    }
  }

  if (!parsed) {
    if (contentType.includes('text/html') || text.trim().startsWith('<!doctype') || text.trim().startsWith('<html')) {
      return {
        ok: false,
        status: res.status,
        data: null,
        error: `Admin API endpoint (${targetUrl}) returned HTML instead of JSON (HTTP ${res.status}). Ensure the Node.js server is deployed and running.`,
      };
    }
    return {
      ok: false,
      status: res.status,
      data: null,
      error: `Unexpected server response from ${targetUrl} (HTTP ${res.status}). Please try again.`,
    };
  }

  return {
    ok: res.ok,
    status: res.status,
    data: parsed,
    error: !res.ok ? extractApiError(parsed, targetUrl, res.status) : null,
  };
}

export function AdminPanelView({
  templates,
  onTemplatesChanged,
  adminToken,
  onAdminTokenChange,
}: AdminPanelViewProps) {
  const { notify } = useToast();
  const [gateLoading, setGateLoading] = useState(true);
  const [statusError, setStatusError] = useState('');
  const [configured, setConfigured] = useState<boolean>(false);
  const [passcodeSource, setPasscodeSource] = useState<'env' | 'claimed' | 'none'>('none');
  const [unlocked, setUnlocked] = useState<boolean>(false);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authError, setAuthError] = useState('');

  const [tab, setTab] = useState<'overview' | 'users' | 'templates' | 'support' | 'logs'>('overview');
  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [requests, setRequests] = useState<SupportRequest[]>([]);
  const [logs, setLogs] = useState<ActivityLog[]>([]);

  const checkStatus = async () => {
    setGateLoading(true);
    setStatusError('');
    const result = await safeJsonRequest<{
      configured?: boolean;
      source?: 'env' | 'claimed' | 'none';
      unlocked?: boolean;
    }>('/api/admin/status', {
      headers: adminToken ? { Authorization: `Bearer ${adminToken}` } : {},
    });

    if (!result.ok || !result.data) {
      setStatusError(result.error || 'Unable to verify admin security status.');
      setGateLoading(false);
      return;
    }

    setConfigured(Boolean(result.data.configured));
    setPasscodeSource(result.data.source || (result.data.configured ? 'env' : 'none'));
    setUnlocked(Boolean(result.data.unlocked));
    if (!result.data.unlocked && adminToken) {
      onAdminTokenChange(null);
    }
    setGateLoading(false);
  };

  useEffect(() => {
    checkStatus();
    // Run on initial mount only; claim/unlock/lock update local state directly
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [u, inv, req, lg] = await Promise.all([
        adminListUsers(),
        adminListAllInvoices(),
        adminListSupportRequests(),
        adminListActivityLogs(),
      ]);
      setUsers(u);
      setInvoices(inv);
      setRequests(req);
      setLogs(lg);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to load admin data.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (unlocked) {
      loadAll();
    }
  }, [unlocked]);

  const handleClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    const trimmed = passcodeInput.trim();
    if (trimmed.length < 4) {
      setAuthError('Passcode must be at least 4 characters.');
      return;
    }
    if (trimmed !== confirmPasscode.trim()) {
      setAuthError('Passcodes do not match.');
      return;
    }
    setAuthSubmitting(true);
    try {
      const result = await safeJsonRequest<{ ok?: boolean; token?: string; code?: string; error?: string }>(
        '/api/admin/claim',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ passcode: trimmed }),
        }
      );

      if (result.status === 409) {
        // Server already has a passcode configured — switch to unlock form cleanly
        setPasscodeInput('');
        setConfirmPasscode('');
        setConfigured(true);
        setAuthError(result.error || 'Admin passcode is already configured. Please enter it below to unlock.');
        await checkStatus();
        return;
      }

      if (!result.ok || !result.data?.token) {
        setAuthError(result.error || 'Could not save admin passcode.');
        return;
      }

      setPasscodeInput('');
      setConfirmPasscode('');
      setConfigured(true);
      setPasscodeSource('claimed');
      setUnlocked(true);
      onAdminTokenChange(result.data.token);
      notify('Admin panel passcode saved and unlocked.', 'success');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    const trimmed = passcodeInput.trim();
    if (!trimmed) {
      setAuthError('Please enter your admin passcode.');
      return;
    }
    setAuthSubmitting(true);
    try {
      const result = await safeJsonRequest<{ ok?: boolean; token?: string; code?: string; error?: string }>(
        '/api/admin/unlock',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ passcode: trimmed }),
        }
      );

      if (result.data?.code === 'NOT_CONFIGURED') {
        setConfigured(false);
        setPasscodeSource('none');
        setAuthError('No admin passcode is set yet. Please create one now.');
        return;
      }

      if (!result.ok || !result.data?.token) {
        setAuthError(result.error || 'Incorrect passcode.');
        return;
      }

      setPasscodeInput('');
      setUnlocked(true);
      onAdminTokenChange(result.data.token);
      notify('Admin panel unlocked.', 'success');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLock = async () => {
    try {
      if (adminToken) {
        await safeJsonRequest('/api/admin/lock', {
          method: 'POST',
          headers: { Authorization: `Bearer ${adminToken}` },
        });
      }
    } finally {
      onAdminTokenChange(null);
      setUnlocked(false);
      notify('Admin panel locked.', 'info');
    }
  };

  const handleUserUpdate = async (
    uid: string,
    updates: Partial<Pick<UserProfile, 'plan' | 'role' | 'status'>>
  ) => {
    try {
      await adminUpdateUser(uid, updates);
      setUsers((prev) => prev.map((u) => (u.uid === uid ? { ...u, ...updates } : u)));
      notify('User updated.', 'success');
    } catch {
      notify('Failed to update user.', 'error');
    }
  };

  const handleToggleTemplate = async (tpl: TemplateDefinition, patch: Partial<TemplateDefinition>) => {
    try {
      await adminSaveTemplateSetting({ ...tpl, ...patch });
      await onTemplatesChanged();
      notify(`Updated template "${tpl.name}".`, 'success');
    } catch {
      notify('Failed to update template.', 'error');
    }
  };

  const handleSupportStatus = async (id: string, status: SupportRequest['status']) => {
    try {
      await adminUpdateSupportStatus(id, status);
      setRequests((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
      notify('Ticket status updated.', 'success');
    } catch {
      notify('Failed to update ticket.', 'error');
    }
  };

  if (gateLoading) {
    return (
      <div className="min-h-[320px] flex items-center justify-center text-sm text-slate-500">
        Checking admin security status...
      </div>
    );
  }

  if (statusError && !unlocked) {
    return (
      <div className="min-h-[460px] flex items-center justify-center py-8 px-4">
        <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 shadow-sm text-center">
          <div className="w-12 h-12 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto mb-5">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white mb-2">
            Unable to Connect to Admin Service
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mb-6 leading-relaxed break-words">
            {statusError}
          </p>
          <button
            onClick={checkStatus}
            className="inline-flex items-center justify-center gap-2 py-2.5 px-5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  if (!unlocked) {
    return (
      <div className="min-h-[460px] flex items-center justify-center py-8 px-4">
        <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 shadow-sm">
          <div className="w-12 h-12 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 flex items-center justify-center mb-5">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white mb-1.5">
            {configured ? 'Unlock Admin Panel' : 'Set Up Admin Passcode'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mb-6 leading-relaxed">
            {configured
              ? passcodeSource === 'env'
                ? 'Enter the ADMIN_PANEL_PASSCODE configured in your server secrets to access platform administration.'
                : 'Enter your private admin passcode to access platform administration.'
              : 'No admin passcode is set yet. Create your private passcode once to lock the Admin Panel. It is hashed securely on the server and never stored in browser storage.'}
          </p>

          {authError && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 leading-relaxed">
              {authError}
            </div>
          )}

          <form onSubmit={configured ? handleUnlock : handleClaim} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                {configured ? 'Admin Passcode' : 'New Admin Passcode'}
              </label>
              <input
                type="password"
                autoComplete="off"
                value={passcodeInput}
                onChange={(e) => setPasscodeInput(e.target.value)}
                placeholder="Enter passcode"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {!configured && (
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Confirm Passcode
                </label>
                <input
                  type="password"
                  autoComplete="off"
                  value={confirmPasscode}
                  onChange={(e) => setConfirmPasscode(e.target.value)}
                  placeholder="Re-enter passcode"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold transition-colors"
            >
              <Unlock className="w-4 h-4" />
              {authSubmitting
                ? 'Verifying...'
                : configured
                  ? 'Unlock Admin Panel'
                  : 'Save Passcode & Unlock'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const paidRevenue = invoices
    .filter((i) => i.status === 'paid')
    .reduce((acc, i) => acc + (i.grandTotal || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 flex items-center justify-center">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Admin Panel
            </h1>
            <p className="text-xs text-slate-500">
              Protected by verified account role and server-side passcode verification.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleLock}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Lock className="w-3.5 h-3.5" />
            Lock Panel
          </button>
          <button
            onClick={loadAll}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800 w-fit">
        {(['overview', 'users', 'templates', 'support', 'logs'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold capitalize transition-colors whitespace-nowrap ${
              tab === t
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Registered Users', value: String(users.length) },
            { label: 'Total Invoices', value: String(invoices.length) },
            { label: 'Paid Invoice Volume', value: `$${paidRevenue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` },
            { label: 'Open Support Requests', value: String(requests.filter((r) => r.status === 'open').length) },
          ].map((k) => (
            <div key={k.label} className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <div className="text-xs text-slate-500 mb-1.5">{k.label}</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                {k.value}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'users' && (
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 dark:bg-slate-950/60 text-xs font-medium text-slate-500 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="text-left px-5 py-3">User</th>
                <th className="text-left px-4 py-3">Plan</th>
                <th className="text-left px-4 py-3">Role</th>
                <th className="text-left px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {users.map((u) => (
                <tr key={u.uid}>
                  <td className="px-5 py-3">
                    <div className="font-semibold text-slate-900 dark:text-white">{u.displayName}</div>
                    <div className="text-xs text-slate-500">{u.email}</div>
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={u.plan}
                      onChange={(e) => handleUserUpdate(u.uid, { plan: e.target.value as UserPlan })}
                      className="text-xs px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                    >
                      <option value="free">Free</option>
                      <option value="pro">Pro</option>
                      <option value="business">Business</option>
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={u.role}
                      onChange={(e) => handleUserUpdate(u.uid, { role: e.target.value as UserProfile['role'] })}
                      className="text-xs px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                    >
                      <option value="user">User</option>
                      <option value="admin">Admin</option>
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={u.status}
                      onChange={(e) => handleUserUpdate(u.uid, { status: e.target.value as UserProfile['status'] })}
                      className="text-xs px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                    >
                      <option value="active">Active</option>
                      <option value="suspended">Suspended</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'templates' && (
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 dark:bg-slate-950/60 text-xs font-medium text-slate-500 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="text-left px-5 py-3">Template</th>
                <th className="text-left px-4 py-3">Plan Tier</th>
                <th className="text-left px-4 py-3">Enabled</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {templates.map((tpl) => (
                <tr key={tpl.id}>
                  <td className="px-5 py-3">
                    <div className="font-semibold text-slate-900 dark:text-white">{tpl.name}</div>
                    <div className="text-xs text-slate-500">{tpl.description}</div>
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={tpl.tier}
                      onChange={(e) => handleToggleTemplate(tpl, { tier: e.target.value as UserPlan })}
                      className="text-xs px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                    >
                      <option value="free">Free</option>
                      <option value="pro">Pro</option>
                      <option value="business">Business</option>
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={tpl.enabled}
                        onChange={(e) => handleToggleTemplate(tpl, { enabled: e.target.checked })}
                        className="rounded border-slate-300 text-blue-600"
                      />
                      <span>{tpl.enabled ? 'Visible' : 'Hidden'}</span>
                    </label>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'support' && (
        <div className="space-y-3">
          {requests.length === 0 ? (
            <div className="p-8 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center text-sm text-slate-500">
              No support requests yet.
            </div>
          ) : (
            requests.map((r) => (
              <div key={r.id} className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="font-semibold text-sm text-slate-900 dark:text-white">{r.subject}</div>
                  <div className="text-xs text-slate-500">{r.userEmail} · {r.category}</div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 pt-1">{r.message}</p>
                </div>
                <select
                  value={r.status}
                  onChange={(e) => handleSupportStatus(r.id, e.target.value as SupportRequest['status'])}
                  className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 shrink-0"
                >
                  <option value="open">Open</option>
                  <option value="in_review">In Review</option>
                  <option value="resolved">Resolved</option>
                </select>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'logs' && (
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-y divide-slate-200 dark:divide-slate-800">
          {logs.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">No activity logs recorded yet.</div>
          ) : (
            logs.map((lg) => (
              <div key={lg.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <span className="font-mono font-semibold text-slate-900 dark:text-white mr-2">{lg.action}</span>
                  <span className="text-slate-600 dark:text-slate-400">{lg.summary}</span>
                </div>
                <span className="text-slate-400">{lg.actorEmail || lg.actorUid}</span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
