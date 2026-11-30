// Payment routes: create an order, verify a payment, the Razorpay webhook and a mock confirm for demos.

import { Router, type RequestHandler } from 'express';
import { requireAuth } from '../middleware/requireAuth.js';
import { validate } from '../middleware/validate.js';
import { paymentOrderSchema, paymentVerifySchema } from '../validators/payments.js';
import { createOrder, webhook, verifyPayment, mockConfirm } from '../controllers/payments.js';

/**
 * Middleware that saves the raw request body on req.rawBody.
 * Razorpay signs the raw bytes, so we need them before the JSON parser runs.
 */
export const rawWebhookBody: RequestHandler = (req, _res, next) => {
  const chunks: Buffer[] = [];
  req.on('data', (c: Buffer) => chunks.push(c));
  req.on('end', () => {
    (req as any).rawBody = Buffer.concat(chunks);
    next();
  });
  req.on('error', next);
};

/** Route list. The webhook is called by Razorpay, so it has no user login. The others need a logged-in user. */
export const paymentsRouter = Router();
paymentsRouter.post('/order', requireAuth, validate(paymentOrderSchema), createOrder);
paymentsRouter.post('/verify', requireAuth, validate(paymentVerifySchema), verifyPayment);
paymentsRouter.post('/webhook', webhook);
paymentsRouter.post('/mock-confirm', requireAuth, mockConfirm);
