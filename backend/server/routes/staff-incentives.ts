import type { Express, Request } from "express";
import { supabaseAuthMiddleware } from "../auth";
import { supabaseClient as supabase } from "../supabase-service";

export function registerStaffIncentivesRoutes(app: Express) {
  // GET /api/staff-incentives - Get all staff incentives for workspace
  app.get("/api/staff-incentives", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const workspaceId = req.query.workspace_id as string;
      
      console.log('🎁 GET /api/staff-incentives - workspace_id:', workspaceId);
      
      if (!workspaceId) {
        console.log('❌ No workspace_id provided');
        return res.status(400).json({ error: "workspace_id is required" });
      }

      const { data, error } = await supabase
        .from("staff_incentives")
        .select("*")
        .eq("workspace_id", workspaceId)
        .order("created_at", { ascending: false });

      if (error) {
        console.error('❌ Error fetching staff incentives:', error);
        throw error;
      }

      console.log(`✅ Found ${data?.length || 0} staff incentives for workspace ${workspaceId}`);
      return res.json(data || []);
    } catch (error: any) {
      console.error("Error fetching staff incentives:", error);
      return res.status(500).json({ error: "Failed to fetch staff incentives" });
    }
  });

  // POST /api/staff-incentives - Create new staff incentive
  app.post("/api/staff-incentives", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      console.log('➕ POST /api/staff-incentives - Creating staff incentive');
      console.log('📝 Request body:', JSON.stringify(req.body, null, 2));
      
      const workspaceId = req.body.workspace_id;
      
      if (!workspaceId) {
        console.log('❌ No workspace_id provided');
        return res.status(400).json({ error: "workspace_id is required" });
      }

      console.log('🏢 Workspace ID:', workspaceId);

      // Transform data to match database schema (snake_case)
      const incentiveData = {
        workspace_id: workspaceId,
        staff_id: req.body.staff_id,
        staff_name: req.body.staff_name,
        incentive_type: req.body.incentive_type || 'performance',
        amount: req.body.amount,
        description: req.body.description || null,
        reason: req.body.reason || null,
        period_start: req.body.period_start || null,
        period_end: req.body.period_end || null,
        payment_date: req.body.payment_date || null,
        status: req.body.status || 'pending',
        approved_by: req.body.approved_by || null,
        approved_at: req.body.approved_at || null,
        paid_at: req.body.paid_at || null,
        notes: req.body.notes || null,
      };

      console.log('💾 Staff incentive data to insert:', JSON.stringify(incentiveData, null, 2));

      const { data, error } = await supabase
        .from("staff_incentives")
        .insert([incentiveData])
        .select()
        .single();

      if (error) {
        console.error('❌ Supabase error:', error);
        throw error;
      }

      console.log('✅ Staff incentive created:', data);
      return res.status(201).json(data);
    } catch (error: any) {
      console.error('❌ Error creating staff incentive:', error);
      console.error('Error details:', {
        message: error.message,
        code: error.code,
        details: error.details,
        hint: error.hint,
      });
      return res.status(500).json({ error: "Failed to create staff incentive" });
    }
  });

  // PUT /api/staff-incentives/:id - Update staff incentive
  app.put("/api/staff-incentives/:id", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const incentiveId = req.params.id;
      console.log('✏️ PUT /api/staff-incentives/:id - Updating incentive:', incentiveId);

      const updateData = {
        incentive_type: req.body.incentive_type,
        amount: req.body.amount,
        description: req.body.description,
        reason: req.body.reason,
        period_start: req.body.period_start,
        period_end: req.body.period_end,
        payment_date: req.body.payment_date,
        status: req.body.status,
        approved_by: req.body.approved_by,
        approved_at: req.body.approved_at,
        paid_at: req.body.paid_at,
        notes: req.body.notes,
        updated_at: new Date().toISOString(),
      };

      const { data, error } = await supabase
        .from("staff_incentives")
        .update(updateData)
        .eq("id", incentiveId)
        .select()
        .single();

      if (error) {
        console.error('❌ Error updating incentive:', error);
        throw error;
      }

      console.log('✅ Staff incentive updated:', data);
      return res.json(data);
    } catch (error: any) {
      console.error("Error updating staff incentive:", error);
      return res.status(500).json({ error: "Failed to update staff incentive" });
    }
  });

  // DELETE /api/staff-incentives/:id - Delete staff incentive
  app.delete("/api/staff-incentives/:id", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const incentiveId = req.params.id;
      console.log('🗑️ DELETE /api/staff-incentives/:id - Deleting incentive:', incentiveId);

      const { data, error } = await supabase
        .from("staff_incentives")
        .delete()
        .eq("id", incentiveId)
        .select()
        .single();

      if (error) {
        console.error('❌ Error deleting incentive:', error);
        throw error;
      }

      console.log('✅ Staff incentive deleted:', data);
      return res.json({ message: "Incentive deleted successfully", data });
    } catch (error: any) {
      console.error("Error deleting staff incentive:", error);
      return res.status(500).json({ error: "Failed to delete staff incentive" });
    }
  });
}
