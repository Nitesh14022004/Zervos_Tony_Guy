import type { Express, Request } from "express";
import { supabaseAuthMiddleware } from "../auth";
import { supabaseClient as supabase } from "../supabase-service";

export function registerBookingsRoutes(app: Express) {
  // GET /api/bookings - Get all bookings for workspace
  app.get("/api/bookings", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const workspaceId = req.query.workspace_id as string;
      
      console.log('📋 GET /api/bookings - workspace_id:', workspaceId);
      
      if (!workspaceId) {
        console.log('❌ No workspace_id provided');
        return res.status(400).json({ error: "workspace_id is required" });
      }

      const { data, error } = await supabase
        .from("bookings")
        .select("*")
        .eq("workspace_id", workspaceId)
        .order("created_at", { ascending: false });

      if (error) {
        console.error('❌ Error fetching bookings:', error);
        throw error;
      }

      console.log(`✅ Found ${data?.length || 0} bookings for workspace ${workspaceId}`);
      return res.json(data || []);
    } catch (error: any) {
      console.error("Error fetching bookings:", error);
      return res.status(500).json({ error: "Failed to fetch bookings" });
    }
  });

  // POST /api/bookings - Create new booking
  app.post("/api/bookings", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      console.log('➕ POST /api/bookings - Creating booking');
      console.log('📝 Request body:', JSON.stringify(req.body, null, 2));
      
      const {
        workspace_id,
        session_id,
        customer_name,
        customer_email,
        customer_phone,
        booking_date,
        booking_time,
        status,
        amount,
        notes,
      } = req.body;

      if (!workspace_id || !customer_name || !customer_email || !booking_date || !booking_time) {
        console.log('❌ Missing required fields');
        return res.status(400).json({ error: "Missing required fields" });
      }

      // Use existing bookings table schema from 0001
      const bookingData = {
        workspace_id,
        customer_name,
        customer_email,
        customer_phone: customer_phone || null,
        booking_date,
        booking_time,
        status: status || "pending",
        total_amount: amount || null,
        notes: notes || null,
        services: [],
        products: [],
      };

      console.log('💾 Booking data to insert:', JSON.stringify(bookingData, null, 2));

      const { data, error } = await supabase
        .from("bookings")
        .insert([bookingData])
        .select()
        .single();

      if (error) {
        console.error('❌ Supabase error:', error);
        throw error;
      }

      console.log('✅ Booking created:', data);
      return res.status(201).json(data);
    } catch (error: any) {
      console.error("❌ Error creating booking:", error);
      return res.status(500).json({ 
        error: "Failed to create booking",
        details: error.message,
      });
    }
  });

  // PUT /api/bookings/:id - Update booking
  app.put("/api/bookings/:id", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const { id } = req.params;
      const { workspace_id, status, notes, amount } = req.body;

      console.log('✏️ PUT /api/bookings/:id - id:', id);

      if (!workspace_id) {
        return res.status(400).json({ error: "workspace_id is required" });
      }

      const updateData: any = {
        updated_at: new Date().toISOString(),
      };

      if (status !== undefined) updateData.status = status;
      if (notes !== undefined) updateData.notes = notes;
      if (amount !== undefined) updateData.total_amount = amount;

      const { data, error } = await supabase
        .from("bookings")
        .update(updateData)
        .eq("id", id)
        .eq("workspace_id", workspace_id)
        .select()
        .single();

      if (error) {
        console.error('❌ Error updating booking:', error);
        throw error;
      }

      console.log('✅ Booking updated:', data);
      return res.json(data);
    } catch (error: any) {
      console.error("Error updating booking:", error);
      return res.status(500).json({ error: "Failed to update booking" });
    }
  });

  // DELETE /api/bookings/:id - Delete booking
  app.delete("/api/bookings/:id", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const { id } = req.params;
      const { workspace_id } = req.query;

      console.log('🗑️ DELETE /api/bookings/:id - id:', id, 'workspace_id:', workspace_id);

      if (!workspace_id) {
        return res.status(400).json({ error: "workspace_id is required" });
      }

      const { error } = await supabase
        .from("bookings")
        .delete()
        .eq("id", id)
        .eq("workspace_id", workspace_id as string);

      if (error) {
        console.error('❌ Error deleting booking:', error);
        throw error;
      }

      console.log('✅ Booking deleted');
      return res.status(204).send();
    } catch (error: any) {
      console.error("Error deleting booking:", error);
      return res.status(500).json({ error: "Failed to delete booking" });
    }
  });
}
