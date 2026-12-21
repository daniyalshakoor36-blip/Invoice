import React from 'react';
import { Invoice, InvoiceFontFamily, InvoiceTemplateId } from '../types';
import { calculateLineItem, formatCurrency, getEffectiveStatus } from '../lib/calculations';
import { DEFAULT_VISIBILITY, PAYMENT_METHODS } from '../lib/constants';

interface InvoicePreviewProps {
  invoice: Invoice;
  innerRef?: React.Ref<HTMLDivElement>;
}

const FONT_CSS_MAP: Record<InvoiceFontFamily, string> = {
  jakarta: '"Plus Jakarta Sans", system-ui, sans-serif',
  'dm-sans': '"DM Sans", system-ui, sans-serif',
  serif: 'Georgia, "Times New Roman", serif',
  mono: '"JetBrains Mono", ui-monospace, monospace',
};

function statusLabel(status: Invoice['status']): { text: string; bg: string; color: string; border: string } {
  switch (status) {
    case 'paid':
      return { text: 'PAID', bg: '#ecfdf5', color: '#047857', border: '#a7f3d0' };
    case 'overdue':
      return { text: 'OVERDUE', bg: '#fff1f2', color: '#be123c', border: '#fecdd3' };
    case 'draft':
      return { text: 'DRAFT', bg: '#f1f5f9', color: '#475569', border: '#cbd5e1' };
    default:
      return { text: 'UNPAID', bg: '#eff6ff', color: '#1d4ed8', border: '#bfdbfe' };
  }
}

