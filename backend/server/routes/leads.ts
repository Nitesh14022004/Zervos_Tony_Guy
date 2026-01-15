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

export function registerLeadsRoutes(app: Express) {
  // GET /api/leads - Get all leads for a workspace
  app.get("/api/leads", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const workspaceId = req.query.workspace_id as string;
      const token = (req as any).token;
      const userId = (req as any).user?.userId;
      
      console.log('👥 GET /api/leads - workspace_id:', workspaceId);
      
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
        .from("leads")
        .select("*")
        .eq("workspace_id", workspaceId)
        .order("created_at", { ascending: false });

      if (error) {
        console.error('❌ Error fetching leads:', error);
        throw error;
      }

      console.log(`✅ Found ${data?.length || 0} leads for workspace ${workspaceId}`);
      return res.json(data || []);
    } catch (error: any) {
      console.error("Error fetching leads:", error);
      return res.status(500).json({ error: "Failed to fetch leads" });
    }
  });

  // GET /api/leads/:id - Get single lead
  app.get("/api/leads/:id", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const { id } = req.params;
      const workspaceId = req.query.workspace_id as string;
      const token = (req as any).token;
      const userId = (req as any).user?.userId;

      console.log('🔍 GET /api/leads/:id - id:', id, 'workspace_id:', workspaceId);

      if (!id || !workspaceId) {
        return res.status(400).json({ error: "id and workspace_id are required" });
      }

      if (!token) {
        console.log('❌ No token available');
        return res.status(401).json({ error: "Not authenticated" });
      }

      const supabase = getAuthenticatedSupabaseClient(token, userId);
      const { data, error } = await supabase
        .from("leads")
        .select("*")
        .eq("id", id)
        .eq("workspace_id", workspaceId)
        .single();

      if (error) {
        console.error('❌ Error fetching lead:', error);
        throw error;
      }

      return res.json(data);
    } catch (error: any) {
      console.error("Error fetching lead:", error);
      return res.status(500).json({ error: "Failed to fetch lead" });
    }
  });

  // POST /api/leads - Create new lead
  app.post("/api/leads", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      console.log('➕ POST /api/leads - Creating lead');
      console.log('📝 Request body:', JSON.stringify(req.body, null, 2));
      
      const { workspace_id, name, email, phone, company, role, source, notes, status, lead_value, assigned_to } = req.body;
      const userId = (req as any).user?.userId;
      const token = (req as any).token;

      if (!workspace_id || !name) {
        console.log('❌ Missing required fields');
        return res.status(400).json({ error: "Missing required fields: workspace_id, name" });
      }

      if (!userId) {
        console.log('❌ User not authenticated');
        return res.status(401).json({ error: "User not authenticated" });
      }

      if (!token) {
        console.log('❌ No token available');
        return res.status(401).json({ error: "Not authenticated" });
      }

      const supabase = getAuthenticatedSupabaseClient(token, userId);

      // Check if email already exists in this workspace (if provided)
      if (email) {
        const { data: existingLead } = await supabase
          .from("leads")
          .select("id")
          .eq("workspace_id", workspace_id)
          .eq("email", email)
          .single();

        if (existingLead) {
          console.log('⚠️ Lead with this email already exists');
          return res.status(409).json({ error: "Lead with this email already exists" });
        }
      }

      const { data, error } = await supabase
        .from("leads")
        .insert([
          {
            workspace_id,
            name,
            email: email || null,
            phone: phone || null,
            company: company || null,
            source: source || "manual",
            notes: notes || null,
            status: status || "new",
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

      console.log('✅ Lead created:', data?.id);
      return res.status(201).json(data);
    } catch (error: any) {
      console.error("❌ Error creating lead:", error);
      return res.status(500).json({ 
        error: "Failed to create lead",
        details: error.message 
      });
    }
  });

  // PUT /api/leads/:id - Update lead
  app.put("/api/leads/:id", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const { id } = req.params;
      const { workspace_id, name, email, phone, company, role, source, notes, status, lead_value, assigned_to } = req.body;
      const token = (req as any).token;
      const userId = (req as any).user?.userId;

      console.log('✏️ PUT /api/leads/:id - id:', id);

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
      if (email !== undefined) updateData.email = email;
      if (phone !== undefined) updateData.phone = phone;
      if (company !== undefined) updateData.company = company;
      if (role !== undefined) updateData.role = role;
      if (source !== undefined) updateData.source = source;
      if (notes !== undefined) updateData.notes = notes;
      if (status !== undefined) updateData.status = status;
      if (lead_value !== undefined) updateData.lead_value = lead_value;
      if (assigned_to !== undefined) updateData.assigned_to = assigned_to;

      const supabase = getAuthenticatedSupabaseClient(token, userId);
      const { data, error } = await supabase
        .from("leads")
        .update(updateData)
        .eq("id", id)
        .eq("workspace_id", workspace_id)
        .select()
        .single();

      if (error) {
        console.error('❌ Error updating lead:', error);
        throw error;
      }

      console.log('✅ Lead updated:', id);
      return res.json(data);
    } catch (error: any) {
      console.error("Error updating lead:", error);
      return res.status(500).json({ error: "Failed to update lead" });
    }
  });

  // DELETE /api/leads/:id - Delete lead
  app.delete("/api/leads/:id", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const { id } = req.params;
      const workspaceId = req.query.workspace_id as string;
      const token = (req as any).token;
      const userId = (req as any).user?.userId;

      console.log('🗑️ DELETE /api/leads/:id - id:', id);

      if (!id || !workspaceId) {
        return res.status(400).json({ error: "id and workspace_id are required" });
      }

      if (!token) {
        console.log('❌ No token available');
        return res.status(401).json({ error: "Not authenticated" });
      }

      const supabase = getAuthenticatedSupabaseClient(token, userId);
      const { error } = await supabase
        .from("leads")
        .delete()
        .eq("id", id)
        .eq("workspace_id", workspaceId);

      if (error) {
        console.error('❌ Error deleting lead:', error);
        throw error;
      }

      console.log('✅ Lead deleted:', id);
      return res.json({ success: true });
    } catch (error: any) {
      console.error("Error deleting lead:", error);
      return res.status(500).json({ error: "Failed to delete lead" });
    }
  });
}
