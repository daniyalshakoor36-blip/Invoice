import 'dotenv/config';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import crypto from 'crypto';
import nodemailer from 'nodemailer';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function getCliArg(flag: string): string | undefined {
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === flag && args[i + 1]) return args[i + 1];
    if (arg.startsWith(`${flag}=`)) return arg.slice(flag.length + 1);
  }
  return undefined;
}

const app = express();
const PORT = Number(getCliArg('--port') || process.env.PORT || 3000);
const HOST = getCliArg('--host') || process.env.HOST || '0.0.0.0';

const allowedOrigins = new Set<string>();
if (process.env.APP_URL) {
  try {
    allowedOrigins.add(new URL(process.env.APP_URL).origin);
  } catch {
    // Ignore malformed APP_URL
  }
}
if (process.env.ALLOWED_ORIGINS) {
  for (const rawOrigin of process.env.ALLOWED_ORIGINS.split(',')) {
    const trimmed = rawOrigin.trim();
    if (!trimmed) continue;
    try {
      allowedOrigins.add(new URL(trimmed).origin);
    } catch {
      // Ignore malformed origin entries
    }
  }
}

app.set('trust proxy', 1);

function isAllowedOrigin(origin: string, req: Request): boolean {
  if (allowedOrigins.has(origin)) return true;
  try {
    const parsedOrigin = new URL(origin);
    const reqHost = req.get('host');
    if (reqHost && parsedOrigin.host === reqHost) return true;
  } catch {
    return false;
  }
  return false;
}

// Prevent stale caching and handle CORS/preflight safely for /api routes
app.use('/api', (req: Request, res: Response, next: NextFunction) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('Pragma', 'no-cache');

  const origin = req.headers.origin;
  if (typeof origin === 'string' && isAllowedOrigin(origin, req)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, Accept');
    res.setHeader('Access-Control-Max-Age', '600');
  }

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
});

app.use(express.json({ limit: '512kb' }));

// Return clean JSON error on malformed JSON request bodies
app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
  if (
    req.originalUrl.startsWith('/api') &&
    err &&
    typeof err === 'object' &&
    'status' in err &&
    (err as { status?: number }).status === 400
  ) {
    res.status(400).json({ ok: false, error: 'Invalid JSON request payload.' });
    return;
  }
  next(err);
});

// --- Server-side Admin Passcode Gate ---
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const ADMIN_SESSION_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_WINDOW_MS = 10 * 60 * 1000; // 10 minutes

let claimedAdminHash: { salt: string; hash: string } | null = null;
let cachedEnvSource: string | null = null;
let cachedEnvHash: { salt: string; hash: string } | null = null;
const revokedSessionIds = new Map<string, number>(); // jti -> expiresAt
const failedAttemptsByIp = new Map<string, { count: number; resetAt: number }>();

function hashPasscode(passcode: string, salt?: string): { salt: string; hash: string } {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(passcode, actualSalt, 32).toString('hex');
  return { salt: actualSalt, hash: derived };
}

