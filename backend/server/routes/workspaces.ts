import type { Express, Request } from "express";
import { supabaseAuthMiddleware } from "../auth";
import { supabaseClient as supabase } from "../supabase-service";

export function registerWorkspacesRoutes(app: Express) {
  // GET /api/workspaces - Get all workspaces for user
  app.get("/api/workspaces", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const userId = req.query.user_id as string || req.user?.userId;
      
      console.log('🏢 GET /api/workspaces - user_id:', userId);
      
      if (!userId) {
        console.log('❌ No user_id provided');
        return res.status(400).json({ error: "user_id is required" });
      }

      const { data, error } = await supabase
        .from("workspaces")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });

      if (error) {
        console.error('❌ Error fetching workspaces:', error);
        throw error;
      }

      console.log(`✅ Found ${data?.length || 0} workspaces for user ${userId}`);
      return res.json(data || []);
    } catch (error: any) {
      console.error("Error fetching workspaces:", error);
      return res.status(500).json({ error: "Failed to fetch workspaces" });
    }
  });

  // GET /api/workspaces/:id/settings - Get workspace settings
  app.get("/api/workspaces/:id/settings", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const { id } = req.params;

      // Fetch workspace data
      const { data: workspace, error: workspaceError } = await supabase
        .from("workspaces")
        .select("*")
        .eq("id", id)
        .single();

      if (workspaceError || !workspace) {
        return res.status(404).json({ error: "Workspace not found" });
      }

      // Fetch onboarding data for the user
      const { data: onboarding, error: onboardingError } = await supabase
        .from("onboarding")
        .select("*")
        .eq("user_id", workspace.user_id)
        .single();

      // Fetch user email
      const { data: user, error: userError } = await supabase
        .from("users")
        .select("email, name")
        .eq("id", workspace.user_id)
        .single();

      // Merge all data
      const mergedData = {
        ...workspace,
        business_name: onboarding?.business_name || workspace.name,
        email: user?.email || '',
        contact_number: workspace.contact_number || '',
        website: onboarding?.website_url || workspace.website || '',
        timezone: onboarding?.timezone || workspace.timezone || 'Asia/Kolkata',
        currency: onboarding?.currency || workspace.currency || 'INR',
      };

      console.log('✅ Fetched workspace settings with onboarding data:', mergedData);
      return res.json(mergedData);
    } catch (error: any) {
      console.error("Error fetching workspace settings:", error);
      return res.status(500).json({ error: "Failed to fetch workspace settings" });
    }
  });

  // PUT /api/workspaces/:id/settings - Update workspace settings
  app.put("/api/workspaces/:id/settings", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const { id } = req.params;
      const updates = req.body;

      const { data, error } = await supabase
        .from("workspaces")
        .update({
          ...updates,
          updated_at: new Date().toISOString(),
        })
        .eq("id", id)
        .select()
        .single();

      if (error) {
        console.error("Error updating workspace:", error);
        return res.status(400).json({ error: error.message });
      }

      return res.json(data);
    } catch (error: any) {
      console.error("Error updating workspace settings:", error);
      return res.status(500).json({ error: "Failed to update workspace settings" });
    }
  });
}
