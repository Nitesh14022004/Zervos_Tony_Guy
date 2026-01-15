import type { Express, Request, Response } from "express";
import { supabaseAuthMiddleware } from "../auth";
import { z } from "zod";
import { logger } from "../logger";
import {
  createRazorpayOrder,
  verifyRazorpaySignature,
  getPaymentDetails,
} from "../razorpay-service";
import { supabaseClient as supabase } from "../supabase-service";

// Validation schemas
const createOrderSchema = z.object({
  amount: z.number().min(0.01, "Amount must be greater than 0"),
  currency: z.string().default("INR"),
  appointmentId: z.string().optional(),
});

const verifyPaymentSchema = z.object({
  razorpay_order_id: z.string().min(1, "Order ID is required"),
  razorpay_payment_id: z.string().min(1, "Payment ID is required"),
  razorpay_signature: z.string().min(1, "Signature is required"),
  appointmentData: z.object({
    id: z.string().optional(),
    workspaceId: z.string(),
    customerName: z.string(),
    email: z.string().email(),
    phone: z.string(),
    serviceName: z.string(),
    startTime: z.string(),
    endTime: z.string(),
    date: z.string(),
    duration: z.number(),
    amount: z.string(),
    currency: z.string().optional(),
    paymentMethod: z.string(),
    status: z.string().optional(),
    notes: z.any().optional(),
  }),
});

export function registerPaymentRoutes(app: Express) {
  /**
   * POST /api/payments/create-order
   * Create a Razorpay order for payment
   */
  app.post("/api/payments/create-order", supabaseAuthMiddleware, async (req: Request, res: Response): Promise<any> => {
    try {
      const validation = createOrderSchema.safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({
          success: false,
          message: validation.error.errors[0].message,
        });
      }

      const { amount, currency, appointmentId } = validation.data;

      console.log(`💳 Creating order for amount: ${amount} ${currency}, appointment: ${appointmentId}`);

      const order = await createRazorpayOrder(amount, currency, `apt_${appointmentId || Date.now()}`);

      if (supabase) {
        const { data: payment, error } = await supabase
          .from('payments')
          .insert({
            user_id: req.user?.userId,
            razorpay_order_id: order.id,
            amount,
            currency,
            status: 'created',
            appointment_id: appointmentId,
            workspace_id: req.user?.userId,
            created_at: new Date().toISOString(),
          })
          .select()
          .single();

        if (error) {
          console.error('❌ Error storing payment record:', error);
        }
      }

      console.log('✅ Order created:', order.id);

      return res.json({
        success: true,
        order: {
          id: order.id,
          amount: order.amount,
          currency: order.currency,
          receipt: order.receipt,
        },
      });
    } catch (error: any) {
      console.error('❌ Error in create-order:', error);
      return res.status(500).json({
        success: false,
        message: error.message || 'Failed to create payment order',
      });
    }
  });

  /**
   * POST /api/payments/verify-and-create-appointment
   * Verify payment signature and create appointment
   */
  app.post("/api/payments/verify-and-create-appointment", supabaseAuthMiddleware, async (req: Request, res: Response): Promise<any> => {
    try {
      const validation = verifyPaymentSchema.safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({
          success: false,
          message: validation.error.errors[0].message,
        });
      }

      const {
        razorpay_order_id,
        razorpay_payment_id,
        razorpay_signature,
        appointmentData,
      } = validation.data;

      console.log('🔐 Verifying payment and creating appointment...');

      const isSignatureValid = verifyRazorpaySignature(
        razorpay_order_id,
        razorpay_payment_id,
        razorpay_signature
      );

      if (!isSignatureValid) {
        return res.status(400).json({
          success: false,
          message: 'Invalid payment signature',
        });
      }

      const paymentDetails = await getPaymentDetails(razorpay_payment_id);

      if (!['captured', 'authorized'].includes(paymentDetails.status)) {
        return res.status(400).json({
          success: false,
          message: `Payment not successful. Status: ${paymentDetails.status}`,
        });
      }

      if (supabase) {
        await supabase
          .from('payments')
          .update({
            razorpay_payment_id,
            razorpay_signature,
            status: paymentDetails.status,
            payment_method: paymentDetails.method,
            payment_date: new Date().toISOString(),
            razorpay_response: paymentDetails,
            customer_name: appointmentData.customerName,
            customer_email: appointmentData.email,
            customer_phone: appointmentData.phone,
            updated_at: new Date().toISOString(),
          })
          .eq('razorpay_order_id', razorpay_order_id);

        const appointmentPayload = {
          ...appointmentData,
          id: appointmentData.id || `apt_${Date.now()}`,
          workspace_id: appointmentData.workspaceId,
          customer_name: appointmentData.customerName,
          service_name: appointmentData.serviceName,
          start_time: appointmentData.startTime,
          end_time: appointmentData.endTime,
          payment_status: 'paid',
          notes: {
            ...(appointmentData.notes || {}),
            razorpay_order_id,
            razorpay_payment_id,
          },
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };

        const { data: appointment, error: appointmentError } = await supabase
          .from('appointments')
          .insert(appointmentPayload)
          .select()
          .single();

        if (appointmentError) {
          console.error('❌ Error creating appointment:', appointmentError);
          return res.status(500).json({
            success: false,
            message: 'Payment successful but failed to create appointment',
            paymentId: razorpay_payment_id,
          });
        }

        await supabase
          .from('payments')
          .update({ appointment_id: appointment.id })
          .eq('razorpay_payment_id', razorpay_payment_id);

        console.log('✅ Appointment created:', appointment.id);

        return res.json({
          success: true,
          message: 'Payment verified and appointment created',
          appointment,
          payment: {
            orderId: razorpay_order_id,
            paymentId: razorpay_payment_id,
            status: paymentDetails.status,
            amount: paymentDetails.amount / 100,
            method: paymentDetails.method,
          },
        });
      }

      return res.status(500).json({
        success: false,
        message: 'Supabase not configured',
      });
    } catch (error: any) {
      console.error('❌ Error in verify-and-create-appointment:', error);
      return res.status(500).json({
        success: false,
        message: error.message || 'Failed to verify payment',
      });
    }
  });

  /**
   * GET /api/razorpay/config
   * Fetch Razorpay configuration for frontend
   */
  app.get("/api/razorpay/config", async (_req: Request, res: Response) => {
    try {
      const keyId = process.env.RAZORPAY_KEY_ID;
      if (!keyId) {
        return res.status(500).json({ error: "Razorpay not configured" });
      }
      return res.json({ key: keyId });
    } catch (error: any) {
      logger.error("Error fetching Razorpay config", { error: error.message });
      return res.status(500).json({ error: "Failed to fetch config" });
    }
  });
}