function safeEqualHex(a: string, b: string): boolean {
  if (!/^[0-9a-f]+$/i.test(a) || !/^[0-9a-f]+$/i.test(b)) return false;
  const bufA = Buffer.from(a, 'hex');
  const bufB = Buffer.from(b, 'hex');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function getEnvPasscodeHash(): { salt: string; hash: string } | null {
  const raw = process.env.ADMIN_PANEL_PASSCODE?.trim() || '';
  if (!raw) {
    cachedEnvSource = null;
    cachedEnvHash = null;
    return null;
  }
  if (cachedEnvSource !== raw || !cachedEnvHash) {
    cachedEnvSource = raw;
    cachedEnvHash = hashPasscode(raw);
  }
  return cachedEnvHash;
}

function isEnvPasscodeSet(): boolean {
  return Boolean(process.env.ADMIN_PANEL_PASSCODE && process.env.ADMIN_PANEL_PASSCODE.trim().length > 0);
}

function isPasscodeConfigured(): boolean {
  return isEnvPasscodeSet() || claimedAdminHash !== null;
}

function verifyPasscode(candidate: string): boolean {
  const envHash = getEnvPasscodeHash();
  if (envHash) {
    const computed = hashPasscode(candidate, envHash.salt);
    return safeEqualHex(computed.hash, envHash.hash);
  }
  if (!claimedAdminHash) return false;
  const computed = hashPasscode(candidate, claimedAdminHash.salt);
  return safeEqualHex(computed.hash, claimedAdminHash.hash);
}

function cleanupExpiredRevocations(): void {
  const now = Date.now();
  for (const [jti, expiresAt] of revokedSessionIds.entries()) {
    if (now > expiresAt) {
      revokedSessionIds.delete(jti);
    }
  }
}

interface AdminSessionPayload {
  jti: string;
  exp: number;
}

function signSessionPayload(payloadB64: string): string {
  return crypto.createHmac('sha256', SESSION_SECRET).update(payloadB64).digest('hex');
}

function createAdminSessionToken(): string {
  cleanupExpiredRevocations();
  const payload: AdminSessionPayload = {
    jti: crypto.randomBytes(16).toString('hex'),
    exp: Date.now() + ADMIN_SESSION_TTL_MS,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = signSessionPayload(payloadB64);
  return `${payloadB64}.${sig}`;
}

function parseAdminToken(rawToken: string): AdminSessionPayload | null {
  const parts = rawToken.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, providedSig] = parts;
  if (!payloadB64 || !providedSig) return null;
  const expectedSig = signSessionPayload(payloadB64);
  if (!safeEqualHex(providedSig, expectedSig)) return null;
  try {
    const decoded = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as Partial<AdminSessionPayload>;
    if (typeof decoded.jti !== 'string' || typeof decoded.exp !== 'number') return null;
    if (Date.now() > decoded.exp) return null;
    if (revokedSessionIds.has(decoded.jti)) return null;
    return { jti: decoded.jti, exp: decoded.exp };
  } catch {
    return null;
  }
}

function extractBearerToken(req: Request): string {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) return '';
  return authHeader.slice(7).trim();
}

function verifyAdminBearer(req: Request): boolean {
  const rawToken = extractBearerToken(req);
  if (!rawToken) return false;
  return parseAdminToken(rawToken) !== null;
}

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || 'unknown';
}

function isRateLimited(ip: string): boolean {
  const entry = failedAttemptsByIp.get(ip);
  if (!entry) return false;
  if (Date.now() > entry.resetAt) {
    failedAttemptsByIp.delete(ip);
    return false;
  }
  return entry.count >= MAX_FAILED_ATTEMPTS;
}

