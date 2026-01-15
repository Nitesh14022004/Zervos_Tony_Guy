import type { Express, Request } from "express";
import { supabaseAuthMiddleware } from "../auth";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;

function getAuthenticatedSupabaseClient(token: string, userId?: string) {
  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error("Supabase credentials not configured");
  }
  const client = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    }
  });
  
  const user = userId ? {
    id: userId,
    email: `user_${userId}@internal`,
    user_metadata: {},
    app_metadata: {},
    aud: 'authenticated',
    created_at: new Date().toISOString(),
  } : {} as any;
  
  client.auth.setSession({
    access_token: token,
    refresh_token: token,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    token_type: 'bearer',
    user: user as any,
  } as any);
  return client;
}

export function registerMembershipsRoutes(app: Express) {
  // ============================================
  // MEMBERSHIP TIERS
  // ============================================

  // GET /api/memberships/tiers - Get all membership tiers (global)
  app.get("/api/memberships/tiers", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const token = (req as any).token;
      const userId = (req as any).user?.userId;
      
      console.log('🎖️  GET /api/memberships/tiers - fetching global tiers');

      if (!token) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const supabase = getAuthenticatedSupabaseClient(token, userId);
      const { data, error } = await supabase
        .from("membership_tiers")
        .select("*")
        .order("min_spend", { ascending: true });

      if (error) {
        console.error('❌ Error fetching membership tiers:', error);
        throw error;
      }

      console.log(`✅ Found ${data?.length || 0} membership tiers`);
      return res.json(data || []);
    } catch (error: any) {
      console.error("Error fetching membership tiers:", error);
      return res.status(500).json({ error: "Failed to fetch membership tiers" });
    }
  });

  // POST /api/memberships/tiers - Create new membership tier
  app.post("/api/memberships/tiers", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const { workspace_id, name, color, gradient, min_spend, points_per_rupee, benefits, discount_percentage } = req.body;
      const token = (req as any).token;
      const userId = (req as any).user?.userId;

      console.log('➕ POST /api/memberships/tiers - name:', name);

      if (!workspace_id || !name) {
        return res.status(400).json({ error: "workspace_id and name are required" });
      }

      if (!token) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const supabase = getAuthenticatedSupabaseClient(token, userId);
      const { data, error } = await supabase
        .from("membership_tiers")
        .insert([{
          workspace_id,
          name,
          color: color || 'text-gray-500',
          gradient: gradient || 'from-gray-400 to-gray-600',
          min_spend: min_spend || 0,
          points_per_rupee: points_per_rupee || 1,
          benefits: benefits || [],
          discount_percentage: discount_percentage || 0,
        }])
        .select();

      if (error) {
        console.error('❌ Error creating membership tier:', error);
        throw error;
      }

      console.log('✅ Membership tier created:', data?.[0]?.id);
      return res.status(201).json(data?.[0]);
    } catch (error: any) {
      console.error("Error creating membership tier:", error);
      return res.status(500).json({ error: "Failed to create membership tier" });
    }
  });

  // PUT /api/memberships/tiers/:id - Update membership tier
  app.put("/api/memberships/tiers/:id", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const { id } = req.params;
      const { name, color, gradient, min_spend, points_per_rupee, benefits, discount_percentage } = req.body;
      const token = (req as any).token;
      const userId = (req as any).user?.userId;

      console.log('✏️  PUT /api/memberships/tiers/:id - id:', id);

      if (!id) {
        return res.status(400).json({ error: "id is required" });
      }

      if (!token) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const supabase = getAuthenticatedSupabaseClient(token, userId);
      const { data, error } = await supabase
        .from("membership_tiers")
        .update({
          name,
          color,
          gradient,
          min_spend,
          points_per_rupee,
          benefits,
          discount_percentage,
          updated_at: new Date().toISOString(),
        })
        .eq("id", id)
        .select();

      if (error) {
        console.error('❌ Error updating membership tier:', error);
        throw error;
      }

      console.log('✅ Membership tier updated');
      return res.json(data?.[0]);
    } catch (error: any) {
      console.error("Error updating membership tier:", error);
      return res.status(500).json({ error: "Failed to update membership tier" });
    }
  });

  // DELETE /api/memberships/tiers/:id - Delete membership tier
  app.delete("/api/memberships/tiers/:id", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const { id } = req.params;
      const token = (req as any).token;
      const userId = (req as any).user?.userId;

      console.log('🗑️  DELETE /api/memberships/tiers/:id - id:', id);

      if (!id) {
        return res.status(400).json({ error: "id is required" });
      }

      if (!token) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const supabase = getAuthenticatedSupabaseClient(token, userId);
      const { error } = await supabase
        .from("membership_tiers")
        .delete()
        .eq("id", id);

      if (error) {
        console.error('❌ Error deleting membership tier:', error);
        throw error;
      }

      console.log('✅ Membership tier deleted');
      return res.json({ success: true });
    } catch (error: any) {
      console.error("Error deleting membership tier:", error);
      return res.status(500).json({ error: "Failed to delete membership tier" });
    }
  });

  // ============================================
  // MEMBERSHIP PLANS
  // ============================================

  // GET /api/memberships/plans - Get all membership plans for workspace
  app.get("/api/memberships/plans", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const workspaceId = req.query.workspace_id as string;
      const token = (req as any).token;
      const userId = (req as any).user?.userId;
      
      console.log('📋 GET /api/memberships/plans - workspace_id:', workspaceId);
      
      if (!workspaceId) {
        return res.status(400).json({ error: "workspace_id is required" });
      }

      if (!token) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const supabase = getAuthenticatedSupabaseClient(token, userId);
      const { data, error } = await supabase
        .from("membership_plans")
        .select("*")
        .eq("workspace_id", workspaceId)
        .order("price", { ascending: true });

      if (error) {
        console.error('❌ Error fetching membership plans:', error);
        throw error;
      }

      console.log(`✅ Found ${data?.length || 0} membership plans`);
      return res.json(data || []);
    } catch (error: any) {
      console.error("Error fetching membership plans:", error);
      return res.status(500).json({ error: "Failed to fetch membership plans" });
    }
  });

  // POST /api/memberships/plans - Create new membership plan
  app.post("/api/memberships/plans", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const { workspace_id, name, price, duration, discount_percentage, points, benefits, color, color_type, start_color, end_color } = req.body;
      const token = (req as any).token;
      const userId = (req as any).user?.userId;

      console.log('➕ POST /api/memberships/plans - name:', name);

      if (!workspace_id || !name || price === undefined || duration === undefined) {
        return res.status(400).json({ error: "workspace_id, name, price, and duration are required" });
      }

      if (!token) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const supabase = getAuthenticatedSupabaseClient(token, userId);
      const { data, error } = await supabase
        .from("membership_plans")
        .insert([{
          workspace_id,
          name,
          price: parseInt(price),
          duration: parseInt(duration),
          discount_percentage: discount_percentage || 0,
          points: points || 0,
          benefits: benefits || [],
          color: color || 'from-blue-500 to-cyan-500',
          color_type: color_type || 'preset',
          start_color: start_color || null,
          end_color: end_color || null,
        }])
        .select();

      if (error) {
        console.error('❌ Error creating membership plan:', error);
        throw error;
      }

      console.log('✅ Membership plan created:', data?.[0]?.id);
      return res.status(201).json(data?.[0]);
    } catch (error: any) {
      console.error("Error creating membership plan:", error);
      return res.status(500).json({ error: "Failed to create membership plan" });
    }
  });

  // PUT /api/memberships/plans/:id - Update membership plan
  app.put("/api/memberships/plans/:id", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const { id } = req.params;
      const { workspace_id, name, price, duration, discount_percentage, points, benefits, color, color_type, start_color, end_color } = req.body;
      const token = (req as any).token;
      const userId = (req as any).user?.userId;

      console.log('✏️  PUT /api/memberships/plans/:id - id:', id);

      if (!id || !workspace_id) {
        return res.status(400).json({ error: "id and workspace_id are required" });
      }

      if (!token) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const supabase = getAuthenticatedSupabaseClient(token, userId);
      const { data, error } = await supabase
        .from("membership_plans")
        .update({
          name,
          price: price !== undefined ? parseInt(price) : undefined,
          duration: duration !== undefined ? parseInt(duration) : undefined,
          discount_percentage,
          points,
          benefits,
          color,
          color_type,
          start_color,
          end_color,
          updated_at: new Date().toISOString(),
        })
        .eq("id", id)
        .eq("workspace_id", workspace_id)
        .select();

      if (error) {
        console.error('❌ Error updating membership plan:', error);
        throw error;
      }

      console.log('✅ Membership plan updated');
      return res.json(data?.[0]);
    } catch (error: any) {
      console.error("Error updating membership plan:", error);
      return res.status(500).json({ error: "Failed to update membership plan" });
    }
  });

  // DELETE /api/memberships/plans/:id - Delete membership plan
  app.delete("/api/memberships/plans/:id", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const { id } = req.params;
      const workspaceId = req.query.workspace_id as string;
      const token = (req as any).token;
      const userId = (req as any).user?.userId;

      console.log('🗑️  DELETE /api/memberships/plans/:id - id:', id);

      if (!id || !workspaceId) {
        return res.status(400).json({ error: "id and workspace_id are required" });
      }

      if (!token) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const supabase = getAuthenticatedSupabaseClient(token, userId);
      const { error } = await supabase
        .from("membership_plans")
        .delete()
        .eq("id", id)
        .eq("workspace_id", workspaceId);

      if (error) {
        console.error('❌ Error deleting membership plan:', error);
        throw error;
      }

      console.log('✅ Membership plan deleted');
      return res.json({ success: true });
    } catch (error: any) {
      console.error("Error deleting membership plan:", error);
      return res.status(500).json({ error: "Failed to delete membership plan" });
    }
  });

  // ============================================
  // CUSTOMER MEMBERSHIPS
  // ============================================

  // POST /api/memberships/customer - Assign membership plan to customer
  app.post("/api/memberships/customer", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const { workspace_id, customer_id, plan_id, purchase_amount, payment_method } = req.body;
      const token = (req as any).token;
      const userId = (req as any).user?.userId;

      console.log('🎁 POST /api/memberships/customer - Assigning plan to customer:', { customer_id, plan_id });

      if (!workspace_id || !customer_id || !plan_id || purchase_amount === undefined) {
        return res.status(400).json({ error: "workspace_id, customer_id, plan_id, and purchase_amount are required" });
      }

      if (!token) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const supabase = getAuthenticatedSupabaseClient(token, userId);

      // Get plan details
      const { data: plan, error: planError } = await supabase
        .from("membership_plans")
        .select("*")
        .eq("id", plan_id)
        .single();

      if (planError || !plan) {
        console.error('❌ Plan not found:', planError);
        return res.status(404).json({ error: "Membership plan not found" });
      }

      // Calculate expiry date
      const startDate = new Date();
      const expiryDate = new Date(startDate);
      expiryDate.setDate(expiryDate.getDate() + plan.duration);

      // Create customer membership record
      const { data: membership, error: membershipError } = await supabase
        .from("customer_memberships")
        .insert([{
          workspace_id,
          customer_id,
          plan_id,
          plan_name: plan.name,
          discount_percentage: plan.discount_percentage || 0,
          points_granted: plan.points || 0,
          benefits: plan.benefits || [],
          start_date: startDate.toISOString(),
          expiry_date: expiryDate.toISOString(),
          status: 'active',
          purchase_amount: parseInt(purchase_amount),
          payment_method: payment_method || 'cash',
        }])
        .select();

      if (membershipError) {
        console.error('❌ Error creating customer membership:', membershipError);
        throw membershipError;
      }

      // Update customer's loyalty points
      if (plan.points > 0) {
        const { data: customer } = await supabase
          .from("customers")
          .select("loyalty_points")
          .eq("id", customer_id)
          .single();

        const currentPoints = customer?.loyalty_points || 0;
        await supabase
          .from("customers")
          .update({
            loyalty_points: currentPoints + plan.points,
            updated_at: new Date().toISOString(),
          })
          .eq("id", customer_id);
      }

      console.log('✅ Membership assigned successfully:', membership?.[0]?.id);
      return res.status(201).json(membership?.[0]);
    } catch (error: any) {
      console.error("Error assigning membership:", error);
      return res.status(500).json({ error: "Failed to assign membership" });
    }
  });

  // GET /api/memberships/customer/:customerId - Get active memberships for customer
  app.get("/api/memberships/customer/:customerId", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const { customerId } = req.params;
      const workspaceId = req.query.workspace_id as string;
      const token = (req as any).token;
      const userId = (req as any).user?.userId;

      console.log('📋 GET /api/memberships/customer/:customerId - customer:', customerId);

      if (!workspaceId) {
        return res.status(400).json({ error: "workspace_id is required" });
      }

      if (!token) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const supabase = getAuthenticatedSupabaseClient(token, userId);
      const { data, error } = await supabase
        .from("customer_memberships")
        .select("*")
        .eq("customer_id", customerId)
        .eq("workspace_id", workspaceId)
        .eq("status", "active")
        .gte("expiry_date", new Date().toISOString())
        .order("created_at", { ascending: false });

      if (error) {
        console.error('❌ Error fetching customer memberships:', error);
        throw error;
      }

      console.log(`✅ Found ${data?.length || 0} active memberships`);
      return res.json(data || []);
    } catch (error: any) {
      console.error("Error fetching customer memberships:", error);
      return res.status(500).json({ error: "Failed to fetch customer memberships" });
    }
  });

  // POST /api/memberships/apply-benefits - Apply membership benefits to transaction
  app.post("/api/memberships/apply-benefits", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const { workspace_id, customer_id, cart_total } = req.body;
      const token = (req as any).token;
      const userId = (req as any).user?.userId;

      console.log('💎 POST /api/memberships/apply-benefits - Applying benefits for customer:', customer_id);

      if (!workspace_id || !customer_id || cart_total === undefined) {
        return res.status(400).json({ error: "workspace_id, customer_id, and cart_total are required" });
      }

      if (!token) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const supabase = getAuthenticatedSupabaseClient(token, userId);

      // Get active membership
      const { data: memberships, error: membershipError } = await supabase
        .from("customer_memberships")
        .select("*")
        .eq("customer_id", customer_id)
        .eq("workspace_id", workspace_id)
        .eq("status", "active")
        .gte("expiry_date", new Date().toISOString())
        .order("discount_percentage", { ascending: false })
        .limit(1);

      if (membershipError) {
        console.error('❌ Error fetching membership:', membershipError);
        throw membershipError;
      }

      if (!memberships || memberships.length === 0) {
        return res.json({
          hasActiveMembership: false,
          discount: 0,
          discountAmount: 0,
          finalTotal: cart_total,
          benefits: [],
        });
      }

      const membership = memberships[0];
      const discountPercentage = membership.discount_percentage || 0;
      const discountAmount = Math.round((cart_total * discountPercentage) / 100);
      const finalTotal = cart_total - discountAmount;

      console.log(`✅ Applied ${discountPercentage}% discount: ₹${discountAmount / 100}`);

      return res.json({
        hasActiveMembership: true,
        membershipId: membership.id,
        planName: membership.plan_name,
        discount: discountPercentage,
        discountAmount,
        finalTotal,
        benefits: membership.benefits || [],
        expiryDate: membership.expiry_date,
      });
    } catch (error: any) {
      console.error("Error applying membership benefits:", error);
      return res.status(500).json({ error: "Failed to apply membership benefits" });
    }
  });

  // POST /api/memberships/check-expiry - Check and update expired memberships
  app.post("/api/memberships/check-expiry", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const { workspace_id } = req.body;
      const token = (req as any).token;
      const userId = (req as any).user?.userId;

      console.log('⏰ POST /api/memberships/check-expiry - Checking expired memberships');

      if (!workspace_id) {
        return res.status(400).json({ error: "workspace_id is required" });
      }

      if (!token) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const supabase = getAuthenticatedSupabaseClient(token, userId);

      // Update expired memberships
      const { data, error } = await supabase
        .from("customer_memberships")
        .update({ status: 'expired', updated_at: new Date().toISOString() })
        .eq("workspace_id", workspace_id)
        .eq("status", "active")
        .lt("expiry_date", new Date().toISOString())
        .select();

      if (error) {
        console.error('❌ Error updating expired memberships:', error);
        throw error;
      }

      console.log(`✅ Updated ${data?.length || 0} expired memberships`);
      return res.json({ updated: data?.length || 0, memberships: data || [] });
    } catch (error: any) {
      console.error("Error checking expired memberships:", error);
      return res.status(500).json({ error: "Failed to check expired memberships" });
    }
  });

  // PUT /api/memberships/customer/:id - Update customer membership
  app.put("/api/memberships/customer/:id", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const { id } = req.params;
      const { workspace_id, status, auto_renew } = req.body;
      const token = (req as any).token;
      const userId = (req as any).user?.userId;

      console.log('✏️ PUT /api/memberships/customer/:id - Updating membership:', id);

      if (!id || !workspace_id) {
        return res.status(400).json({ error: "id and workspace_id are required" });
      }

      if (!token) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const supabase = getAuthenticatedSupabaseClient(token, userId);
      const updateData: any = {
        updated_at: new Date().toISOString(),
      };

      if (status) updateData.status = status;
      if (auto_renew !== undefined) updateData.auto_renew = auto_renew;

      const { data, error } = await supabase
        .from("customer_memberships")
        .update(updateData)
        .eq("id", id)
        .eq("workspace_id", workspace_id)
        .select();

      if (error) {
        console.error('❌ Error updating membership:', error);
        throw error;
      }

      console.log('✅ Membership updated successfully');
      return res.json(data?.[0]);
    } catch (error: any) {
      console.error("Error updating membership:", error);
      return res.status(500).json({ error: "Failed to update membership" });
    }
  });

  // GET /api/memberships/all - Get all customer memberships (for admin)
  app.get("/api/memberships/all", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const workspaceId = req.query.workspace_id as string;
      const status = req.query.status as string;
      const token = (req as any).token;
      const userId = (req as any).user?.userId;

      console.log('📊 GET /api/memberships/all - Fetching all memberships');

      if (!workspaceId) {
        return res.status(400).json({ error: "workspace_id is required" });
      }

      if (!token) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const supabase = getAuthenticatedSupabaseClient(token, userId);
      let query = supabase
        .from("customer_memberships")
        .select(`
          *,
          customers!customer_memberships_customer_id_fkey (
            name,
            email,
            phone
          )
        `)
        .eq("workspace_id", workspaceId);

      if (status) {
        query = query.eq("status", status);
      }

      const { data, error } = await query.order("created_at", { ascending: false });

      if (error) {
        console.error('❌ Error fetching all memberships:', error);
        throw error;
      }

      console.log(`✅ Found ${data?.length || 0} memberships`);
      return res.json(data || []);
    } catch (error: any) {
      console.error("Error fetching all memberships:", error);
      return res.status(500).json({ error: "Failed to fetch memberships" });
    }
  });
}