export function InvoicePreview({ invoice, innerRef }: InvoicePreviewProps) {
  const v = { ...DEFAULT_VISIBILITY, ...(invoice.visibility || {}) };
  const template: InvoiceTemplateId = invoice.templateId || 'modern-business';
  const accent = invoice.accentColor || '#2563EB';
  const fontStack = FONT_CSS_MAP[invoice.fontFamily || 'jakarta'];
  const effectiveStatus = getEffectiveStatus(invoice);
  const st = statusLabel(effectiveStatus);
  const paymentLabel =
    PAYMENT_METHODS.find((m) => m.value === invoice.paymentMethod)?.label || 'Bank Transfer';

  const isLuxury = template === 'luxury-black';
  const isCorporate = template === 'corporate-blue';
  const isCreative = template === 'creative-agency';
  const isElegantGold = template === 'elegant-gold';
  const isColorful = template === 'colorful-business';
  const isClassic = template === 'classic-invoice';
  const isMinimal = template === 'minimal-white';
  const isFreelancer = template === 'freelancer';
  const isSimple = template === 'simple-professional';

  const goldAccent = '#b45309';
  const effectiveAccent = isElegantGold ? goldAccent : isLuxury ? '#18181b' : accent;

  const headerBg = isLuxury
    ? '#09090b'
    : isCorporate
      ? accent
      : isColorful
        ? `linear-gradient(135deg, ${accent} 0%, #6366f1 55%, #7c3aed 100%)`
        : 'transparent';

  const isDarkHeader = isLuxury || isCorporate || isColorful;

  const businessLogo =
    v.showLogo && invoice.businessSnapshot?.logoDataUrl ? (
      <img
        src={invoice.businessSnapshot.logoDataUrl}
        alt={invoice.businessSnapshot?.name || 'Business logo'}
        referrerPolicy="no-referrer"
        style={{
          maxHeight: 52,
          maxWidth: 168,
          objectFit: 'contain',
          display: 'block',
          marginBottom: 10,
          backgroundColor: isDarkHeader ? '#ffffff' : 'transparent',
          padding: isDarkHeader ? '4px 8px' : 0,
          borderRadius: isDarkHeader ? 6 : 0,
        }}
      />
    ) : null;

  const tableBorderStyle = isClassic
    ? '1px solid #cbd5e1'
    : '1px solid #e2e8f0';

  const tableHeaderBg = isClassic
    ? '#f1f5f9'
    : isLuxury
      ? '#18181b'
      : isCorporate || isCreative
        ? `${effectiveAccent}14`
        : isElegantGold
          ? '#fffbeb'
          : isMinimal
            ? 'transparent'
            : '#f8fafc';

  const tableHeaderColor = isLuxury
    ? '#fafafa'
    : isCorporate || isCreative
      ? effectiveAccent
      : isElegantGold
        ? '#92400e'
        : '#475569';

  const effectiveFont = isElegantGold ? 'Georgia, "Times New Roman", serif' : fontStack;

  return (
    <div
      ref={innerRef}
      style={{
        width: '794px',
        minHeight: '1123px',
        backgroundColor: '#ffffff',
        color: '#0f172a',
        fontFamily: effectiveFont,
        boxSizing: 'border-box',
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        border: isClassic ? '1px solid #cbd5e1' : isElegantGold ? '1px solid #fde68a' : 'none',
        overflow: 'hidden',
      }}
    >
      {/* Top ornamental bar for select templates */}
      {(template === 'modern-business' || isCreative) && (
        <div
          style={{
            height: 6,
            width: '100%',
            background:
              isCreative
                ? `linear-gradient(90deg, ${accent} 0%, #4f46e5 100%)`
                : effectiveAccent,
          }}
        />
      )}
      {isElegantGold && (
        <div
          style={{
            height: 5,
            width: '100%',
            background: 'linear-gradient(90deg, #92400e 0%, #d97706 50%, #92400e 100%)',
          }}
        />
      )}

      {/* Header Band */}
      <div
        style={{
          padding: isDarkHeader ? '40px 48px 34px' : isMinimal ? '52px 52px 24px' : '44px 48px 28px',
          background: headerBg,
          color: isDarkHeader ? '#ffffff' : '#0f172a',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          gap: 24,
          borderBottom: isDarkHeader
            ? 'none'
            : isElegantGold
              ? '1px solid #fde68a'
              : isClassic
                ? '2px solid #1e293b'
                : isSimple
                  ? `2px solid ${effectiveAccent}`
                  : '1px solid #e2e8f0',
        }}
      >
        <div style={{ maxWidth: '56%' }}>
          {businessLogo}
          <div
            style={{
              fontSize: isMinimal ? 22 : 20,
              fontWeight: 700,
              letterSpacing: '-0.02em',
              color: isDarkHeader ? '#ffffff' : isElegantGold ? '#78350f' : '#0f172a',
            }}
          >
            {invoice.businessSnapshot?.name || 'Your Business Name'}
          </div>
          {v.showBusinessAddress && (
            <div
              style={{
                marginTop: 8,
                fontSize: 12,
                lineHeight: 1.55,
                color: isDarkHeader ? 'rgba(255,255,255,0.82)' : '#64748b',
                whiteSpace: 'pre-line',
              }}
            >
              {[
                invoice.businessSnapshot?.address,
                invoice.businessSnapshot?.email,
                invoice.businessSnapshot?.phone,
                invoice.businessSnapshot?.website,
              ]
                .filter(Boolean)
                .join('\n')}
            </div>
          )}
          {v.showTaxNumber && invoice.businessSnapshot?.taxNumber && (
            <div
              style={{
                marginTop: 6,
                fontSize: 11,
                fontWeight: 600,
                color: isDarkHeader ? 'rgba(255,255,255,0.9)' : '#475569',
              }}
            >
              Tax / VAT ID: {invoice.businessSnapshot.taxNumber}
            </div>
          )}
        </div>

        <div style={{ textAlign: 'right', minWidth: 210 }}>
          <div
            style={{
              fontSize: isMinimal ? 28 : isFreelancer ? 26 : 32,
              fontWeight: 800,
              letterSpacing: isElegantGold ? '0.08em' : '-0.03em',
              color: isDarkHeader
                ? '#ffffff'
                : isCreative || isModernAccent(template)
                  ? effectiveAccent
                  : '#0f172a',
              lineHeight: 1.05,
            }}
          >
            INVOICE
          </div>
          <div
            style={{
              marginTop: 6,
              fontSize: 14,
              fontWeight: 600,
              fontFamily: '"JetBrains Mono", ui-monospace, monospace',
              color: isDarkHeader ? 'rgba(255,255,255,0.92)' : '#334155',
            }}
          >
            {invoice.invoiceNumber || 'INV-0001'}
          </div>
          <div style={{ marginTop: 10 }}>
            <span
              style={{
                display: 'inline-block',
                fontSize: 10,
                fontWeight: 700,
                letterSpacing: '0.08em',
                padding: '3px 10px',
                borderRadius: 4,
                backgroundColor: isDarkHeader ? 'rgba(255,255,255,0.16)' : st.bg,
                color: isDarkHeader ? '#ffffff' : st.color,
                border: isDarkHeader ? '1px solid rgba(255,255,255,0.28)' : `1px solid ${st.border}`,
              }}
            >
              {st.text}
            </span>
          </div>
        </div>
      </div>

      {/* Body Content */}
      <div style={{ padding: isMinimal ? '32px 52px 44px' : '32px 48px 40px', flex: 1, display: 'flex', flexDirection: 'column' }}>
        {/* Bill To + Meta Row */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: 28,
            marginBottom: 28,
            padding: isFreelancer ? '16px 20px' : 0,
            backgroundColor: isFreelancer ? '#f8fafc' : 'transparent',
            borderRadius: isFreelancer ? 10 : 0,
            border: isFreelancer ? '1px solid #e2e8f0' : 'none',
          }}
        >
          <div style={{ flex: 1 }}>
            <div
              style={{
                fontSize: 11,
                fontWeight: 700,
                letterSpacing: '0.06em',
                color: isElegantGold ? '#92400e' : effectiveAccent,
                marginBottom: 6,
                textTransform: 'uppercase',
              }}
            >
              Bill To
            </div>
            <div style={{ fontSize: 15, fontWeight: 700, color: '#0f172a' }}>
              {invoice.customerSnapshot?.name || 'Client Name'}
            </div>
            {invoice.customerSnapshot?.companyName && (
              <div style={{ fontSize: 13, fontWeight: 500, color: '#334155', marginTop: 2 }}>
                {invoice.customerSnapshot.companyName}
              </div>
            )}
            <div
              style={{
                marginTop: 5,
                fontSize: 12,
                lineHeight: 1.55,
                color: '#64748b',
                whiteSpace: 'pre-line',
              }}
            >
              {[
                invoice.customerSnapshot?.billingAddress,
                invoice.customerSnapshot?.email,
                invoice.customerSnapshot?.phone,
              ]
                .filter(Boolean)
                .join('\n')}
            </div>

            {v.showShippingAddress && invoice.customerSnapshot?.shippingAddress && (
              <div style={{ marginTop: 12 }}>
                <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.06em', color: '#64748b', textTransform: 'uppercase', marginBottom: 2 }}>
                  Ship To
                </div>
                <div style={{ fontSize: 12, lineHeight: 1.5, color: '#64748b', whiteSpace: 'pre-line' }}>
                  {invoice.customerSnapshot.shippingAddress}
                </div>
              </div>
            )}
          </div>

          <div
            style={{
              minWidth: 235,
              fontSize: 12,
              backgroundColor:
                template === 'modern-business' || isCreative ? '#f8fafc' : 'transparent',
              padding: template === 'modern-business' || isCreative ? '14px 18px' : 0,
              borderRadius: template === 'modern-business' || isCreative ? 8 : 0,
              border:
                template === 'modern-business' || isCreative
                  ? '1px solid #e2e8f0'
                  : 'none',
            }}
          >
            <MetaRow label="Issue Date" value={invoice.issueDate || '—'} />
            <MetaRow label="Due Date" value={invoice.dueDate || '—'} highlight />
            {invoice.paymentTerms && <MetaRow label="Terms" value={invoice.paymentTerms} />}
            {v.showPoNumber && invoice.poNumber && <MetaRow label="PO Number" value={invoice.poNumber} />}
            <MetaRow label="Currency" value={invoice.currency} />
          </div>
        </div>

        {/* Items Table */}
        <table
          style={{
            width: '100%',
            borderCollapse: 'collapse',
            marginBottom: 24,
            fontSize: 12,
          }}
        >
          <thead>
            <tr style={{ backgroundColor: tableHeaderBg }}>
              <th
                style={{
                  textAlign: 'left',
                  padding: '11px 12px',
                  fontSize: 11,
                  fontWeight: 700,
                  color: tableHeaderColor,
                  borderBottom: isClassic ? tableBorderStyle : `1px solid ${isMinimal ? '#0f172a' : '#e2e8f0'}`,
                  borderTop: isClassic ? tableBorderStyle : 'none',
                  borderLeft: isClassic ? tableBorderStyle : 'none',
                  borderRight: isClassic ? tableBorderStyle : 'none',
                }}
              >
                Item & Description
              </th>
              <th
                style={{
                  textAlign: 'right',
                  padding: '11px 10px',
                  fontSize: 11,
                  fontWeight: 700,
                  color: tableHeaderColor,
                  width: 64,
                  borderBottom: isClassic ? tableBorderStyle : `1px solid ${isMinimal ? '#0f172a' : '#e2e8f0'}`,
                  borderTop: isClassic ? tableBorderStyle : 'none',
                  borderRight: isClassic ? tableBorderStyle : 'none',
                }}
              >
                Qty
              </th>
              <th
                style={{
                  textAlign: 'right',
                  padding: '11px 10px',
                  fontSize: 11,
                  fontWeight: 700,
                  color: tableHeaderColor,
                  width: 105,
                  borderBottom: isClassic ? tableBorderStyle : `1px solid ${isMinimal ? '#0f172a' : '#e2e8f0'}`,
                  borderTop: isClassic ? tableBorderStyle : 'none',
                  borderRight: isClassic ? tableBorderStyle : 'none',
                }}
              >
                Unit Price
              </th>
              {v.showDiscount && (
                <th
                  style={{
                    textAlign: 'right',
                    padding: '11px 10px',
                    fontSize: 11,
                    fontWeight: 700,
                    color: tableHeaderColor,
                    width: 68,
                    borderBottom: isClassic ? tableBorderStyle : `1px solid ${isMinimal ? '#0f172a' : '#e2e8f0'}`,
                    borderTop: isClassic ? tableBorderStyle : 'none',
                    borderRight: isClassic ? tableBorderStyle : 'none',
                  }}
                >
                  Disc %
                </th>
              )}
              {v.showTax && (
                <th
                  style={{
                    textAlign: 'right',
                    padding: '11px 10px',
                    fontSize: 11,
                    fontWeight: 700,
                    color: tableHeaderColor,
                    width: 64,
                    borderBottom: isClassic ? tableBorderStyle : `1px solid ${isMinimal ? '#0f172a' : '#e2e8f0'}`,
                    borderTop: isClassic ? tableBorderStyle : 'none',
                    borderRight: isClassic ? tableBorderStyle : 'none',
                  }}
                >
                  Tax %
                </th>
              )}
              <th
                style={{
                  textAlign: 'right',
                  padding: '11px 12px',
                  fontSize: 11,
                  fontWeight: 700,
                  color: tableHeaderColor,
                  width: 112,
                  borderBottom: isClassic ? tableBorderStyle : `1px solid ${isMinimal ? '#0f172a' : '#e2e8f0'}`,
                  borderTop: isClassic ? tableBorderStyle : 'none',
                  borderRight: isClassic ? tableBorderStyle : 'none',
                }}
              >
                Amount
              </th>
            </tr>
          </thead>
          <tbody>
            {(invoice.items || []).map((item, idx) => {
              const line = calculateLineItem(item);
              const zebraBg =
                !isMinimal && !isClassic && idx % 2 === 1 ? '#fcfdff' : 'transparent';
              return (
                <tr key={item.id || idx} style={{ backgroundColor: zebraBg }}>
                  <td
                    style={{
                      padding: '12px 12px',
                      borderBottom: tableBorderStyle,
                      borderLeft: isClassic ? tableBorderStyle : 'none',
                      borderRight: isClassic ? tableBorderStyle : 'none',
                      verticalAlign: 'top',
                    }}
                  >
                    <div style={{ fontWeight: 600, color: '#0f172a', fontSize: 13 }}>
                      {item.name || 'Line item'}
                    </div>
                    {v.showItemDescription && item.description && (
                      <div style={{ color: '#64748b', fontSize: 11.5, marginTop: 3, lineHeight: 1.45 }}>
                        {item.description}
                      </div>
                    )}
                  </td>
                  <td
                    style={{
                      padding: '12px 10px',
                      borderBottom: tableBorderStyle,
                      borderRight: isClassic ? tableBorderStyle : 'none',
                      textAlign: 'right',
                      fontFamily: '"JetBrains Mono", ui-monospace, monospace',
                      verticalAlign: 'top',
                      color: '#334155',
                    }}
                  >
                    {item.quantity}
                  </td>
                  <td
                    style={{
                      padding: '12px 10px',
                      borderBottom: tableBorderStyle,
                      borderRight: isClassic ? tableBorderStyle : 'none',
                      textAlign: 'right',
                      fontFamily: '"JetBrains Mono", ui-monospace, monospace',
                      verticalAlign: 'top',
                      color: '#334155',
                    }}
                  >
                    {formatCurrency(item.unitPrice, invoice.currency)}
                  </td>
                  {v.showDiscount && (
                    <td
                      style={{
                        padding: '12px 10px',
                        borderBottom: tableBorderStyle,
                        borderRight: isClassic ? tableBorderStyle : 'none',
                        textAlign: 'right',
                        fontFamily: '"JetBrains Mono", ui-monospace, monospace',
                        verticalAlign: 'top',
                        color: '#64748b',
                      }}
                    >
                      {item.discountPercent ? `${item.discountPercent}%` : '—'}
                    </td>
                  )}
                  {v.showTax && (
                    <td
                      style={{
                        padding: '12px 10px',
                        borderBottom: tableBorderStyle,
                        borderRight: isClassic ? tableBorderStyle : 'none',
                        textAlign: 'right',
                        fontFamily: '"JetBrains Mono", ui-monospace, monospace',
                        verticalAlign: 'top',
                        color: '#64748b',
                      }}
                    >
                      {item.taxPercent ? `${item.taxPercent}%` : '—'}
                    </td>
                  )}
                  <td
                    style={{
                      padding: '12px 12px',
                      borderBottom: tableBorderStyle,
                      borderRight: isClassic ? tableBorderStyle : 'none',
                      textAlign: 'right',
                      fontFamily: '"JetBrains Mono", ui-monospace, monospace',
                      fontWeight: 600,
                      verticalAlign: 'top',
                      color: '#0f172a',
                    }}
                  >
                    {formatCurrency(line.total, invoice.currency)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {/* Totals + Payment Instructions Row */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: 32,
            marginBottom: 28,
          }}
        >
          <div style={{ flex: 1, fontSize: 12 }}>
            {v.showPaymentInfo && (
              <div style={{ marginBottom: 14 }}>
                <div
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    letterSpacing: '0.06em',
                    color: '#475569',
                    textTransform: 'uppercase',
                    marginBottom: 5,
                  }}
                >
                  Payment Details
                </div>
                <div style={{ fontWeight: 600, color: '#0f172a', marginBottom: 3 }}>
                  Method: {paymentLabel}
                </div>
                {invoice.paymentInstructions && (
                  <div style={{ color: '#64748b', lineHeight: 1.5, whiteSpace: 'pre-line' }}>
                    {invoice.paymentInstructions}
                  </div>
                )}
              </div>
            )}
            {v.showBankDetails && invoice.bankDetails && (
              <div
                style={{
                  backgroundColor: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: 6,
                  padding: '10px 14px',
                  fontSize: 11.5,
                  color: '#334155',
                  lineHeight: 1.55,
                  whiteSpace: 'pre-line',
                }}
              >
                <div style={{ fontWeight: 700, fontSize: 10.5, letterSpacing: '0.05em', color: '#475569', marginBottom: 3, textTransform: 'uppercase' }}>
                  Bank Account Information
                </div>
                {invoice.bankDetails}
              </div>
            )}
          </div>

          <div
            style={{
              width: 270,
              flexShrink: 0,
              backgroundColor:
                isLuxury ? '#09090b' : isColorful ? '#f5f3ff' : isMinimal ? 'transparent' : '#f8fafc',
              color: isLuxury ? '#f8fafc' : '#0f172a',
              borderRadius: isMinimal || isClassic ? 0 : 8,
              border: isClassic
                ? '1px solid #cbd5e1'
                : isElegantGold
                  ? '1px solid #fde68a'
                  : isMinimal
                    ? 'none'
                    : isLuxury
                      ? 'none'
                      : '1px solid #e2e8f0',
              overflow: 'hidden',
            }}
          >
            <div style={{ padding: isMinimal ? '6px 0' : '14px 18px' }}>
              <TotalRow
                label="Subtotal"
                value={formatCurrency(invoice.subtotal, invoice.currency)}
                dark={isLuxury}
              />
              {v.showDiscount && invoice.discountTotal > 0 && (
                <TotalRow
                  label="Discount"
                  value={`-${formatCurrency(invoice.discountTotal, invoice.currency)}`}
                  dark={isLuxury}
                />
              )}
              {v.showTax && (
                <TotalRow
                  label="Tax"
                  value={formatCurrency(invoice.taxTotal, invoice.currency)}
                  dark={isLuxury}
                />
              )}
            </div>
            <div
              style={{
                padding: isMinimal ? '12px 0 0' : '14px 18px',
                borderTop: isLuxury
                  ? '1px solid #27272a'
                  : isElegantGold
                    ? '1px solid #fcd34d'
                    : `1px solid ${isMinimal ? '#0f172a' : '#e2e8f0'}`,
                backgroundColor: isCorporate
                  ? `${accent}12`
                  : isLuxury
                    ? '#18181b'
                    : isElegantGold
                      ? '#fef3c7'
                      : 'transparent',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <span
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                  color: isLuxury ? '#e4e4e7' : isElegantGold ? '#92400e' : '#334155',
                }}
              >
                Total Due
              </span>
              <span
                style={{
                  fontSize: 19,
                  fontWeight: 800,
                  fontFamily: '"JetBrains Mono", ui-monospace, monospace',
                  color: isLuxury ? '#ffffff' : isElegantGold ? '#78350f' : effectiveAccent,
                }}
              >
                {formatCurrency(invoice.grandTotal, invoice.currency)}
              </span>
            </div>
          </div>
        </div>

        {/* Footer Notes, Terms & Signature pushed down */}
        <div
          style={{
            marginTop: 'auto',
            paddingTop: 20,
            borderTop: '1px solid #e2e8f0',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-end',
            gap: 32,
          }}
        >
          <div style={{ flex: 1, fontSize: 11.5, color: '#64748b', lineHeight: 1.55 }}>
            {v.showNotes && invoice.notes && (
              <div style={{ marginBottom: 10 }}>
                <div style={{ fontWeight: 700, color: '#334155', fontSize: 10.5, letterSpacing: '0.05em', textTransform: 'uppercase', marginBottom: 3 }}>
                  Notes
                </div>
                <div style={{ whiteSpace: 'pre-line' }}>{invoice.notes}</div>
              </div>
            )}
            {v.showTerms && invoice.terms && (
              <div>
                <div style={{ fontWeight: 700, color: '#334155', fontSize: 10.5, letterSpacing: '0.05em', textTransform: 'uppercase', marginBottom: 3 }}>
                  Terms & Conditions
                </div>
                <div style={{ whiteSpace: 'pre-line' }}>{invoice.terms}</div>
              </div>
            )}
          </div>

          {v.showSignature && (
            <div style={{ minWidth: 190, textAlign: 'center' }}>
              <div
                style={{
                  fontFamily: 'Georgia, "Times New Roman", serif',
                  fontStyle: 'italic',
                  fontSize: 22,
                  color: '#1e293b',
                  paddingBottom: 6,
                  minHeight: 34,
                  borderBottom: '1px solid #94a3b8',
                }}
              >
                {invoice.signatureName || ''}
              </div>
              <div style={{ fontSize: 10.5, color: '#64748b', marginTop: 6, letterSpacing: '0.04em', textTransform: 'uppercase' }}>
                Authorized Signature
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function isModernAccent(template: InvoiceTemplateId): boolean {
  return template === 'modern-business' || template === 'freelancer';
}

function MetaRow({
  label,
  value,
  highlight,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: '4px 0',
        gap: 16,
      }}
    >
      <span style={{ color: '#64748b', fontWeight: 500 }}>{label}</span>
      <span
        style={{
          color: highlight ? '#0f172a' : '#334155',
          fontWeight: highlight ? 700 : 600,
          fontFamily: '"JetBrains Mono", ui-monospace, monospace',
          fontSize: 11.5,
        }}
      >
        {value}
      </span>
    </div>
  );
}

function TotalRow({ label, value, dark }: { label: string; value: string; dark?: boolean }) {
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: '5px 0',
        fontSize: 12.5,
      }}
    >
      <span style={{ color: dark ? '#a1a1aa' : '#64748b' }}>{label}</span>
      <span
        style={{
          fontFamily: '"JetBrains Mono", ui-monospace, monospace',
          fontWeight: 600,
          color: dark ? '#f4f4f5' : '#0f172a',
        }}
      >
        {value}
      </span>
    </div>
  );
}