function recordFailedAttempt(ip: string): void {
  const now = Date.now();
  const entry = failedAttemptsByIp.get(ip);
  if (!entry || now > entry.resetAt) {
    failedAttemptsByIp.set(ip, { count: 1, resetAt: now + LOCKOUT_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

const passcodeBodySchema = z.object({
  passcode: z.string().trim().min(4, 'Passcode must be at least 4 characters.').max(128, 'Passcode must be 128 characters or fewer.'),
});

function handleAdminStatus(req: Request, res: Response): void {
  res.json({
    ok: true,
    configured: isPasscodeConfigured(),
    source: isEnvPasscodeSet() ? 'env' : claimedAdminHash ? 'claimed' : 'none',
    unlocked: verifyAdminBearer(req),
  });
}

function handleAdminVerify(req: Request, res: Response): void {
  const valid = verifyAdminBearer(req);
  if (!valid) {
    res.status(401).json({ ok: false, unlocked: false, error: 'Admin session is invalid or expired.' });
    return;
  }
  res.json({ ok: true, unlocked: true });
}

function handleAdminClaim(req: Request, res: Response): void {
  try {
    if (isPasscodeConfigured()) {
      res.status(409).json({
        ok: false,
        code: 'ALREADY_CONFIGURED',
        error: 'An admin passcode is already configured. Please unlock the Admin Panel using your existing passcode.',
      });
      return;
    }

    const parsed = passcodeBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        ok: false,
        error: parsed.error.issues[0]?.message || 'Invalid passcode.',
      });
      return;
    }

    claimedAdminHash = hashPasscode(parsed.data.passcode);
    const token = createAdminSessionToken();
    res.status(201).json({ ok: true, token, source: 'claimed' });
  } catch (err) {
    console.error('Admin passcode claim error:', err instanceof Error ? err.message : err);
    res.status(500).json({
      ok: false,
      error: 'Server error while saving admin passcode. Please try again.',
    });
  }
}

function handleAdminUnlock(req: Request, res: Response): void {
  try {
    const ip = getClientIp(req);
    if (isRateLimited(ip)) {
      res.status(429).json({
        ok: false,
        error: 'Too many incorrect attempts. Please wait 10 minutes before trying again.',
      });
      return;
    }

    if (!isPasscodeConfigured()) {
      res.status(400).json({
        ok: false,
        code: 'NOT_CONFIGURED',
        error: 'Admin passcode has not been set yet.',
      });
      return;
    }

    const parsed = passcodeBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ ok: false, error: 'Please enter your admin passcode (at least 4 characters).' });
      return;
    }

    if (!verifyPasscode(parsed.data.passcode)) {
      recordFailedAttempt(ip);
      res.status(401).json({ ok: false, error: 'Incorrect admin passcode.' });
      return;
    }

    failedAttemptsByIp.delete(ip);
    const token = createAdminSessionToken();
    res.json({ ok: true, token });
  } catch (err) {
    console.error('Admin unlock error:', err instanceof Error ? err.message : err);
    res.status(500).json({
      ok: false,
      error: 'Server error while verifying passcode. Please try again.',
    });
  }
}

function handleAdminLock(req: Request, res: Response): void {
  const rawToken = extractBearerToken(req);
  if (rawToken) {
    const payload = parseAdminToken(rawToken);
    if (payload) {
      revokedSessionIds.set(payload.jti, payload.exp);
      cleanupExpiredRevocations();
    }
  }
  res.json({ ok: true });
}

app.get('/api/admin/status', handleAdminStatus);
app.get('/api/admin/verify', handleAdminVerify);
app.post('/api/admin/claim', handleAdminClaim);
app.post('/api/admin/setup', handleAdminClaim);
app.post('/api/admin/unlock', handleAdminUnlock);
app.post('/api/admin/login', handleAdminUnlock);
app.post('/api/admin/lock', handleAdminLock);
app.post('/api/admin/logout', handleAdminLock);

function isSmtpConfigured(): boolean {
  return Boolean(
    process.env.SMTP_HOST &&
      process.env.SMTP_USER &&
      process.env.SMTP_PASS &&
      process.env.SMTP_FROM
  );
}

const sendInvoiceEmailSchema = z.object({
  to: z.string().email().max(200),
  subject: z.string().min(1).max(200),
  invoiceNumber: z.string().min(1).max(60),
  businessName: z.string().min(1).max(160),
  customerName: z.string().max(160).optional().default(''),
  currency: z.string().min(3).max(5),
  grandTotal: z.number().finite().min(0),
  dueDate: z.string().max(30),
  message: z.string().max(3000).optional().default(''),
  shareUrl: z
    .string()
    .max(500)
    .optional()
    .refine(
      (val) => !val || val.startsWith('https://') || val.startsWith('http://'),
      'Share URL must use http or https'
    ),
  replyTo: z.string().email().max(200).optional().or(z.literal('')),
});

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, service: 'invoicely-pro' });
});

app.get('/api/email-status', (_req: Request, res: Response) => {
  res.json({
    configured: isSmtpConfigured(),
    provider: isSmtpConfigured() ? 'smtp' : 'none',
  });
});

