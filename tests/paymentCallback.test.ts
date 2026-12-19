import { createSign } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

// The callback route: signature check on the raw body, then a fresh check with the bank (syncPayment).

// vi.mock factories run before this file's other code, so shared values are made in vi.hoisted.
const h = await vi.hoisted(async () => {
  const { generateKeyPairSync } = await import('node:crypto');
  // A key pair standing in for the bank's, so we can sign test callbacks.
  const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  return {
    privateKey,
    testPublicPem: publicKey.export({ type: 'spki', format: 'pem' }).toString(),
    syncPayment: vi.fn(async (ref: string) => ({ ref })),
    findRefByOrderId: vi.fn(async (orderId: string): Promise<string | null> =>
      orderId === 'bog-1' ? 'TFA-261220-ABCDEF' : null
    ),
  };
});
const { syncPayment, findRefByOrderId } = h;

vi.mock('@sentry/nextjs', () => ({ captureException: vi.fn(), captureMessage: vi.fn() }));
vi.mock('@/lib/server/payments', () => ({ syncPayment: h.syncPayment, findRefByOrderId: h.findRefByOrderId }));
vi.mock('@/lib/server/bog', async (importOriginal) => {
  const real = await importOriginal<typeof import('@/lib/server/bog')>();
  return {
    ...real,
    verifyCallbackSignature: (raw: string, sig: string) => real.verifyCallbackSignature(raw, sig, h.testPublicPem),
  };
});

function sign(body: string) {
  const s = createSign('RSA-SHA256');
  s.update(body);
  return s.sign(h.privateKey, 'base64');
}

function callback(body: string, signature?: string) {
  return new NextRequest('https://example.ge/api/payments/callback', {
    method: 'POST',
    body,
    headers: { 'Content-Type': 'application/json', ...(signature ? { 'Callback-Signature': signature } : {}) },
  });
}

const BODY = JSON.stringify({
  event: 'order_payment',
  zoned_request_time: '2026-12-20T10:00:00.000000Z',
  body: { order_id: 'bog-1', external_order_id: 'TFA-261220-ABCDEF', order_status: { key: 'completed' } },
});

describe('POST /api/payments/callback', () => {
  beforeEach(() => {
    syncPayment.mockClear();
    findRefByOrderId.mockClear();
  });

  it('accepts a correctly signed callback and re-checks the order with the bank', async () => {
    const { POST } = await import('@/app/api/payments/callback/route');
    const res = await POST(callback(BODY, sign(BODY)));
    expect(res.status).toBe(200);
    expect(syncPayment).toHaveBeenCalledWith('TFA-261220-ABCDEF');
  });

  it('rejects a callback whose body was changed after signing', async () => {
    const { POST } = await import('@/app/api/payments/callback/route');
    const tampered = BODY.replace('completed', 'completed ');
    const res = await POST(callback(tampered, sign(BODY)));
    expect(res.status).toBe(400);
    expect(syncPayment).not.toHaveBeenCalled();
  });

  it('finds our reference from the bank order id when external_order_id is missing', async () => {
    const { POST } = await import('@/app/api/payments/callback/route');
    const body = JSON.stringify({ event: 'order_payment', body: { order_id: 'bog-1' } });
    const res = await POST(callback(body, sign(body)));
    expect(res.status).toBe(200);
    expect(findRefByOrderId).toHaveBeenCalledWith('bog-1');
    expect(syncPayment).toHaveBeenCalledWith('TFA-261220-ABCDEF');
  });

  it('ignores orders that are not ours without asking the bank to retry', async () => {
    const { POST } = await import('@/app/api/payments/callback/route');
    const body = JSON.stringify({ event: 'order_payment', body: { order_id: 'someone-else' } });
    const res = await POST(callback(body, sign(body)));
    expect(res.status).toBe(200);
    expect(syncPayment).not.toHaveBeenCalled();
  });

  it('answers 500 when the bank cannot be reached, so the bank retries', async () => {
    syncPayment.mockRejectedValueOnce(new Error('network down'));
    const { POST } = await import('@/app/api/payments/callback/route');
    const res = await POST(callback(BODY, sign(BODY)));
    expect(res.status).toBe(500);
  });

  it("verifies signatures with the bank's published key by default", async () => {
    const { verifyCallbackSignature, BOG_CALLBACK_PUBLIC_KEY } = await vi.importActual<typeof import('@/lib/server/bog')>('@/lib/server/bog');
    expect(BOG_CALLBACK_PUBLIC_KEY).toContain('BEGIN PUBLIC KEY');
    // A signature from our test key is not the bank's.
    expect(verifyCallbackSignature(BODY, sign(BODY))).toBe(false);
    expect(verifyCallbackSignature(BODY, 'not-base64!')).toBe(false);
  });
});
