import type { Express, Request } from "express";
import { supabaseAuthMiddleware } from "../auth";
import { supabaseClient as supabase } from "../supabase-service";

export function registerPOSShiftsRoutes(app: Express) {
  // GET /api/pos-shifts - Get all POS shifts for workspace
  app.get("/api/pos-shifts", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const workspaceId = req.query.workspace_id as string;
      
      console.log('🕐 GET /api/pos-shifts - workspace_id:', workspaceId);
      
      if (!workspaceId) {
        console.log('❌ No workspace_id provided');
        return res.status(400).json({ error: "workspace_id is required" });
      }

      if (!supabase) {
        console.error('❌ Supabase client not initialized');
        return res.status(500).json({ error: 'Database connection error' });
      }

      const { data, error } = await supabase
        .from("pos_shifts")
        .select(`
          *,
          staff:staff_id (
            id,
            name,
            email,
            phone
          )
        `)
        .eq("workspace_id", workspaceId)
        .order("created_at", { ascending: false });

      if (error) {
        console.error('❌ Error fetching POS shifts:', error);
        throw error;
      }

      console.log(`✅ Found ${data?.length || 0} POS shifts for workspace ${workspaceId}`);
      return res.json(data || []);
    } catch (error: any) {
      console.error("Error fetching POS shifts:", error);
      return res.status(500).json({ error: "Failed to fetch POS shifts" });
    }
  });

  // POST /api/pos-shifts - Create new POS shift (start shift)
  app.post("/api/pos-shifts", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      console.log('➕ POST /api/pos-shifts - Creating POS shift');
      console.log('📝 Request body:', JSON.stringify(req.body, null, 2));
      
      const workspaceId = req.body.workspace_id;
      
      if (!workspaceId) {
        console.log('❌ No workspace_id provided');
        return res.status(400).json({ error: "workspace_id is required" });
      }

      if (!req.body.staff_id) {
        console.log('❌ No staff_id provided');
        return res.status(400).json({ error: "staff_id is required" });
      }

      if (!supabase) {
        console.error('❌ Supabase client not initialized');
        return res.status(500).json({ error: 'Database connection error' });
      }

      console.log('🏢 Workspace ID:', workspaceId);

      // Transform data to match database schema (snake_case)
      const shiftData = {
        workspace_id: workspaceId,
        staff_id: req.body.staff_id,
        start_time: req.body.start_time || new Date().toISOString(),
        end_time: req.body.end_time || null,
        status: req.body.status || 'active',
        opening_balance: req.body.opening_balance || 0,
        closing_balance: req.body.closing_balance || null,
        total_sales: req.body.total_sales || 0,
        transaction_count: req.body.transaction_count || 0,
        date: req.body.date || new Date().toISOString().split('T')[0],
      };

      console.log('💾 POS shift data to insert:', JSON.stringify(shiftData, null, 2));

      const { data, error } = await supabase
        .from("pos_shifts")
        .insert([shiftData])
        .select(`
          *,
          staff:staff_id (
            id,
            name,
            email,
            phone
          )
        `)
        .single();

      if (error) {
        console.error('❌ Supabase error:', error);
        throw error;
      }

      console.log('✅ POS shift created:', data);
      return res.status(201).json(data);
    } catch (error: any) {
      console.error("Error creating POS shift:", error);
      return res.status(500).json({ error: "Failed to create POS shift" });
    }
  });

  // PUT /api/pos-shifts/:id - Update POS shift (end shift)
  app.put("/api/pos-shifts/:id", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const { id } = req.params;
      console.log(`🔄 PUT /api/pos-shifts/${id} - Updating POS shift`);
      console.log('📝 Request body:', JSON.stringify(req.body, null, 2));

      if (!supabase) {
        console.error('❌ Supabase client not initialized');
        return res.status(500).json({ error: 'Database connection error' });
      }

      const updateData: any = {};
      
      if (req.body.end_time !== undefined) updateData.end_time = req.body.end_time;
      if (req.body.status !== undefined) updateData.status = req.body.status;
      if (req.body.closing_balance !== undefined) updateData.closing_balance = req.body.closing_balance;
      if (req.body.total_sales !== undefined) updateData.total_sales = req.body.total_sales;
      if (req.body.transaction_count !== undefined) updateData.transaction_count = req.body.transaction_count;

      console.log('💾 POS shift update data:', JSON.stringify(updateData, null, 2));

      const { data, error } = await supabase
        .from("pos_shifts")
        .update(updateData)
        .eq("id", id)
        .select(`
          *,
          staff:staff_id (
            id,
            name,
            email,
            phone
          )
        `)
        .single();

      if (error) {
        console.error('❌ Supabase error:', error);
        throw error;
      }

      console.log('✅ POS shift updated:', data);
      return res.json(data);
    } catch (error: any) {
      console.error("Error updating POS shift:", error);
      return res.status(500).json({ error: "Failed to update POS shift" });
    }
  });

  // DELETE /api/pos-shifts/:id - Delete POS shift
  app.delete("/api/pos-shifts/:id", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const { id } = req.params;
      console.log(`🗑️ DELETE /api/pos-shifts/${id}`);

      if (!supabase) {
        console.error('❌ Supabase client not initialized');
        return res.status(500).json({ error: 'Database connection error' });
      }

      const { error } = await supabase
        .from("pos_shifts")
        .delete()
        .eq("id", id);

      if (error) {
        console.error('❌ Supabase error:', error);
        throw error;
      }

      console.log('✅ POS shift deleted');
      return res.json({ success: true });
    } catch (error: any) {
      console.error("Error deleting POS shift:", error);
      return res.status(500).json({ error: "Failed to delete POS shift" });
    }
  });

  // GET /api/pos-shifts/active/:workspace_id - Get active shift for workspace
  app.get("/api/pos-shifts/active/:workspace_id", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const { workspace_id } = req.params;
      console.log(`🕐 GET /api/pos-shifts/active/${workspace_id}`);

      if (!supabase) {
        console.error('❌ Supabase client not initialized');
        return res.status(500).json({ error: 'Database connection error' });
      }

      const { data, error } = await supabase
        .from("pos_shifts")
        .select(`
          *,
          staff:staff_id (
            id,
            name,
            email,
            phone
          )
        `)
        .eq("workspace_id", workspace_id)
        .eq("status", "active")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error) {
        console.error('❌ Error fetching active shift:', error);
        throw error;
      }

      console.log('✅ Active shift:', data ? 'Found' : 'None');
      return res.json(data || null);
    } catch (error: any) {
      console.error("Error fetching active shift:", error);
      return res.status(500).json({ error: "Failed to fetch active shift" });
    }
  });
}
