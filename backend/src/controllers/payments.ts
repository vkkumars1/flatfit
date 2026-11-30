// Request handlers for paid plans: create an order, confirm a payment (webhook or direct verify), and a mock confirm for demos.

import type { Request, Response, NextFunction } from 'express';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { prisma } from '../lib/prisma.js';
import { env } from '../config/env.js';
import { BadRequest, Forbidden, Unauthorized } from '../lib/errors.js';
import { PLAN_PRICES, isMockMode, getRazorpay, verifyWebhookSignature } from '../services/payments.js';
import { randomUUID } from 'node:crypto';

/**
 * POST /payments/order: creates a payment order for a paid plan.
 * In mock mode we make a fake order id. Otherwise we create a real Razorpay order.
 */
export async function createOrder(req: Request, res: Response, next: NextFunction) {
  try {
    const u = (req as any).user;
    const { plan } = req.body as { plan: 'VERIFIED' | 'BOOST' };
    const amount = PLAN_PRICES[plan];
    if (isMockMode()) {
      const orderId = `mock_${randomUUID()}`;
      await prisma.payment.create({ data: { userId: u.id, plan, amount, razorpayOrderId: orderId } });
      res.json({ orderId, amount, keyId: 'mock', mock: true });
      return;
    }
    const r = await getRazorpay();
    const order = await r.orders.create({ amount, currency: 'INR', notes: { userId: u.id, plan } });
    await prisma.payment.create({ data: { userId: u.id, plan, amount, razorpayOrderId: order.id } });
    res.json({ orderId: order.id, amount, keyId: env.RAZORPAY_KEY_ID });
  } catch (e) {
    next(e);
  }
}

/**
 * POST /payments/webhook: called by Razorpay when a payment is captured.
 * We check the signature on the raw body, then mark the payment paid and upgrade the plan.
 * Already paid orders are skipped, so repeated webhooks are safe.
 */
export async function webhook(req: Request, res: Response, next: NextFunction) {
  try {
    const sig = req.headers['x-razorpay-signature'] as string | undefined;
    if (!sig) throw BadRequest('Missing signature');
    const raw = (req as any).rawBody ?? Buffer.alloc(0);
    if (!verifyWebhookSignature(raw, sig)) throw BadRequest('Bad signature');
    const body = JSON.parse(raw.toString('utf8'));
    if (body.event === 'payment.captured') {
      const payment = body.payload.payment.entity;
      const orderId = payment.order_id;
      const row = await prisma.payment.findUnique({ where: { razorpayOrderId: orderId } });
      if (row && row.status !== 'PAID') {
        await prisma.$transaction([
          prisma.payment.update({
            where: { id: row.id },
            data: { status: 'PAID', razorpayPaymentId: payment.id },
          }),
          prisma.user.update({ where: { id: row.userId }, data: { plan: row.plan } }),
        ]);
      }
    }
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
}

/**
 * POST /payments/verify: checks a payment right after checkout.
 * The app calls this from the checkout callback, so it can show the new plan at once instead of
 * waiting for the webhook. The HMAC check stops forged requests, because only Razorpay and we know RAZORPAY_KEY_SECRET.
 */
export async function verifyPayment(req: Request, res: Response, next: NextFunction) {
  try {
    const u = (req as any).user;
    const { orderId, paymentId, signature } = req.body as {
      orderId: string;
      paymentId: string;
      signature: string;
    };
    if (isMockMode()) throw Forbidden('Verify unavailable in mock mode');
    // Compare signatures in constant time so timing does not leak anything.
    const expected = createHmac('sha256', env.RAZORPAY_KEY_SECRET)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');
    const a = Buffer.from(expected, 'utf8');
    const b = Buffer.from(signature, 'utf8');
    if (a.length !== b.length || !timingSafeEqual(a, b)) throw Unauthorized('Bad signature');
    const row = await prisma.payment.findUnique({ where: { razorpayOrderId: orderId } });
    if (!row || row.userId !== u.id) throw BadRequest('Order not found');
    if (row.status !== 'PAID') {
      await prisma.$transaction([
        prisma.payment.update({
          where: { id: row.id },
          data: { status: 'PAID', razorpayPaymentId: paymentId },
        }),
        prisma.user.update({ where: { id: u.id }, data: { plan: row.plan } }),
      ]);
    }
    res.json({ ok: true, plan: row.plan });
  } catch (e) {
    next(e);
  }
}

/** POST /payments/mock-confirm: marks a mock order as paid. Only works in demo mode with mock payments. */
export async function mockConfirm(req: Request, res: Response, next: NextFunction) {
  try {
    if (!env.DEMO_MODE || !isMockMode()) throw Forbidden('Mock confirm disabled');
    const u = (req as any).user;
    const { orderId } = req.body as { orderId: string };
    const row = await prisma.payment.findUnique({ where: { razorpayOrderId: orderId } });
    if (!row || row.userId !== u.id) throw BadRequest('Order not found');
    await prisma.$transaction([
      prisma.payment.update({
        where: { id: row.id },
        data: { status: 'PAID', razorpayPaymentId: `mockp_${Date.now()}` },
      }),
      prisma.user.update({ where: { id: u.id }, data: { plan: row.plan } }),
    ]);
    res.json({ ok: true, plan: row.plan });
  } catch (e) {
    next(e);
  }
}
