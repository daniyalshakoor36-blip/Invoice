import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Link2,
  Mail,
  MessageCircle,
  Send,
  X,
} from 'lucide-react';
import { Invoice } from '../types';
import { formatCurrency } from '../lib/calculations';
import { publishSharedInvoice } from '../lib/firestoreService';
import { apiUrl } from '../lib/api';
import { useToast } from './Toast';

interface ShareModalProps {
  open: boolean;
  onClose: () => void;
  invoice: Invoice;
  ownerUid?: string;
  onShareIdCreated?: (shareId: string) => void;
}

export function ShareModal({
  open,
  onClose,
  invoice,
  ownerUid,
  onShareIdCreated,
}: ShareModalProps) {
  const { notify } = useToast();
  const [shareUrl, setShareUrl] = useState('');
  const [generatingLink, setGeneratingLink] = useState(false);
  const [copied, setCopied] = useState(false);

  const [smtpConfigured, setSmtpConfigured] = useState<boolean | null>(null);
  const [toEmail, setToEmail] = useState(invoice.customerSnapshot?.email || '');
  const [subject, setSubject] = useState(
    `Invoice ${invoice.invoiceNumber} from ${invoice.businessSnapshot?.name || 'Us'}`
  );
  const [message, setMessage] = useState(
    `Please find invoice ${invoice.invoiceNumber} for ${formatCurrency(
      invoice.grandTotal,
      invoice.currency
    )}, due on ${invoice.dueDate}.`
  );
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!open) return;
    setToEmail(invoice.customerSnapshot?.email || '');
    setSubject(`Invoice ${invoice.invoiceNumber} from ${invoice.businessSnapshot?.name || 'Invoicely Pro'}`);
    setMessage(
      `Please find invoice ${invoice.invoiceNumber} for ${formatCurrency(
        invoice.grandTotal,
        invoice.currency
      )}, due on ${invoice.dueDate}.`
    );
    if (invoice.shareId) {
      setShareUrl(`${window.location.origin}/?share=${encodeURIComponent(invoice.shareId)}`);
    } else {
      setShareUrl('');
    }
    fetch(apiUrl('/api/email-status'))
      .then((r) => r.json())
      .then((d) => setSmtpConfigured(Boolean(d.configured)))
      .catch(() => setSmtpConfigured(false));
  }, [open, invoice]);

  if (!open) return null;

  const ensureShareLink = async (): Promise<string> => {
    if (shareUrl) return shareUrl;
    if (!ownerUid) {
      throw new Error('Sign in and save this invoice first to generate a secure cloud share link.');
    }
    setGeneratingLink(true);
    try {
      const shareId = await publishSharedInvoice(ownerUid, invoice);
      const url = `${window.location.origin}/?share=${encodeURIComponent(shareId)}`;
      setShareUrl(url);
      onShareIdCreated?.(shareId);
      notify('Secure share link created.', 'success');
      return url;
    } finally {
      setGeneratingLink(false);
    }
  };

  const handleCopyLink = async () => {
    try {
      const url = await ensureShareLink();
      await navigator.clipboard.writeText(url);
      setCopied(true);
      notify('Share link copied to clipboard.', 'success');
      window.setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to create share link.', 'error');
    }
  };

  const handleWhatsApp = async () => {
    let url = shareUrl;
    if (!url && ownerUid && invoice.id && !invoice.id.startsWith('draft_')) {
      try {
        url = await ensureShareLink();
      } catch {
        // share summary without link
      }
    }
    const text = `Invoice ${invoice.invoiceNumber} from ${invoice.businessSnapshot?.name || 'our team'}\nAmount: ${formatCurrency(
      invoice.grandTotal,
      invoice.currency
    )}\nDue: ${invoice.dueDate}${url ? `\nView invoice: ${url}` : ''}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  };

  const handleSendEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!toEmail.trim() || !toEmail.includes('@')) {
      notify('Please enter a valid recipient email address.', 'error');
      return;
    }
    setSending(true);
    try {
      let currentUrl = shareUrl;
      if (!currentUrl && ownerUid && invoice.id && !invoice.id.startsWith('draft_')) {
        try {
          currentUrl = await ensureShareLink();
        } catch {
          // proceed without link
        }
      }
      const res = await fetch(apiUrl('/api/send-invoice-email'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: toEmail.trim(),
          subject: subject.trim(),
          invoiceNumber: invoice.invoiceNumber,
          businessName: invoice.businessSnapshot?.name || 'Invoicely Pro',
          customerName: invoice.customerSnapshot?.name || '',
          currency: invoice.currency,
          grandTotal: invoice.grandTotal,
          dueDate: invoice.dueDate,
          message: message.trim(),
          shareUrl: currentUrl || undefined,
          replyTo: invoice.businessSnapshot?.email || '',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || 'Email service unavailable.', 'error');
        return;
      }
      notify('Invoice email sent successfully.', 'success');
      onClose();
    } catch {
      notify('Network error while sending email.', 'error');
    } finally {
      setSending(false);
    }
  };

  const mailtoHref = `mailto:${encodeURIComponent(toEmail)}?subject=${encodeURIComponent(
    subject
  )}&body=${encodeURIComponent(`${message}${shareUrl ? `\n\nView & print invoice: ${shareUrl}` : ''}`)}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Share Invoice {invoice.invoiceNumber}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {formatCurrency(invoice.grandTotal, invoice.currency)} · Due {invoice.dueDate}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-6 max-h-[80vh] overflow-y-auto">
          {/* Share Link & WhatsApp */}
          <div className="space-y-3">
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <Link2 className="w-3.5 h-3.5" />
              Secure Read-Only Link
            </div>
            <div className="flex gap-2">
              <input
                readOnly
                value={shareUrl}
                placeholder={
                  ownerUid
                    ? 'Click Generate & Copy to publish a share link'
                    : 'Sign in and save to create a share link'
                }
                className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono text-slate-700 dark:text-slate-300"
              />
              <button
                onClick={handleCopyLink}
                disabled={generatingLink || !ownerUid}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold hover:opacity-90 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : shareUrl ? 'Copy' : 'Generate'}
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={handleWhatsApp}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs font-semibold hover:bg-emerald-100 dark:hover:bg-emerald-950/70 transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                Share via WhatsApp
              </button>
              {shareUrl && (
                <a
                  href={shareUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Open Public View
                </a>
              )}
            </div>
          </div>

          <div className="h-px bg-slate-200 dark:bg-slate-800" />

          {/* Email Form */}
          <form onSubmit={handleSendEmail} className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5" />
                Send Invoice via Email
              </div>
              {smtpConfigured === false && (
                <span className="text-[11px] text-amber-600 dark:text-amber-400">
                  SMTP not configured on server
                </span>
              )}
            </div>
            <input
              type="email"
              value={toEmail}
              onChange={(e) => setToEmail(e.target.value)}
              placeholder="client@company.com"
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white"
            />
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Subject"
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white"
            />
            <textarea
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <a
                href={mailtoHref}
                className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
              >
                Open in your email app instead
              </a>
              <button
                type="submit"
                disabled={sending || smtpConfigured === false}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
                {sending ? 'Sending...' : 'Send Email'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
