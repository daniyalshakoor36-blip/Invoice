import React, { useState } from 'react';
import { Check, LifeBuoy, Send } from 'lucide-react';
import { SupportRequest, UserPlan } from '../types';
import { PRICING_PLANS } from '../lib/constants';

interface SupportPricingViewProps {
  mode: 'pricing' | 'support';
  currentPlan: UserPlan;
  requests: SupportRequest[];
  onSubmitRequest: (input: {
    subject: string;
    message: string;
    category: SupportRequest['category'];
  }) => Promise<void>;
}

export function SupportPricingView({
  mode,
  currentPlan,
  requests,
  onSubmitRequest,
}: SupportPricingViewProps) {
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState<SupportRequest['category']>('support');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !message.trim()) return;
    setSubmitting(true);
    try {
      await onSubmitRequest({ subject: subject.trim(), category, message: message.trim() });
      setSubject('');
      setMessage('');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestUpgrade = async (planName: string) => {
    setSubmitting(true);
    try {
      await onSubmitRequest({
        subject: `Plan upgrade request: ${planName}`,
        category: 'upgrade',
        message: `Please review my account for an upgrade from ${currentPlan.toUpperCase()} to ${planName}.`,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {mode === 'pricing' && (
        <div className="space-y-5">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Plans & Subscription
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
              Current plan: <strong className="capitalize text-slate-900 dark:text-white">{currentPlan}</strong>. No payment gateway is connected yet—plan changes are reviewed manually by an administrator.
            </p>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {PRICING_PLANS.map((plan) => {
              const isCurrent = plan.id === currentPlan;
              return (
                <div
                  key={plan.id}
                  className={`p-6 rounded-2xl border bg-white dark:bg-slate-900 flex flex-col justify-between ${
                    isCurrent
                      ? 'border-blue-600 dark:border-blue-500'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <h2 className="text-lg font-bold text-slate-900 dark:text-white">{plan.name}</h2>
                      {isCurrent && (
                        <span className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                          Current plan
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mb-5">{plan.audience}</p>
                    <div className="flex items-baseline gap-1 mb-6">
                      <span className="text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                        {plan.monthlyPrice}
                      </span>
                      <span className="text-xs text-slate-500">/ {plan.period}</span>
                    </div>
                    <ul className="space-y-2.5 mb-6">
                      {plan.limits.map((lim) => (
                        <li key={lim} className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300">
                          <Check className="w-3.5 h-3.5 text-blue-600 shrink-0 mt-0.5" />
                          <span>{lim}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <button
                    disabled={isCurrent || submitting}
                    onClick={() => handleRequestUpgrade(plan.name)}
                    className={`w-full py-2.5 px-4 rounded-lg text-xs font-semibold transition-colors ${
                      isCurrent
                        ? 'bg-slate-100 dark:bg-slate-800 text-slate-500 cursor-default'
                        : 'bg-blue-600 hover:bg-blue-700 text-white'
                    }`}
                  >
                    {isCurrent ? 'Active Plan' : `Request ${plan.name} Upgrade`}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {mode === 'support' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white mb-1">
              Support
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mb-5">
              Send a message to the Invoicely Pro team regarding billing, upgrades, or technical help.
            </p>
            <form
              onSubmit={handleSubmit}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
            >
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as SupportRequest['category'])}
                  className={inpCls}
                >
                  <option value="support">Technical Support</option>
                  <option value="upgrade">Plan Upgrade</option>
                  <option value="billing">Billing Question</option>
                  <option value="feature">Feature Request</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Subject *</label>
                <input required value={subject} onChange={(e) => setSubject(e.target.value)} className={inpCls} placeholder="How can we help?" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Message *</label>
                <textarea required rows={5} value={message} onChange={(e) => setMessage(e.target.value)} className={inpCls} placeholder="Describe your question or request..." />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold"
              >
                <Send className="w-3.5 h-3.5" />
                {submitting ? 'Submitting...' : 'Submit Request'}
              </button>
            </form>
          </div>

          <div className="lg:col-span-6 space-y-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white pt-1">
              Your Submitted Requests
            </h2>
            {requests.length === 0 ? (
              <div className="p-8 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center text-sm text-slate-500">
                <LifeBuoy className="w-7 h-7 mx-auto mb-2 text-slate-400" />
                No support requests submitted yet.
              </div>
            ) : (
              requests.map((r) => (
                <div
                  key={r.id}
                  className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">
                      {r.subject}
                    </span>
                    <span className="text-xs font-medium capitalize text-blue-600 dark:text-blue-400 shrink-0">
                      {r.status.replace('_', ' ')}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 capitalize">{r.category}</div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed pt-1">
                    {r.message}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

const inpCls =
  'w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500';
