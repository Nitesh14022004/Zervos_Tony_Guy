import crypto from 'crypto';
import Razorpay from 'razorpay';
import { getDb } from './db';
import { payments, subscriptions, invoices } from '../shared/schema';
import { eq, and } from 'drizzle-orm';
import { logger } from './logger';

/**
 * Initialize Razorpay instance
 */
let razorpayInstance: Razorpay.Razorpay | null = null;

export function getRazorpayInstance(): Razorpay.Razorpay {
  if (!razorpayInstance) {
    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;

    if (!keyId || !keySecret) {
      throw new Error('Razorpay credentials not configured');
    }

    razorpayInstance = new Razorpay({
      key_id: keyId,
      key_secret: keySecret,
    });
  }

  return razorpayInstance;
}

/**
 * Create a Razorpay order
 */
export async function createRazorpayOrder(
  amount: number, // in paise
  currency: string = 'INR',
  receipt: string,
  notes: Record<string, any> = {}
) {
  try {
    const razorpay = getRazorpayInstance();

    const order = await razorpay.orders.create({
      amount,
      currency,
      receipt,
      notes,
    });

    logger.info('Razorpay order created', {
      orderId: order.id,
      amount,
      currency,
    });

    return order;
  } catch (error) {
    logger.error('Failed to create Razorpay order', {
      error: error instanceof Error ? error.message : String(error),
      amount,
    });
    throw error;
  }
}

/**
 * Verify Razorpay payment signature
 */
export function verifyRazorpaySignature(
  orderId: string,
  paymentId: string,
  signature: string
): boolean {
  try {
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keySecret) {
      throw new Error('Razorpay key secret not configured');
    }

    const body = orderId + '|' + paymentId;
    const expectedSignature = crypto
      .createHmac('sha256', keySecret)
      .update(body)
      .digest('hex');

    const isValid = expectedSignature === signature;

    if (!isValid) {
      logger.warn('Invalid Razorpay signature', {
        orderId,
        paymentId,
      });
    }

    return isValid;
  } catch (error) {
    logger.error('Error verifying Razorpay signature', {
      error: error instanceof Error ? error.message : String(error),
    });
    return false;
  }
}

/**
 * Save payment to database
 */
export async function savePayment(
  userId: string,
  orderId: string,
  paymentId: string,
  signature: string,
  amount: number,
  currency: string = 'INR',
  subscriptionId?: string,
  metadata?: Record<string, any>
) {
  try {
    const db = getDb();

    const payment = await db
      .insert(payments)
      .values({
        userId,
        subscriptionId,
        razorpayOrderId: orderId,
        razorpayPaymentId: paymentId,
        razorpaySignature: signature,
        amount: String(amount),
        currency,
        status: 'completed',
        metadata: metadata || {},
      })
      .returning();

    logger.info('Payment saved to database', {
      paymentId: payment[0]?.id,
      razorpayPaymentId: paymentId,
      amount,
    });

    return payment[0];
  } catch (error) {
    logger.error('Failed to save payment', {
      error: error instanceof Error ? error.message : String(error),
      paymentId,
    });
    throw error;
  }
}

/**
 * Update subscription status after successful payment
 */
export async function activateSubscription(
  subscriptionId: string,
  planName: string,
  planPrice: string,
  billingCycle: string = 'monthly'
) {
  try {
    const db = getDb();

    // Calculate renewal date
    const startDate = new Date();
    const renewalDate = new Date(startDate);
    if (billingCycle === 'monthly') {
      renewalDate.setMonth(renewalDate.getMonth() + 1);
    } else if (billingCycle === 'yearly') {
      renewalDate.setFullYear(renewalDate.getFullYear() + 1);
    }

    const updatedSubscription = await db
      .update(subscriptions)
      .set({
        planName,
        planPrice,
        billingCycle,
        status: 'active',
        startDate: startDate.toISOString(),
        renewalDate: renewalDate.toISOString(),
        updatedAt: new Date().toISOString(),
      })
      .where(eq(subscriptions.id, subscriptionId))
      .returning();

    logger.info('Subscription activated', {
      subscriptionId,
      planName,
      status: 'active',
    });

    return updatedSubscription[0];
  } catch (error) {
    logger.error('Failed to activate subscription', {
      error: error instanceof Error ? error.message : String(error),
      subscriptionId,
    });
    throw error;
  }
}

