import type { Express, Request } from "express";
import { createClient } from "@supabase/supabase-js";
import { supabaseAuthMiddleware } from "../auth";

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

export function registerServicesRoutes(app: Express) {
  // GET /api/services - Get all services for workspace
  app.get("/api/services", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const workspaceId = req.query.workspace_id as string;
      
      console.log('🔧 GET /api/services - workspace_id:', workspaceId);
      
      if (!workspaceId) {
        console.log('❌ No workspace_id provided');
        return res.status(400).json({ error: "workspace_id is required" });
      }

      const token = (req as any).token;
      const userId = (req as any).user?.userId;
      const supabase = getAuthenticatedSupabaseClient(token, userId);
      const { data, error } = await supabase
        .from("services")
        .select("*")
        .eq("workspace_id", workspaceId)
        .order("created_at", { ascending: false });

      if (error) {
        console.error('❌ Error fetching services:', error);
        throw error;
      }

      console.log(`✅ Found ${data?.length || 0} services for workspace ${workspaceId}`);
      return res.json(data || []);
    } catch (error: any) {
      console.error("Error fetching services:", error);
      return res.status(500).json({ error: "Failed to fetch services" });
    }
  });

  // POST /api/services - Create new service
  app.post("/api/services", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      console.log('➕ POST /api/services - Creating service');
      console.log('📝 Request body:', JSON.stringify(req.body, null, 2));
      
      const { workspace_id, name, description, price, duration, category, status } = req.body;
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

      const serviceData = {
        workspace_id,
        user_id: userId,
        name,
        description: description || null,
        price: Math.round(price), // Ensure it's an integer (cents)
        duration: duration || null,
        category: category || null,
        status: status || "active",
      };

      console.log('💾 Service data to insert:', JSON.stringify(serviceData, null, 2));

      const supabase = getAuthenticatedSupabaseClient(token, userId);
      const { data, error } = await supabase
        .from("services")
        .insert([serviceData])
        .select()
        .single();

      if (error) {
        console.error('❌ Supabase error:', error);
        throw error;
      }

      console.log('✅ Service created:', data);
      return res.status(201).json(data);
    } catch (error: any) {
      console.error("❌ Error creating service:", error);
      return res.status(500).json({ 
        error: "Failed to create service",
        details: error.message,
      });
    }
  });

  // PUT /api/services/:id - Update service
  app.put("/api/services/:id", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const { id } = req.params;
      const { workspace_id, name, description, price, duration, category, status } = req.body;
      const token = (req as any).token;
      const userId = (req as any).user?.userId;

      console.log('✏️ PUT /api/services/:id - id:', id);

      if (!workspace_id) {
        return res.status(400).json({ error: "workspace_id is required" });
      }

      const updateData: any = {
        updated_at: new Date().toISOString(),
      };

      if (name !== undefined) updateData.name = name;
      if (description !== undefined) updateData.description = description;
      if (price !== undefined) updateData.price = Math.round(price);
      if (duration !== undefined) updateData.duration = duration;
      if (category !== undefined) updateData.category = category;
      if (status !== undefined) updateData.status = status;
      const supabase = getAuthenticatedSupabaseClient(token, userId);
      const { data, error } = await supabase
        .from("services")
        .update(updateData)
        .eq("id", id)
        .eq("workspace_id", workspace_id)
        .select()
        .single();

      if (error) {
        console.error('❌ Error updating service:', error);
        throw error;
      }

      console.log('✅ Service updated:', data);
      return res.json(data);
    } catch (error: any) {
      console.error("Error updating service:", error);
      return res.status(500).json({ error: "Failed to update service" });
    }
  });

  // DELETE /api/services/:id - Delete service
  app.delete("/api/services/:id", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const { id } = req.params;
      const { workspace_id } = req.query;
      const token = (req as any).token;
      const userId = (req as any).user?.userId;

      console.log('🗑️ DELETE /api/services/:id - id:', id, 'workspace_id:', workspace_id);

      if (!workspace_id) {
        return res.status(400).json({ error: "workspace_id is required" });
      }

      const supabase = getAuthenticatedSupabaseClient(token, userId);
      const { error } = await supabase
        .from("services")
        .delete()
        .eq("id", id)
        .eq("workspace_id", workspace_id as string);

      if (error) {
        console.error('❌ Error deleting service:', error);
        throw error;
      }

      console.log('✅ Service deleted');
      return res.status(204).send();
    } catch (error: any) {
      console.error("Error deleting service:", error);
      return res.status(500).json({ error: "Failed to delete service" });
    }
  });
}
