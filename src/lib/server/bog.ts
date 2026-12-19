import 'server-only';
import { createVerify, randomUUID } from 'node:crypto';

// Bank of Georgia Online Payments API (https://api.bog.ge/docs/payments/introduction).
//
// Needs two environment variables (Vercel → Settings → Environment Variables, and .env.local),
// from the bank's Business Manager. Never put them in code or in a NEXT_PUBLIC_ variable:
//   BOG_CLIENT_ID
//   BOG_CLIENT_SECRET

const TOKEN_URL = 'https://oauth2.bog.ge/auth/realms/bog/protocol/openid-connect/token';
const ORDERS_URL = 'https://api.bog.ge/payments/v1/ecommerce/orders';
const RECEIPT_URL = 'https://api.bog.ge/payments/v1/receipt';

/**
 * The bank's public key for checking the Callback-Signature header (SHA256withRSA over the raw body).
 * Copied from https://api.bog.ge/docs/payments/standard-process/callback.
 */
export const BOG_CALLBACK_PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAu4RUyAw3+CdkS3ZNILQh
zHI9Hemo+vKB9U2BSabppkKjzjjkf+0Sm76hSMiu/HFtYhqWOESryoCDJoqffY0Q
1VNt25aTxbj068QNUtnxQ7KQVLA+pG0smf+EBWlS1vBEAFbIas9d8c9b9sSEkTrr
TYQ90WIM8bGB6S/KLVoT1a7SnzabjoLc5Qf/SLDG5fu8dH8zckyeYKdRKSBJKvhx
tcBuHV4f7qsynQT+f2UYbESX/TLHwT5qFWZDHZ0YUOUIvb8n7JujVSGZO9/+ll/g
4ZIWhC1MlJgPObDwRkRd8NFOopgxMcMsDIZIoLbWKhHVq67hdbwpAq9K9WMmEhPn
PwIDAQAB
-----END PUBLIC KEY-----`;

export function isBogConfigured(): boolean {
  return Boolean(process.env.BOG_CLIENT_ID && process.env.BOG_CLIENT_SECRET);
}

export class BogApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly body: string
  ) {
    super(message);
    this.name = 'BogApiError';
  }
}

// ── Authentication: client_credentials token, reused until shortly before it expires ──

let cachedToken: { value: string; expiresAt: number } | null = null;

async function getAccessToken(): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) return cachedToken.value;
  if (!isBogConfigured()) throw new Error('BOG_CLIENT_ID / BOG_CLIENT_SECRET are not set.');

  const basic = Buffer.from(`${process.env.BOG_CLIENT_ID}:${process.env.BOG_CLIENT_SECRET}`).toString('base64');
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basic}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
    cache: 'no-store',
  });
  const text = await res.text();
  if (!res.ok) throw new BogApiError(`BOG authentication failed (${res.status})`, res.status, text);

  const data = JSON.parse(text) as { access_token?: string; expires_in?: number };
  if (!data.access_token) throw new BogApiError('BOG authentication returned no token', res.status, text);
  cachedToken = {
    value: data.access_token,
    expiresAt: Date.now() + Math.max(0, (data.expires_in ?? 300) * 1000),
  };
  return cachedToken.value;
}

async function bogFetch(url: string, init: RequestInit): Promise<unknown> {
  const call = async () =>
    fetch(url, {
      ...init,
      headers: { ...init.headers, Authorization: `Bearer ${await getAccessToken()}` },
      cache: 'no-store',
    });

  let res = await call();
  if (res.status === 401) {
    // Token revoked or expired early: get a fresh one and try once more.
    cachedToken = null;
    res = await call();
  }
  const text = await res.text();
  if (!res.ok) throw new BogApiError(`BOG request failed (${res.status}) ${url}`, res.status, text);
  return text ? JSON.parse(text) : {};
}

// ── Create order ──

export interface CreateOrderInput {
  /** Our own reference; the first 25 characters show on the payer's bank statement. */
  externalOrderId: string;
  callbackUrl: string;
  successUrl: string;
  failUrl: string;
  /** In GEL, at most 2 decimals. */
  amount: number;
  item: { productId: string; description: string };
  /** Minutes the payment page stays valid (2–1440). */
  ttlMinutes: number;
}

export interface CreatedOrder {
  orderId: string;
  redirectUrl: string;
}

export async function createOrder(input: CreateOrderInput): Promise<CreatedOrder> {
  const body = {
    callback_url: input.callbackUrl,
    external_order_id: input.externalOrderId,
    purchase_units: {
      currency: 'GEL',
      total_amount: input.amount,
      basket: [
        {
          product_id: input.item.productId,
          description: input.item.description,
          quantity: 1,
          unit_price: input.amount,
        },
      ],
    },
    redirect_urls: { success: input.successUrl, fail: input.failUrl },
    ttl: input.ttlMinutes,
    // No payment_method: the bank's page offers every method enabled for the shop
    // (card, Apple Pay, Google Pay, BOG internet bank, …).
  };

  const data = (await bogFetch(ORDERS_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept-Language': 'ka',
      'Idempotency-Key': randomUUID(),
    },
    body: JSON.stringify(body),
  })) as { id?: string; _links?: { redirect?: { href?: string } } };

  const orderId = data.id;
  const redirectUrl = data._links?.redirect?.href;
  if (!orderId || !redirectUrl) {
    throw new BogApiError('BOG order response had no id or redirect link', 200, JSON.stringify(data));
  }
  return { orderId, redirectUrl };
}

// ── Payment details (receipt) ──

/** The parts of the bank's payment details we use. All amounts arrive as strings. */
export interface BogReceipt {
  order_id: string;
  external_order_id?: string | null;
  order_status?: { key?: string; value?: string } | null;
  purchase_units?: {
    request_amount?: string;
    transfer_amount?: string;
    refund_amount?: string;
    currency_code?: string;
  } | null;
  payment_detail?: {
    transfer_method?: { key?: string; value?: string } | null;
    transaction_id?: string | null;
    card_type?: string | null;
    code?: string | null;
    code_description?: string | null;
  } | null;
  reject_reason?: string | null;
}

export async function getReceipt(orderId: string): Promise<BogReceipt> {
  return (await bogFetch(`${RECEIPT_URL}/${encodeURIComponent(orderId)}`, { method: 'GET' })) as BogReceipt;
}

// ── Callback signature ──

/**
 * True if `signature` (base64, from the Callback-Signature header) is the bank's SHA256withRSA
 * signature of `rawBody`. Must be checked on the body exactly as received, before parsing it.
 */
export function verifyCallbackSignature(
  rawBody: string,
  signature: string,
  publicKey: string = BOG_CALLBACK_PUBLIC_KEY
): boolean {
  try {
    const verifier = createVerify('RSA-SHA256');
    verifier.update(rawBody, 'utf8');
    verifier.end();
    return verifier.verify(publicKey, signature.trim(), 'base64');
  } catch {
    return false;
  }
}
