import Razorpay from 'razorpay';
import crypto from 'crypto';

// Initialize Razorpay instance
const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID!,
  key_secret: process.env.RAZORPAY_KEY_SECRET!,
});

/**
 * Create a Razorpay order
 * @param amount - Amount in paise (frontend sends rupees * 100)
 * @param currency - Currency code (default: INR)
 * @param receipt - Receipt ID for tracking
 * @returns Razorpay order object
 */
export async function createRazorpayOrder(
  amount: number,
  currency: string = 'INR',
  receipt?: string
) {
  try {
    console.log(`📦 Creating Razorpay order: Amount=${amount} paise (${amount / 100} INR), Receipt=${receipt}`);
    
    const options = {
      amount: Math.round(amount), // Amount is already in paise from frontend
      currency,
      receipt: receipt || `rcpt_${Date.now()}`,
      payment_capture: 1, // Auto-capture payment
    };

    const order = await razorpay.orders.create(options);
    console.log('✅ Razorpay order created:', order.id);
    
    return order;
  } catch (error: any) {
    console.error('❌ Error creating Razorpay order:', error);
    throw new Error(`Failed to create Razorpay order: ${error.message}`);
  }
}

/**
 * Verify Razorpay payment signature
 * @param orderId - Razorpay order ID
 * @param paymentId - Razorpay payment ID
 * @param signature - Razorpay signature from frontend
 * @returns boolean - True if signature is valid
 */
export function verifyRazorpaySignature(
  orderId: string,
  paymentId: string,
  signature: string
): boolean {
  try {
    console.log(`🔐 Verifying signature for order: ${orderId}, payment: ${paymentId}`);
    
    const keySecret = process.env.RAZORPAY_KEY_SECRET!;
    const generatedSignature = crypto
      .createHmac('sha256', keySecret)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');

    const isValid = generatedSignature === signature;
    
    if (isValid) {
      console.log('✅ Signature verified successfully');
    } else {
      console.error('❌ Signature verification failed');
      console.error('Expected:', generatedSignature);
      console.error('Received:', signature);
    }
    
    return isValid;
  } catch (error: any) {
    console.error('❌ Error verifying signature:', error);
    return false;
  }
}

/**
 * Fetch payment details from Razorpay
 * @param paymentId - Razorpay payment ID
 * @returns Payment object from Razorpay
 */
export async function getPaymentDetails(paymentId: string) {
  try {
    console.log(`🔍 Fetching payment details for: ${paymentId}`);
    
    const payment = await razorpay.payments.fetch(paymentId);
    console.log('✅ Payment details fetched:', {
      id: payment.id,
      status: payment.status,
      amount: payment.amount,
      method: payment.method,
    });
    
    return payment;
  } catch (error: any) {
    console.error('❌ Error fetching payment details:', error);
    throw new Error(`Failed to fetch payment details: ${error.message}`);
  }
}

/**
 * Verify if payment is successful (captured or authorized)
 * @param paymentId - Razorpay payment ID
 * @returns boolean - True if payment is successful
 */
export async function isPaymentSuccessful(paymentId: string): Promise<boolean> {
  try {
    const payment = await getPaymentDetails(paymentId);
    const successStatuses = ['captured', 'authorized'];
    return successStatuses.includes(payment.status);
  } catch (error) {
    return false;
  }
}

export default {
  createRazorpayOrder,
  verifyRazorpaySignature,
  getPaymentDetails,
  isPaymentSuccessful,
};
