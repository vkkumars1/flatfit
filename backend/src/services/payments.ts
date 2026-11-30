// Razorpay helpers: plan prices, mock mode check, the client and webhook signature checks.

import { env } from '../config/env.js';
import crypto from 'node:crypto';

/** Plan prices in paise (Razorpay's smallest unit). 19900 is Rs 199 and 29900 is Rs 299. */
export const PLAN_PRICES = { VERIFIED: 19900, BOOST: 29900 } as const;

/** True when Razorpay keys are missing, so payments run in mock mode. */
export function isMockMode(): boolean {
  return !env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET;
}

// The Razorpay client, created on first use.
let rzp: any = null;

/**
 * Returns the Razorpay client, or null in mock mode.
 * The package is loaded only when needed, so mock mode never touches it.
 */
export async function getRazorpay() {
  if (isMockMode()) return null;
  if (!rzp) {
    const mod = await import('razorpay');
    const Razorpay = (mod as any).default ?? mod;
    rzp = new Razorpay({ key_id: env.RAZORPAY_KEY_ID!, key_secret: env.RAZORPAY_KEY_SECRET! });
  }
  return rzp;
}

/** Checks the Razorpay webhook signature (HMAC SHA256 of the raw body) in constant time. */
export function verifyWebhookSignature(rawBody: Buffer | string, signature: string): boolean {
  if (!env.RAZORPAY_WEBHOOK_SECRET) return false;
  const expected = crypto
    .createHmac('sha256', env.RAZORPAY_WEBHOOK_SECRET)
    .update(rawBody as any)
    .digest('hex');
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
}
