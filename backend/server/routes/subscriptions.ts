import type { Express, Request, Response } from "express";
import { authMiddleware, supabaseAuthMiddleware } from "../auth";
import { z } from "zod";
import { logger } from "../logger";
import { getDb } from "../db";
import { subscriptions } from "../../shared/schema";
import { eq } from "drizzle-orm";
import { supabaseClient as supabase } from "../supabase-service";
import { verifyRazorpaySignature } from "../razorpay-service";

// Validation schemas
const createSubscriptionSchema = z.object({
  planName: z.enum(["Basic", "Professional", "Enterprise"]),
  planPrice: z.string().min(1),
  billingCycle: z.enum(["monthly", "yearly"]).default("monthly"),
  features: z.array(z.string()).default([]),
});

const updateSubscriptionSchema = z.object({
  planName: z.string().optional(),
  planPrice: z.string().optional(),
  billingCycle: z.enum(["monthly", "yearly"]).optional(),
  status: z.enum(["active", "inactive", "cancelled", "past_due"]).optional(),
  features: z.array(z.string()).optional(),
});

const cancelSubscriptionSchema = z.object({
  reason: z.string().optional(),
});

// Predefined plans
const plans = {
  Basic: {
    price: "49900", // 499 INR in paise
    features: [
      "Online Booking",
      "Staff Management",
      "Basic POS",
      "1 User Login",
      "Email Support",
    ],
  },
  Professional: {
    price: "99900", // 999 INR in paise
    features: [
      "Online Booking",
      "Staff Management",
      "Advanced POS",
      "5 User Logins",
      "Loyalty System",
      "Review System",
      "Priority Support",
    ],
  },
  Enterprise: {
    price: "199900", // 1999 INR in paise
    features: [
      "Online Booking",
      "Staff Management",
      "Advanced POS",
      "Unlimited User Logins",
      "Loyalty System",
      "Review System",
      "Inventory Management",
      "Custom Domain",
      "HRMS",
      "Gift Cards",
      "24/7 Support",
    ],
  },
};

