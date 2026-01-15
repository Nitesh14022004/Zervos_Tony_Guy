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
  
  // For RLS policies to work, we need to set auth.uid() via the user object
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
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    token_type: 'bearer',
    type: 'bearer',
    user: user as any,
  });
  return client;
}

export function registerProductsRoutes(app: Express) {
  // GET /api/products - Get all products for workspace
  app.get("/api/products", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const workspaceId = req.query.workspace_id as string;
      const token = (req as any).token;
      const userId = (req as any).user?.userId;
      
      console.log('📦 GET /api/products - workspace_id:', workspaceId);
      
      if (!workspaceId) {
        console.log('❌ No workspace_id provided');
        return res.status(400).json({ error: "workspace_id is required" });
      }

      if (!token) {
        console.log('❌ No token available');
        return res.status(401).json({ error: "Not authenticated" });
      }

      const supabase = getAuthenticatedSupabaseClient(token, userId);
      const { data, error } = await supabase
        .from("products")
        .select("*")
        .eq("workspace_id", workspaceId)
        .order("created_at", { ascending: false });

      if (error) {
        console.error('❌ Error fetching products:', error);
        throw error;
      }

      console.log(`✅ Found ${data?.length || 0} products for workspace ${workspaceId}`);
      return res.json(data || []);
    } catch (error: any) {
      console.error("Error fetching products:", error);
      return res.status(500).json({ error: "Failed to fetch products" });
    }
  });

  // POST /api/products - Create new product
  app.post("/api/products", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      console.log('➕ POST /api/products - Creating product');
      console.log('📝 Request body:', JSON.stringify(req.body, null, 2));
      
      const { workspace_id, name, description, price, category, quantity, sku, status } = req.body;
      const userId = (req as any).user?.userId;
      const token = (req as any).token;

      if (!workspace_id || !name || price === undefined) {
        console.log('❌ Missing required fields');
        return res.status(400).json({ error: "Missing required fields: workspace_id, name, price" });
      }

      if (!userId) {
        console.log('❌ User not authenticated');
        return res.status(401).json({ error: "User not authenticated" });
      }

      if (!token) {
        console.log('❌ No token available');
        return res.status(401).json({ error: "Not authenticated" });
      }

      const productData = {
        workspace_id,
        user_id: userId,
        name,
        description: description || null,
        price: Math.round(price), // Ensure it's an integer (cents)
        category: category || null,
        quantity: quantity || 0,
        sku: sku || null,
        status: status || "active",
      };

      console.log('💾 Product data to insert:', JSON.stringify(productData, null, 2));

      const supabase = getAuthenticatedSupabaseClient(token, userId);
      const { data, error } = await supabase
        .from("products")
        .insert([productData])
        .select()
        .single();

      if (error) {
        console.error('❌ Supabase error:', error);
        throw error;
      }

      console.log('✅ Product created:', data);
      return res.status(201).json(data);
    } catch (error: any) {
      console.error("❌ Error creating product:", error);
      return res.status(500).json({ 
        error: "Failed to create product",
        details: error.message,
      });
    }
  });

  // PUT /api/products/:id - Update product
  app.put("/api/products/:id", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const { id } = req.params;
      const { workspace_id, name, description, price, category, quantity, status } = req.body;
      const token = (req as any).token;
      const userId = (req as any).user?.userId;

      console.log('✏️ PUT /api/products/:id - id:', id);

      if (!workspace_id) {
        return res.status(400).json({ error: "workspace_id is required" });
      }

      if (!token) {
        console.log('❌ No token available');
        return res.status(401).json({ error: "Not authenticated" });
      }

      const updateData: any = {
        updated_at: new Date().toISOString(),
      };

      if (name !== undefined) updateData.name = name;
      if (description !== undefined) updateData.description = description;
      if (price !== undefined) updateData.price = Math.round(price);
      if (category !== undefined) updateData.category = category;
      if (quantity !== undefined) updateData.quantity = quantity;
      if (status !== undefined) updateData.status = status;
      const supabase = getAuthenticatedSupabaseClient(token, userId);
      const { data, error } = await supabase
        .from("products")
        .update(updateData)
        .eq("id", id)
        .eq("workspace_id", workspace_id)
        .select()
        .single();

      if (error) {
        console.error('❌ Error updating product:', error);
        throw error;
      }

      console.log('✅ Product updated:', data);
      return res.json(data);
    } catch (error: any) {
      console.error("Error updating product:", error);
      return res.status(500).json({ error: "Failed to update product" });
    }
  });

  // DELETE /api/products/:id - Delete product
  app.delete("/api/products/:id", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const { id } = req.params;
      const { workspace_id } = req.query;
      const token = (req as any).token;
      const userId = (req as any).user?.userId;

      console.log('🗑️ DELETE /api/products/:id - id:', id, 'workspace_id:', workspace_id);

      if (!workspace_id) {
        return res.status(400).json({ error: "workspace_id is required" });
      }

      if (!token) {
        console.log('❌ No token available');
        return res.status(401).json({ error: "Not authenticated" });
      }

      const supabase = getAuthenticatedSupabaseClient(token, userId);
      const { error } = await supabase
        .from("products")
        .delete()
        .eq("id", id)
        .eq("workspace_id", workspace_id as string);

      if (error) {
        console.error('❌ Error deleting product:', error);
        throw error;
      }

      console.log('✅ Product deleted');
      return res.status(204).send();
    } catch (error: any) {
      console.error("Error deleting product:", error);
      return res.status(500).json({ error: "Failed to delete product" });
    }
  });
}