app.post('/api/send-invoice-email', async (req: Request, res: Response) => {
  const parsed = sendInvoiceEmailSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      ok: false,
      error: 'Invalid email request payload.',
      details: parsed.error.flatten().fieldErrors,
    });
    return;
  }

  if (!isSmtpConfigured()) {
    res.status(503).json({
      ok: false,
      code: 'SMTP_NOT_CONFIGURED',
      error:
        'SMTP email service is not configured yet. Set SMTP_HOST, SMTP_USER, SMTP_PASS, and SMTP_FROM in server secrets, or use your email app / share link.',
    });
    return;
  }

  const data = parsed.data;
  try {
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });

    const formattedAmount = `${escapeHtml(data.currency)} ${data.grandTotal.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

    const safeShareLink = data.shareUrl
      ? `<p style="margin:24px 0"><a href="${escapeHtml(data.shareUrl)}" style="display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:8px;font-weight:600;font-size:14px">View &amp; Download Invoice</a></p>`
      : '';

    const html = `
      <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:600px;margin:0 auto;padding:32px 24px;color:#0f172a;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px">
        <div style="font-size:18px;font-weight:700;color:#0f172a;margin-bottom:4px">${escapeHtml(data.businessName)}</div>
        <div style="font-size:13px;color:#64748b;margin-bottom:24px">Invoice ${escapeHtml(data.invoiceNumber)}</div>
        <p style="font-size:15px;line-height:1.6;margin:0 0 16px">Hello${data.customerName ? ` ${escapeHtml(data.customerName)}` : ''},</p>
        ${data.message ? `<p style="font-size:15px;line-height:1.6;margin:0 0 20px;white-space:pre-line">${escapeHtml(data.message)}</p>` : ''}
        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:16px 20px;margin:20px 0">
          <div style="font-size:12px;color:#64748b;margin-bottom:4px">Amount Due</div>
          <div style="font-size:24px;font-weight:700;color:#0f172a">${formattedAmount}</div>
          <div style="font-size:13px;color:#475569;margin-top:6px">Due date: ${escapeHtml(data.dueDate)}</div>
        </div>
        ${safeShareLink}
        <p style="font-size:12px;color:#94a3b8;margin-top:32px">Sent via Invoicely Pro</p>
      </div>
    `;

    await transporter.sendMail({
      from: process.env.SMTP_FROM,
      to: data.to,
      replyTo: data.replyTo || undefined,
      subject: data.subject,
      text: `${data.businessName} — Invoice ${data.invoiceNumber}\nAmount Due: ${data.currency} ${data.grandTotal.toFixed(2)}\nDue Date: ${data.dueDate}\n\n${data.message}${data.shareUrl ? `\n\nView Invoice: ${data.shareUrl}` : ''}`,
      html,
    });

    res.json({ ok: true, message: 'Invoice email sent successfully.' });
  } catch (err) {
    console.error('Email delivery error:', err instanceof Error ? err.message : err);
    res.status(502).json({
      ok: false,
      error: 'Unable to send email through the configured SMTP server. Please verify SMTP credentials.',
    });
  }
});

async function startServer() {
  const distPath = path.resolve(__dirname, 'dist');
  const distIndexPath = path.join(distPath, 'index.html');
  const hasBuiltDist = fs.existsSync(distIndexPath);
  const runningUnderTsx = process.argv.some((arg) => arg.includes('tsx'));
  const isProd = process.env.NODE_ENV === 'production' || (hasBuiltDist && !runningUnderTsx);

  // Ensure unknown /api routes always return JSON 404 instead of SPA index.html
  app.use('/api', (req: Request, res: Response) => {
    res.status(404).json({
      ok: false,
      error: `API endpoint not found: ${req.method} ${req.originalUrl}`,
    });
  });

  // Global JSON error handler for /api routes
  app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
    if (req.originalUrl.startsWith('/api')) {
      console.error('Unhandled API error:', err instanceof Error ? err.message : err);
      res.status(500).json({ ok: false, error: 'Internal server error.' });
      return;
    }
    next(err);
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (hasBuiltDist) {
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(distIndexPath);
    });
  } else {
    app.get('*', (_req: Request, res: Response) => {
      res.status(503).send('Production build not found. Run npm run build before starting the server.');
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`Invoicely Pro server running on http://${HOST}:${PORT} (${isProd ? 'production' : 'development'})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
