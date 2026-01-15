import type { Express, Request } from "express";
import { supabaseAuthMiddleware } from "../auth";
import { supabaseClient as supabase } from "../supabase-service";

export function registerTimeSlotsRoutes(app: Express) {
  // GET /api/time-slots/custom - Get custom time slots for a workspace
  app.get("/api/time-slots/custom", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      if (!supabase) {
        return res.status(500).json({ error: "Supabase client not initialized" });
      }

      const { workspace_id } = req.query;
      const userId = (req as any).user?.userId;
      const token = (req as any).token;

      if (!workspace_id) {
        return res.status(400).json({ error: "workspace_id is required" });
      }

      if (!userId || !token) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const { data, error } = await supabase
        .from("custom_time_slots")
        .select("*")
        .eq("workspace_id", workspace_id)
        .order("slot_date", { ascending: true })
        .order("start_time", { ascending: true });

      if (error) {
        console.error("Error fetching custom time slots:", error);
        return res.status(400).json({ error: error.message });
      }

      // Transform to frontend format
      const slots = (data || []).map((slot: any) => ({
        id: slot.id,
        date: slot.slot_date,
        startTime: slot.start_time,
        endTime: slot.end_time,
        note: slot.note,
        workspaceId: slot.workspace_id,
      }));

      return res.json(slots);
    } catch (error: any) {
      console.error("Error fetching custom time slots:", error);
      return res.status(500).json({ error: "Failed to fetch custom time slots" });
    }
  });

  // POST /api/time-slots/custom - Create a custom time slot
  app.post("/api/time-slots/custom", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      if (!supabase) {
        return res.status(500).json({ error: "Supabase client not initialized" });
      }

      const { workspace_id, date, start_time, end_time, note } = req.body;
      const userId = (req as any).user?.userId;
      const token = (req as any).token;

      if (!workspace_id || !date || !start_time || !end_time) {
        return res.status(400).json({ error: "Missing required fields" });
      }

      if (!userId || !token) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const { data, error } = await supabase
        .from("custom_time_slots")
        .insert([
          {
            workspace_id,
            slot_date: date,
            start_time,
            end_time,
            note: note || null,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          },
        ])
        .select()
        .single();

      if (error) {
        console.error("Error creating custom time slot:", error);
        return res.status(400).json({ error: error.message });
      }

      const slot = {
        id: data.id,
        date: data.slot_date,
        startTime: data.start_time,
        endTime: data.end_time,
        note: data.note,
        workspaceId: data.workspace_id,
      };

      return res.status(201).json(slot);
    } catch (error: any) {
      console.error("Error creating custom time slot:", error);
      return res.status(500).json({ error: "Failed to create custom time slot" });
    }
  });

  // DELETE /api/time-slots/custom/:id - Delete a custom time slot
  app.delete("/api/time-slots/custom/:id", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      if (!supabase) {
        return res.status(500).json({ error: "Supabase client not initialized" });
      }

      const { id } = req.params;
      const userId = (req as any).user?.userId;
      const token = (req as any).token;

      if (!userId || !token) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const { error } = await supabase
        .from("custom_time_slots")
        .delete()
        .eq("id", id);

      if (error) {
        console.error("Error deleting custom time slot:", error);
        return res.status(400).json({ error: error.message });
      }

      return res.json({ message: "Custom time slot deleted" });
    } catch (error: any) {
      console.error("Error deleting custom time slot:", error);
      return res.status(500).json({ error: "Failed to delete custom time slot" });
    }
  });

  // GET /api/time-slots/blocked - Get blocked time slots for a workspace
  app.get("/api/time-slots/blocked", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      if (!supabase) {
        return res.status(500).json({ error: "Supabase client not initialized" });
      }

      const { workspace_id } = req.query;
      const userId = (req as any).user?.userId;
      const token = (req as any).token;

      if (!workspace_id) {
        return res.status(400).json({ error: "workspace_id is required" });
      }

      if (!userId || !token) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const { data, error } = await supabase
        .from("blocked_time_slots")
        .select("*")
        .eq("workspace_id", workspace_id)
        .order("slot_date", { ascending: true })
        .order("start_time", { ascending: true });

      if (error) {
        console.error("Error fetching blocked time slots:", error);
        return res.status(400).json({ error: error.message });
      }

      // Transform to frontend format
      const slots = (data || []).map((slot: any) => ({
        id: slot.id,
        date: slot.slot_date,
        startTime: slot.start_time,
        endTime: slot.end_time,
        workspaceId: slot.workspace_id,
      }));

      return res.json(slots);
    } catch (error: any) {
      console.error("Error fetching blocked time slots:", error);
      return res.status(500).json({ error: "Failed to fetch blocked time slots" });
    }
  });

  // POST /api/time-slots/blocked - Create a blocked time slot
  app.post("/api/time-slots/blocked", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      if (!supabase) {
        return res.status(500).json({ error: "Supabase client not initialized" });
      }

      const { workspace_id, date, start_time, end_time } = req.body;
      const userId = (req as any).user?.userId;
      const token = (req as any).token;

      if (!workspace_id || !date || !start_time || !end_time) {
        return res.status(400).json({ error: "Missing required fields" });
      }

      if (!userId || !token) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const { data, error } = await supabase
        .from("blocked_time_slots")
        .insert([
          {
            workspace_id,
            slot_date: date,
            start_time,
            end_time,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          },
        ])
        .select()
        .single();

      if (error) {
        console.error("Error creating blocked time slot:", error);
        return res.status(400).json({ error: error.message });
      }

      const slot = {
        id: data.id,
        date: data.slot_date,
        startTime: data.start_time,
        endTime: data.end_time,
        workspaceId: data.workspace_id,
      };

      return res.status(201).json(slot);
    } catch (error: any) {
      console.error("Error creating blocked time slot:", error);
      return res.status(500).json({ error: "Failed to create blocked time slot" });
    }
  });

  // DELETE /api/time-slots/blocked/:id - Delete a blocked time slot
  app.delete("/api/time-slots/blocked/:id", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      if (!supabase) {
        return res.status(500).json({ error: "Supabase client not initialized" });
      }

      const { id } = req.params;
      const userId = (req as any).user?.userId;
      const token = (req as any).token;

      if (!userId || !token) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const { error } = await supabase
        .from("blocked_time_slots")
        .delete()
        .eq("id", id);

      if (error) {
        console.error("Error deleting blocked time slot:", error);
        return res.status(400).json({ error: error.message });
      }

      return res.json({ message: "Blocked time slot deleted" });
    } catch (error: any) {
      console.error("Error deleting blocked time slot:", error);
      return res.status(500).json({ error: "Failed to delete blocked time slot" });
    }
  });
}
