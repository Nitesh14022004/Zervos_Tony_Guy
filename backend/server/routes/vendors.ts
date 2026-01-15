import type { Express, Request, Response } from "express";
import { supabaseAuthMiddleware } from "../auth";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;

// Helper function to create an authenticated Supabase client
function getAuthenticatedSupabaseClient(token: string, userId: string) {
  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error("Supabase credentials not configured");
  }
  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    }
  });

  // For RLS policies to work, we need to set auth.uid() via the user object
  const user = {
    id: userId,
    email: `user_${userId}@internal`,
    user_metadata: {},
    app_metadata: {},
    aud: 'authenticated',
    created_at: new Date().toISOString(),
  };

  supabase.auth.setSession({
    access_token: token,
    refresh_token: '',
  } as any);

  // Override getUser to return our user object for RLS
  supabase.auth.getUser = async () => ({
    data: { user: user as any },
    error: null,
  });

  return supabase;
}

export function registerVendorRoutes(app: Express) {
  // GET /api/vendors - Get all vendors for a workspace
  app.get("/api/vendors", supabaseAuthMiddleware, async (req: Request, res: Response) => {
    try {
      const workspaceId = req.query.workspace_id as string;
      const userId = (req as any).user?.userId;
      const token = (req as any).token;

      console.log('👥 GET /api/vendors - workspace_id:', workspaceId);

      if (!workspaceId) {
        return res.status(400).json({ error: "workspace_id is required" });
      }

      if (!userId || !token) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const supabase = getAuthenticatedSupabaseClient(token, userId);
      const { data, error } = await supabase
        .from("vendors")
        .select("*")
        .eq("workspace_id", workspaceId)
        .order("created_at", { ascending: false });

      if (error) {
        console.error('❌ Error fetching vendors:', error);
        throw error;
      }

      console.log('✅ Found', data?.length || 0, 'vendors for workspace', workspaceId);
      return res.json(data || []);
    } catch (error: any) {
      console.error("Error fetching vendors:", error);
      return res.status(500).json({ error: "Failed to fetch vendors" });
    }
  });

  // GET /api/vendors/:id - Get single vendor
  app.get("/api/vendors/:id", supabaseAuthMiddleware, async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const workspaceId = req.query.workspace_id as string;
      const userId = (req as any).user?.userId;
      const token = (req as any).token;

      if (!workspaceId || !userId || !token) {
        return res.status(400).json({ error: "Missing required parameters" });
      }

      const supabase = getAuthenticatedSupabaseClient(token, userId);
      const { data, error } = await supabase
        .from("vendors")
        .select("*")
        .eq("id", id)
        .eq("workspace_id", workspaceId)
        .single();

      if (error) {
        console.error('❌ Error fetching vendor:', error);
        throw error;
      }

      return res.json(data);
    } catch (error: any) {
      console.error("Error fetching vendor:", error);
      return res.status(500).json({ error: "Failed to fetch vendor" });
    }
  });

  // POST /api/vendors - Create new vendor
  app.post("/api/vendors", supabaseAuthMiddleware, async (req: Request, res: Response) => {
    try {
      console.log('➕ POST /api/vendors - Creating vendor');
      console.log('📝 Request body:', JSON.stringify(req.body, null, 2));
      
      const { 
        workspace_id, 
        name, 
        category,
        contact_person,
        email, 
        phone, 
        address,
        city,
        state,
        pincode,
        gst,
        payment_terms,
        rating,
        status,
        notes 
      } = req.body;
      
      const userId = (req as any).user?.userId;
      const token = (req as any).token;

      if (!workspace_id || !name || !category) {
        console.log('❌ Missing required fields');
        return res.status(400).json({ error: "Missing required fields: workspace_id, name, category" });
      }

      if (!userId || !token) {
        console.log('❌ User not authenticated');
        return res.status(401).json({ error: "User not authenticated" });
      }

      const supabase = getAuthenticatedSupabaseClient(token, userId);

      const { data, error } = await supabase
        .from("vendors")
        .insert([
          {
            workspace_id,
            name,
            category,
            contact_person: contact_person || null,
            email: email || null,
            phone: phone || null,
            address: address || null,
            city: city || null,
            state: state || null,
            pincode: pincode || null,
            gst: gst || null,
            payment_terms: payment_terms || null,
            rating: rating || 0,
            status: status || 'active',
            notes: notes || null,
          }
        ])
        .select()
        .single();

      if (error) {
        console.error('❌ Supabase INSERT Error:', {
          code: error.code,
          message: error.message,
          details: error.details,
          hint: error.hint,
        });
        throw error;
      }

      console.log('✅ Vendor created:', data?.id);
      return res.status(201).json(data);
    } catch (error: any) {
      console.error("❌ Error creating vendor:", error);
      return res.status(500).json({ 
        error: "Failed to create vendor",
        details: error.message 
      });
    }
  });

  // PUT /api/vendors/:id - Update vendor
  app.put("/api/vendors/:id", supabaseAuthMiddleware, async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const { 
        workspace_id,
        name, 
        category,
        contact_person,
        email, 
        phone, 
        address,
        city,
        state,
        pincode,
        gst,
        payment_terms,
        rating,
        status,
        notes 
      } = req.body;
      
      const userId = (req as any).user?.userId;
      const token = (req as any).token;

      if (!workspace_id || !userId || !token) {
        return res.status(400).json({ error: "Missing required parameters" });
      }

      const supabase = getAuthenticatedSupabaseClient(token, userId);

      const { data, error } = await supabase
        .from("vendors")
        .update({
          name,
          category,
          contact_person,
          email,
          phone,
          address,
          city,
          state,
          pincode,
          gst,
          payment_terms,
          rating,
          status,
          notes,
          updated_at: new Date().toISOString(),
        })
        .eq("id", id)
        .eq("workspace_id", workspace_id)
        .select()
        .single();

      if (error) {
        console.error('❌ Error updating vendor:', error);
        throw error;
      }

      console.log('✅ Vendor updated:', id);
      return res.json(data);
    } catch (error: any) {
      console.error("Error updating vendor:", error);
      return res.status(500).json({ error: "Failed to update vendor" });
    }
  });

  // DELETE /api/vendors/:id - Delete vendor
  app.delete("/api/vendors/:id", supabaseAuthMiddleware, async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const workspaceId = req.query.workspace_id as string;
      const userId = (req as any).user?.userId;
      const token = (req as any).token;

      if (!workspaceId || !userId || !token) {
        return res.status(400).json({ error: "Missing required parameters" });
      }

      const supabase = getAuthenticatedSupabaseClient(token, userId);

      const { error } = await supabase
        .from("vendors")
        .delete()
        .eq("id", id)
        .eq("workspace_id", workspaceId);

      if (error) {
        console.error('❌ Error deleting vendor:', error);
        throw error;
      }

      console.log('✅ Vendor deleted:', id);
      return res.json({ success: true });
    } catch (error: any) {
      console.error("Error deleting vendor:", error);
      return res.status(500).json({ error: "Failed to delete vendor" });
    }
  });

  // GET /api/purchase-orders - Get all purchase orders for a workspace
  app.get("/api/purchase-orders", supabaseAuthMiddleware, async (req: Request, res: Response) => {
    try {
      const workspaceId = req.query.workspace_id as string;
      const userId = (req as any).user?.userId;
      const token = (req as any).token;

      if (!workspaceId || !userId) {
        return res.status(400).json({ error: "Missing workspace_id or user" });
      }

      const supabase = getAuthenticatedSupabaseClient(token, userId);

      const { data, error } = await supabase
        .from("purchase_orders")
        .select("*")
        .eq("workspace_id", workspaceId)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return res.json(data || []);
    } catch (error: any) {
      console.error("Error fetching purchase orders:", error);
      return res.status(500).json({ error: "Failed to fetch purchase orders" });
    }
  });

  // POST /api/purchase-orders - Create a new purchase order
  app.post("/api/purchase-orders", supabaseAuthMiddleware, async (req: Request, res: Response) => {
    try {
      const workspaceId = req.query.workspace_id as string;
      const userId = (req as any).user?.userId;
      const token = (req as any).token;

      if (!workspaceId || !userId) {
        return res.status(400).json({ error: "Missing workspace_id or user" });
      }

      const { vendor_id, vendor_name, order_date, expected_delivery, status, items, total_amount, notes } = req.body;

      if (!vendor_id || !order_date || !items || !total_amount) {
        return res.status(400).json({ error: "Missing required fields" });
      }

      const supabase = getAuthenticatedSupabaseClient(token, userId);

      const { data, error } = await supabase
        .from("purchase_orders")
        .insert({
          workspace_id: workspaceId,
          vendor_id,
          vendor_name,
          order_date,
          expected_delivery,
          status: status || 'pending',
          items,
          total_amount,
          notes
        })
        .select()
        .single();

      if (error) throw error;

      console.log('✅ Purchase order created:', data?.id);
      return res.status(201).json(data);
    } catch (error: any) {
      console.error("Error creating purchase order:", error);
      return res.status(500).json({ error: "Failed to create purchase order" });
    }
  });

  // PUT /api/purchase-orders/:id - Update a purchase order
  app.put("/api/purchase-orders/:id", supabaseAuthMiddleware, async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const workspaceId = req.query.workspace_id as string;
      const userId = (req as any).user?.userId;
      const token = (req as any).token;

      if (!workspaceId || !userId) {
        return res.status(400).json({ error: "Missing workspace_id or user" });
      }

      const { vendor_id, vendor_name, order_date, expected_delivery, status, items, total_amount, notes } = req.body;

      const supabase = getAuthenticatedSupabaseClient(token, userId);

      const { data, error } = await supabase
        .from("purchase_orders")
        .update({
          vendor_id,
          vendor_name,
          order_date,
          expected_delivery,
          status,
          items,
          total_amount,
          notes
        })
        .eq("id", id)
        .eq("workspace_id", workspaceId)
        .select()
        .single();

      if (error) throw error;

      console.log('✅ Purchase order updated:', id);
      return res.json(data);
    } catch (error: any) {
      console.error("Error updating purchase order:", error);
      return res.status(500).json({ error: "Failed to update purchase order" });
    }
  });

  // DELETE /api/purchase-orders/:id - Delete a purchase order
  app.delete("/api/purchase-orders/:id", supabaseAuthMiddleware, async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const workspaceId = req.query.workspace_id as string;
      const userId = (req as any).user?.userId;
      const token = (req as any).token;

      if (!workspaceId || !userId) {
        return res.status(400).json({ error: "Missing workspace_id or user" });
      }

      const supabase = getAuthenticatedSupabaseClient(token, userId);

      const { error } = await supabase
        .from("purchase_orders")
        .delete()
        .eq("id", id)
        .eq("workspace_id", workspaceId);

      if (error) throw error;

      console.log('✅ Purchase order deleted:', id);
      return res.json({ success: true });
    } catch (error: any) {
      console.error("Error deleting purchase order:", error);
      return res.status(500).json({ error: "Failed to delete purchase order" });
    }
  });
}