/**
 * Get payment by Razorpay payment ID
 */
export async function getPaymentByRazorpayId(paymentId: string) {
  try {
    const db = getDb();

    const payment = await db
      .select()
      .from(payments)
      .where(eq(payments.razorpayPaymentId, paymentId));

    return payment[0];
  } catch (error) {
    logger.error('Failed to get payment', {
      error: error instanceof Error ? error.message : String(error),
      paymentId,
    });
    throw error;
  }
}

/**
 * Get payment history for user
 */
export async function getPaymentHistory(userId: string, limit: number = 10) {
  try {
    const db = getDb();

    const paymentHistory = await db
      .select()
      .from(payments)
      .where(eq(payments.userId, userId))
      .limit(limit);

    return paymentHistory;
  } catch (error) {
    logger.error('Failed to get payment history', {
      error: error instanceof Error ? error.message : String(error),
      userId,
    });
    throw error;
  }
}

/**
 * Handle failed payment
 */
export async function handleFailedPayment(
  userId: string,
  orderId: string,
  paymentId: string,
  errorDetails: Record<string, any>
) {
  try {
    const db = getDb();

    const payment = await db
      .insert(payments)
      .values({
        userId,
        razorpayOrderId: orderId,
        razorpayPaymentId: paymentId,
        amount: '0',
        currency: 'INR',
        status: 'failed',
        errorDetails,
      })
      .returning();

    logger.warn('Payment failed', {
      paymentId,
      orderId,
      errorDetails,
    });

    return payment[0];
  } catch (error) {
    logger.error('Failed to record failed payment', {
      error: error instanceof Error ? error.message : String(error),
      paymentId,
    });
    throw error;
  }
}

/**
 * Create invoice for payment
 */
export async function createInvoiceForPayment(
  userId: string,
  paymentId: string,
  amount: number,
  currency: string = 'INR',
  items: any[] = [],
  notes: string = ''
) {
  try {
    const db = getDb();

    // Generate invoice number
    const invoiceNumber = `INV-${Date.now()}`;
    const billDate = new Date().toISOString();
    const dueDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(); // 30 days from now

    const invoice = await db
      .insert(invoices)
      .values({
        userId,
        paymentId,
        invoiceNumber,
        amount: String(amount),
        currency,
        status: 'paid',
        billDate,
        dueDate,
        items: items.length > 0 ? items : [{ name: 'Subscription', rate: amount / 100, quantity: 1, total: amount / 100 }],
        notes,
      })
      .returning();

    logger.info('Invoice created', {
      invoiceNumber,
      paymentId,
      amount,
    });

    return invoice[0];
  } catch (error) {
    logger.error('Failed to create invoice', {
      error: error instanceof Error ? error.message : String(error),
      paymentId,
    });
    throw error;
  }
}

/**
 * Refund payment
 */
export async function refundPayment(paymentId: string, amount?: number, notes?: string) {
  try {
    const razorpay = getRazorpayInstance();
    const db = getDb();

    // Get payment from database
    const payment = await getPaymentByRazorpayId(paymentId);
    if (!payment) {
      throw new Error('Payment not found');
    }

    // Create refund
    const refund = await razorpay.payments.refund(paymentId, {
      amount,
      notes,
    });

    // Update payment status
    await db
      .update(payments)
      .set({
        status: 'refunded',
        updatedAt: new Date().toISOString(),
      })
      .where(eq(payments.razorpayPaymentId, paymentId));

    logger.info('Payment refunded', {
      paymentId,
      refundId: refund.id,
      amount,
    });

    return refund;
  } catch (error) {
    logger.error('Failed to refund payment', {
      error: error instanceof Error ? error.message : String(error),
      paymentId,
    });
    throw error;
  }
}
