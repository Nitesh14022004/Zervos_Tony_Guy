import type { Express } from "express";
import { supabaseAuthMiddleware } from "../auth";
import { supabaseClient } from "../supabase-service";

export function registerFixAppointmentsRoutes(app: Express) {
  // POST /api/fix-appointments - One-time fix to convert existing appointment amounts to paise
  app.post("/api/fix-appointments", supabaseAuthMiddleware, async (req: any, res) => {
    try {
      const workspaceId = req.query.workspace_id as string;

      if (!workspaceId) {
        return res.status(400).json({ error: "workspace_id is required" });
      }

      console.log('🔧 Fixing appointment amounts for workspace:', workspaceId);

      if (!supabaseClient) {
        console.error('❌ Supabase client not initialized');
        return res.status(500).json({ error: 'Database connection error' });
      }

      // Get all appointments with amounts less than 10000 (likely in rupees, not paise)
      const { data: appointments, error: fetchError } = await supabaseClient
        .from("appointments")
        .select("*")
        .eq("workspace_id", workspaceId)
        .not("amount", "is", null)
        .lt("amount", 10000); // Only fix amounts that look like they're in rupees

      if (fetchError) {
        console.error("❌ Error fetching appointments:", fetchError);
        return res.status(500).json({ error: "Failed to fetch appointments" });
      }

      if (!appointments || appointments.length === 0) {
        console.log('✅ No appointments need fixing');
        return res.json({ 
          success: true, 
          message: 'No appointments need fixing',
          updated: 0 
        });
      }

      console.log(`📊 Found ${appointments.length} appointments to fix`);

      // Update each appointment by multiplying amount by 100
      const updatePromises = appointments.map(async (apt) => {
        const newAmount = apt.amount * 100;
        console.log(`💰 Updating appointment ${apt.id}: ${apt.amount} → ${newAmount}`);
        
        const { error } = await supabaseClient
          .from("appointments")
          .update({ amount: newAmount })
          .eq("id", apt.id);

        if (error) {
          console.error(`❌ Error updating appointment ${apt.id}:`, error);
          return { id: apt.id, success: false, error: error.message };
        }

        return { id: apt.id, success: true, oldAmount: apt.amount, newAmount };
      });

      const results = await Promise.all(updatePromises);
      const successful = results.filter(r => r.success).length;
      const failed = results.filter(r => !r.success);

      console.log(`✅ Successfully updated ${successful} appointments`);
      if (failed.length > 0) {
        console.log(`⚠️ Failed to update ${failed.length} appointments:`, failed);
      }

      return res.json({
        success: true,
        message: `Updated ${successful} appointments`,
        updated: successful,
        failed: failed.length,
        details: results
      });

    } catch (error) {
      console.error("❌ Error fixing appointments:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });
}
