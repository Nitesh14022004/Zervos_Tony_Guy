import type { Express, Request, Response } from "express";
import { supabaseAuthMiddleware } from "../auth";
import { createRazorpayOrder } from "../razorpay-service";
import { logger } from "../logger";

export function registerRazorpayRoutes(app: Express) {
  /*
   * POST /api/razorpay/create-order
   * Create a Razorpay order for subscription payment
   */
  app.post("/api/razorpay/create-order", supabaseAuthMiddleware, async (req: Request, res: Response) => {
    try {
      const userId = req.user?.userId;
      
      if (!userId) {
        return res.status(401).json({ error: "User not authenticated" });
      }

      const { amount, currency = 'INR', receipt } = req.body;

      if (!amount || amount <= 0) {
        return res.status(400).json({ error: "Invalid amount" });
      }

      console.log('💰 Creating Razorpay order:', { userId, amount, currency, receipt });

      // Create Razorpay order
      const order = await createRazorpayOrder(amount, currency, receipt);

      logger.info("Razorpay order created", {
        orderId: order.id,
        amount: order.amount,
        currency: order.currency,
        userId,
      });

      return res.json({
        id: order.id,
        amount: order.amount,
        currency: order.currency,
        receipt: order.receipt,
      });

    } catch (error: any) {
      console.error('❌ Error creating Razorpay order:', error);
      logger.error("Error creating Razorpay order", {
        error: error instanceof Error ? error.message : String(error),
      });
      return res.status(500).json({ 
        error: "Failed to create payment order",
        message: error.message 
      });
    }
  });
}