export function registerSubscriptionRoutes(app: Express) {
  /**
   * GET /api/subscriptions/plans
   * Get available subscription plans from Supabase
   */
  app.get("/api/subscriptions/plans", async (_req: Request, res: Response) => {
    try {
      console.log('📋 Fetching subscription plans from Supabase...');
      
      const { data, error } = await supabase
        .from("subscription_plans")
        .select("*")
        .eq("is_active", true)
        .order("display_order", { ascending: true });

      if (error) {
        console.error('❌ Error fetching subscription plans:', error);
        throw error;
      }

      console.log(`✅ Found ${data?.length || 0} subscription plans`);

      return res.json({
        success: true,
        plans: data || [],
      });
    } catch (error) {
      logger.error("Error fetching subscription plans", {
        error: error instanceof Error ? error.message : String(error),
      });
      return res.status(500).json({ 
        error: "Failed to fetch subscription plans",
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  /**
   * POST /api/subscriptions
   * Create a new subscription
   */
  app.post(
    "/api/subscriptions",
    authMiddleware,
    async (req: Request, res: Response) => {
      try {
        const userId = (req as any).userId;
        const body = createSubscriptionSchema.parse(req.body);

        const db = getDb();

        const subscription = await db
          .insert(subscriptions)
          .values({
            userId,
            planName: body.planName,
            planPrice: body.planPrice,
            billingCycle: body.billingCycle,
            status: "active",
            features: body.features,
            startDate: new Date().toISOString(),
          })
          .returning();

        logger.info("Subscription created", {
          subscriptionId: subscription[0]?.id,
          userId,
          planName: body.planName,
        });

        return res.json({
          success: true,
          subscription: subscription[0],
          message: "Subscription created successfully",
        });
      } catch (error) {
        logger.error("Error creating subscription", {
          error: error instanceof Error ? error.message : String(error),
        });

        if (error instanceof z.ZodError) {
          return res.status(400).json({
            error: "Validation failed",
            details: error.errors,
          });
        }

        return res.status(500).json({ error: "Failed to create subscription" });
      }
    }
  );

  /**
   * GET /api/subscriptions/current
   * Get current active subscription for user
   */
  app.get(
    "/api/subscriptions/current",
    authMiddleware,
    async (req: Request, res: Response) => {
      try {
        const userId = (req as any).userId;
        const db = getDb();

        const subscription = await db
          .select()
          .from(subscriptions)
          .where(eq(subscriptions.userId, userId));

        if (!subscription.length) {
          return res.json({
            success: true,
            subscription: null,
            message: "No active subscription found",
          });
        }

        return res.json({
          success: true,
          subscription: subscription[0],
        });
      } catch (error) {
        logger.error("Error fetching current subscription", {
          error: error instanceof Error ? error.message : String(error),
        });
        return res
          .status(500)
          .json({ error: "Failed to fetch subscription" });
      }
    }
  );

  /**
   * GET /api/subscriptions/:subscriptionId
   * Get subscription details
   */
  app.get(
    "/api/subscriptions/:subscriptionId",
    authMiddleware,
    async (req: Request, res: Response) => {
      try {
        const userId = (req as any).userId;
        const { subscriptionId } = req.params;
        const db = getDb();

        const subscription = await db
          .select()
          .from(subscriptions)
          .where(eq(subscriptions.id, subscriptionId));

        if (!subscription.length) {
          return res.status(404).json({ error: "Subscription not found" });
        }

        if (subscription[0].userId !== userId) {
          return res
            .status(403)
            .json({ error: "Unauthorized to view this subscription" });
        }

        return res.json({
          success: true,
          subscription: subscription[0],
        });
      } catch (error) {
        logger.error("Error fetching subscription", {
          error: error instanceof Error ? error.message : String(error),
        });
        return res
          .status(500)
          .json({ error: "Failed to fetch subscription" });
      }
    }
  );

  /**
   * PATCH /api/subscriptions/:subscriptionId
   * Update subscription
   */
  app.patch(
    "/api/subscriptions/:subscriptionId",
    authMiddleware,
    async (req: Request, res: Response) => {
      try {
        const userId = (req as any).userId;
        const { subscriptionId } = req.params;
        const body = updateSubscriptionSchema.parse(req.body);
        const db = getDb();

        // Verify user owns this subscription
        const subscription = await db
          .select()
          .from(subscriptions)
          .where(eq(subscriptions.id, subscriptionId));

        if (!subscription.length) {
          return res.status(404).json({ error: "Subscription not found" });
        }

        if (subscription[0].userId !== userId) {
          return res
            .status(403)
            .json({ error: "Unauthorized to update this subscription" });
        }

        // Update subscription
        const updated = await db
          .update(subscriptions)
          .set({
            ...body,
            updatedAt: new Date().toISOString(),
          })
          .where(eq(subscriptions.id, subscriptionId))
          .returning();

        logger.info("Subscription updated", {
          subscriptionId,
          userId,
        });

        return res.json({
          success: true,
          subscription: updated[0],
          message: "Subscription updated successfully",
        });
      } catch (error) {
        logger.error("Error updating subscription", {
          error: error instanceof Error ? error.message : String(error),
        });

        if (error instanceof z.ZodError) {
          return res.status(400).json({
            error: "Validation failed",
            details: error.errors,
          });
        }

        return res
          .status(500)
          .json({ error: "Failed to update subscription" });
      }
    }
  );

  /**
   * POST /api/subscriptions/:subscriptionId/cancel
   * Cancel subscription
   */
  app.post(
    "/api/subscriptions/:subscriptionId/cancel",
    authMiddleware,
    async (req: Request, res: Response) => {
      try {
        const userId = (req as any).userId;
        const { subscriptionId } = req.params;
        const body = cancelSubscriptionSchema.parse(req.body);
        const db = getDb();

        // Verify user owns this subscription
        const subscription = await db
          .select()
          .from(subscriptions)
          .where(eq(subscriptions.id, subscriptionId));

        if (!subscription.length) {
          return res.status(404).json({ error: "Subscription not found" });
        }

        if (subscription[0].userId !== userId) {
          return res
            .status(403)
            .json({ error: "Unauthorized to cancel this subscription" });
        }

        // Cancel subscription
        const updated = await db
          .update(subscriptions)
          .set({
            status: "cancelled",
            cancellationDate: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          })
          .where(eq(subscriptions.id, subscriptionId))
          .returning();

        logger.info("Subscription cancelled", {
          subscriptionId,
          userId,
          reason: body.reason,
        });

        return res.json({
          success: true,
          subscription: updated[0],
          message: "Subscription cancelled successfully",
        });
      } catch (error) {
        logger.error("Error cancelling subscription", {
          error: error instanceof Error ? error.message : String(error),
        });

        if (error instanceof z.ZodError) {
          return res.status(400).json({
            error: "Validation failed",
            details: error.errors,
          });
        }

        return res
          .status(500)
          .json({ error: "Failed to cancel subscription" });
      }
    }
  );

  /**
   * GET /api/subscriptions/features/:planName
   * Check features available in a plan
   */
  app.get(
    "/api/subscriptions/features/:planName",
    async (req: Request, res: Response) => {
      try {
        const { planName } = req.params;

        const planKey = Object.keys(plans).find(
          (key) => key.toLowerCase() === planName.toLowerCase()
        );

        if (!planKey) {
          return res
            .status(404)
            .json({ error: "Plan not found" });
        }

        const plan = plans[planKey as keyof typeof plans];

        return res.json({
          success: true,
          planName: planKey,
          features: plan.features,
          price: parseInt(plan.price) / 100,
        });
      } catch (error) {
        logger.error("Error fetching plan features", {
          error: error instanceof Error ? error.message : String(error),
        });
        return res
          .status(500)
          .json({ error: "Failed to fetch plan features" });
      }
    }
  );

  /**
   * POST /api/subscriptions/purchase
   * Process subscription purchase and store in Supabase
   */
  app.post("/api/subscriptions/purchase", supabaseAuthMiddleware, async (req: Request, res: Response) => {
    try {
      const userId = req.user?.userId;
      
      if (!userId) {
        return res.status(401).json({ error: "User not authenticated" });
      }

      const {
        planId,
        billingCycle,
        paymentMethod,
        amount,
        email,
        phone,
        gstNumber,
        companyName,
        paymentDetails
      } = req.body;

      console.log('💳 Processing subscription purchase:', { userId, planId, billingCycle, amount });

      // Verify Razorpay payment if payment method is razorpay
      if (paymentMethod === 'razorpay' && paymentDetails) {
        const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = paymentDetails;
        
        if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
          console.error('❌ Missing Razorpay payment details');
          return res.status(400).json({ error: "Missing Razorpay payment details" });
        }

        // Verify signature
        const isValidSignature = verifyRazorpaySignature(
          razorpay_order_id,
          razorpay_payment_id,
          razorpay_signature
        );

        if (!isValidSignature) {
          console.error('❌ Invalid Razorpay signature');
          return res.status(400).json({ error: "Invalid payment signature" });
        }

        console.log('✅ Razorpay payment verified successfully');
      }

      // Fetch plan details from subscription_plans table
      const { data: planData, error: planError } = await supabase
        .from("subscription_plans")
        .select("*")
        .eq("plan_id", planId)
        .single();

      if (planError || !planData) {
        console.error('❌ Plan not found:', planId);
        return res.status(404).json({ error: "Plan not found" });
      }

      const price = billingCycle === 'monthly' ? planData.monthly_price : planData.annual_price;
      const renewalDate = new Date();
      renewalDate.setDate(renewalDate.getDate() + (billingCycle === 'monthly' ? 30 : 365));

      // Generate transaction ID
      const transactionId = `TXN_${Date.now()}_${Math.random().toString(36).substr(2, 9).toUpperCase()}`;

      // Insert subscription into Supabase
      const { data: subscription, error: subscriptionError } = await supabase
        .from("subscriptions")
        .insert([{
          user_id: userId,
          plan_name: planData.name,
          plan_price: price.toString(),
          billing_cycle: billingCycle,
          status: 'active',
          start_date: new Date().toISOString(),
          renewal_date: renewalDate.toISOString(),
          features: planData.features,
          email: email || null,
          phone: phone || null,
          gst_number: gstNumber || null,
          company_name: companyName || null,
        }])
        .select()
        .single();

      if (subscriptionError) {
        console.error('❌ Error creating subscription:', subscriptionError);
        throw subscriptionError;
      }

      console.log('✅ Subscription created successfully:', subscription.id);

      // Log payment details (in production, integrate with actual payment gateway)
      logger.info("Subscription purchase completed", {
        subscriptionId: subscription.id,
        userId,
        planName: planData.name,
        amount,
        billingCycle,
        paymentMethod,
        transactionId,
      });

      return res.json({
        success: true,
        subscription,
        transactionId,
        message: "Subscription activated successfully"
      });

    } catch (error: any) {
      console.error('❌ Error processing subscription purchase:', error);
      logger.error("Error processing subscription purchase", {
        error: error instanceof Error ? error.message : String(error),
      });
      return res.status(500).json({ 
        error: "Failed to process subscription",
        message: error.message 
      });
    }
  });}