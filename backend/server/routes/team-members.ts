import type { Express, Request } from "express";
import { supabaseAuthMiddleware } from "../auth";
import { supabaseClient as supabase } from "../supabase-service";

export function registerTeamMembersRoutes(app: Express) {
  // GET /api/team-members - Get all team members for workspace
  app.get("/api/team-members", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const workspaceId = req.query.workspace_id as string;
      
      console.log('👥 GET /api/team-members - workspace_id:', workspaceId);
      
      if (!workspaceId) {
        console.log('❌ No workspace_id provided');
        return res.status(400).json({ error: "workspace_id is required" });
      }

      const { data, error } = await supabase
        .from("team_members")
        .select("*")
        .eq("workspace_id", workspaceId)
        .order("created_at", { ascending: false });

      if (error) {
        console.error('❌ Error fetching team members:', error);
        throw error;
      }

      console.log(`✅ Found ${data?.length || 0} team members for workspace ${workspaceId}`);
      return res.json(data || []);
    } catch (error: any) {
      console.error("Error fetching team members:", error);
      return res.status(500).json({ error: "Failed to fetch team members" });
    }
  });

  // POST /api/team-members - Create new team member
  app.post("/api/team-members", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      console.log('➕ POST /api/team-members - Creating team member');
      console.log('📝 Request body:', JSON.stringify(req.body, null, 2));
      
      const workspaceId = req.body.workspace_id;
      
      if (!workspaceId) {
        console.log('❌ No workspace_id provided');
        return res.status(400).json({ error: "workspace_id is required" });
      }

      console.log('🏢 Workspace ID:', workspaceId);

      // Transform data to match database schema (snake_case)
      const teamMemberData = {
        workspace_id: workspaceId,
        name: req.body.name,
        email: req.body.email || null,
        phone: req.body.phone || null,
        role: req.body.role || null,
        status: req.body.status || "active",
        avatar: req.body.avatar || null,
      };

      console.log('💾 Team member data to insert:', JSON.stringify(teamMemberData, null, 2));

      const { data, error } = await supabase
        .from("team_members")
        .insert([teamMemberData])
        .select()
        .single();

      if (error) {
        console.error('❌ Supabase error:', error);
        throw error;
      }

      console.log('✅ Team member created:', data);
      return res.status(201).json(data);
    } catch (error: any) {
      console.error("❌ Error creating team member:", error);
      console.error("Error details:", {
        message: error.message,
        code: error.code,
        details: error.details,
        hint: error.hint,
      });
      return res.status(500).json({ 
        error: "Failed to create team member",
        details: error.message,
        code: error.code,
        hint: error.hint,
      });
    }
  });

  // PUT /api/team-members/:id - Update team member
  app.put("/api/team-members/:id", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const { id } = req.params;

      const updateData: any = {};
      if (req.body.name !== undefined) updateData.name = req.body.name;
      if (req.body.email !== undefined) updateData.email = req.body.email;
      if (req.body.phone !== undefined) updateData.phone = req.body.phone;
      if (req.body.role !== undefined) updateData.role = req.body.role;
      if (req.body.status !== undefined) updateData.status = req.body.status;
      if (req.body.avatar !== undefined) updateData.avatar = req.body.avatar;
      
      updateData.updated_at = new Date().toISOString();

      const { data, error } = await supabase
        .from("team_members")
        .update(updateData)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;

      return res.json(data);
    } catch (error: any) {
      console.error("Error updating team member:", error);
      return res.status(500).json({ 
        error: "Failed to update team member",
        details: error.message 
      });
    }
  });

  // DELETE /api/team-members/:id - Delete team member
  app.delete("/api/team-members/:id", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const { id } = req.params;

      const { error } = await supabase
        .from("team_members")
        .delete()
        .eq("id", id);

      if (error) throw error;

      return res.json({ success: true });
    } catch (error: any) {
      console.error("Error deleting team member:", error);
      return res.status(500).json({ 
        error: "Failed to delete team member",
        details: error.message 
      });
    }
  });
}
