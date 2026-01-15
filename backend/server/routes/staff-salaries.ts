import type { Express, Request } from "express";
import { supabaseAuthMiddleware } from "../auth";
import { supabaseClient as supabase } from "../supabase-service";

export function registerStaffSalariesRoutes(app: Express) {
  // GET /api/staff-salaries - Get all staff salaries for workspace
  app.get("/api/staff-salaries", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const workspaceId = req.query.workspace_id as string;
      
      console.log('💰 GET /api/staff-salaries - workspace_id:', workspaceId);
      
      if (!workspaceId) {
        console.log('❌ No workspace_id provided');
        return res.status(400).json({ error: "workspace_id is required" });
      }

      const { data, error } = await supabase
        .from("staff_salaries")
        .select("*")
        .eq("workspace_id", workspaceId)
        .order("created_at", { ascending: false });

      if (error) {
        console.error('❌ Error fetching staff salaries:', error);
        throw error;
      }

      console.log(`✅ Found ${data?.length || 0} staff salaries for workspace ${workspaceId}`);
      return res.json(data || []);
    } catch (error: any) {
      console.error("Error fetching staff salaries:", error);
      return res.status(500).json({ error: "Failed to fetch staff salaries" });
    }
  });

  // POST /api/staff-salaries - Create new staff salary
  app.post("/api/staff-salaries", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      console.log('➕ POST /api/staff-salaries - Creating staff salary');
      console.log('📝 Request body:', JSON.stringify(req.body, null, 2));
      
      const workspaceId = req.body.workspace_id;
      
      if (!workspaceId) {
        console.log('❌ No workspace_id provided');
        return res.status(400).json({ error: "workspace_id is required" });
      }

      console.log('🏢 Workspace ID:', workspaceId);

      // Check if salary already exists for this staff
      const existingCheck = await supabase
        .from("staff_salaries")
        .select("id")
        .eq("workspace_id", workspaceId)
        .eq("staff_id", req.body.staff_id)
        .single();

      if (existingCheck.data && !req.body.id) {
        console.log('⚠️ Salary already exists for this staff');
        return res.status(400).json({ error: "Salary structure already exists for this staff member" });
      }

      // Transform data to match database schema (snake_case)
      const salaryData = {
        workspace_id: workspaceId,
        staff_id: req.body.staff_id,
        staff_name: req.body.staff_name,
        base_salary: req.body.base_salary,
        payment_schedule: req.body.payment_schedule || 'monthly',
        hra: req.body.hra || 0,
        transport: req.body.transport || 0,
        medical: req.body.medical || 0,
        other_allowance: req.body.other_allowance || 0,
        pf: req.body.pf || 0,
        tax: req.body.tax || 0,
        insurance: req.body.insurance || 0,
        other_deduction: req.body.other_deduction || 0,
        bank_name: req.body.bank_name || null,
        account_number: req.body.account_number || null,
        ifsc_code: req.body.ifsc_code || null,
        upi_id: req.body.upi_id || null,
        status: req.body.status || 'active',
      };

      console.log('💾 Staff salary data to insert:', JSON.stringify(salaryData, null, 2));

      const { data, error } = await supabase
        .from("staff_salaries")
        .insert([salaryData])
        .select()
        .single();

      if (error) {
        console.error('❌ Supabase error:', error);
        throw error;
      }

      console.log('✅ Staff salary created:', data);
      return res.status(201).json(data);
    } catch (error: any) {
      console.error("❌ Error creating staff salary:", error);
      console.error("Error details:", {
        message: error.message,
        code: error.code,
        details: error.details,
        hint: error.hint,
      });
      return res.status(500).json({ 
        error: "Failed to create staff salary",
        details: error.message,
        code: error.code,
        hint: error.hint,
      });
    }
  });

  // PUT /api/staff-salaries/:id - Update staff salary
  app.put("/api/staff-salaries/:id", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const { id } = req.params;
      
      console.log('✏️ PUT /api/staff-salaries/:id - id:', id);

      const updateData = {
        base_salary: req.body.base_salary,
        payment_schedule: req.body.payment_schedule,
        hra: req.body.hra || 0,
        transport: req.body.transport || 0,
        medical: req.body.medical || 0,
        other_allowance: req.body.other_allowance || 0,
        pf: req.body.pf || 0,
        tax: req.body.tax || 0,
        insurance: req.body.insurance || 0,
        other_deduction: req.body.other_deduction || 0,
        bank_name: req.body.bank_name || null,
        account_number: req.body.account_number || null,
        ifsc_code: req.body.ifsc_code || null,
        upi_id: req.body.upi_id || null,
        updated_at: new Date().toISOString(),
      };

      const { data, error } = await supabase
        .from("staff_salaries")
        .update(updateData)
        .eq("id", id)
        .select()
        .single();

      if (error) {
        console.error('❌ Error updating staff salary:', error);
        throw error;
      }

      console.log('✅ Staff salary updated:', data);
      return res.json(data);
    } catch (error: any) {
      console.error("Error updating staff salary:", error);
      return res.status(500).json({ error: "Failed to update staff salary" });
    }
  });

  // DELETE /api/staff-salaries/:id - Delete staff salary
  app.delete("/api/staff-salaries/:id", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const { id } = req.params;
      
      console.log('🗑️ DELETE /api/staff-salaries/:id - id:', id);

      const { data, error } = await supabase
        .from("staff_salaries")
        .delete()
        .eq("id", id)
        .select()
        .single();

      if (error) {
        console.error('❌ Error deleting staff salary:', error);
        throw error;
      }

      console.log('✅ Staff salary deleted');
      return res.json({ success: true, deletedSalary: data });
    } catch (error: any) {
      console.error("Error deleting staff salary:", error);
      return res.status(500).json({ error: "Failed to delete staff salary" });
    }
  });
}
