import type { Express, Request } from "express";
import { supabaseAuthMiddleware } from "../auth";
import { supabaseClient as supabase } from "../supabase-service";

export function registerBookingSessionsRoutes(app: Express) {
  // GET /api/booking-sessions - Get all booking sessions for user
  app.get("/api/booking-sessions", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const workspaceId = req.query.workspace_id as string;
      const userId = req.user?.userId;
      
      console.log('📅 GET /api/booking-sessions - workspace_id:', workspaceId, 'user_id:', userId);
      
      if (!userId) {
        console.log('❌ No user_id found in request');
        return res.status(401).json({ error: "Unauthorized" });
      }

      // Use authenticated client for RLS to work on SELECT
      const authHeader = req.headers.authorization;
      const token = authHeader?.slice(7);
      
      if (!token) {
        return res.status(401).json({ error: "No auth token" });
      }

      const { createClient } = await import('@supabase/supabase-js');
      const authClient = createClient(
        process.env.SUPABASE_URL || '',
        process.env.SUPABASE_ANON_KEY || '',
        { global: { headers: { Authorization: `Bearer ${token}` } } }
      );

      let query = authClient
        .from("booking_sessions")
        .select("*")
        .eq("user_id", userId);

      if (workspaceId) {
        query = query.eq("workspace_id", workspaceId);
      }

      const { data, error } = await query.order("created_at", { ascending: false });

      if (error) {
        console.error('❌ Error fetching booking sessions:', error);
        throw error;
      }

      console.log(`✅ Found ${data?.length || 0} booking sessions`);
      return res.json(data || []);
    } catch (error: any) {
      console.error("Error fetching booking sessions:", error);
      return res.status(500).json({ error: "Failed to fetch booking sessions" });
    }
  });

  // GET /api/booking-sessions/:id - Get a specific booking session
  app.get("/api/booking-sessions/:id", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const { id } = req.params;
      const userId = req.user?.userId;
      
      console.log('📅 GET /api/booking-sessions/:id - id:', id, 'user_id:', userId);
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      // Use authenticated client for RLS to work on SELECT
      const authHeader = req.headers.authorization;
      const token = authHeader?.slice(7);
      
      if (!token) {
        return res.status(401).json({ error: "No auth token" });
      }

      const { createClient } = await import('@supabase/supabase-js');
      const authClient = createClient(
        process.env.SUPABASE_URL || '',
        process.env.SUPABASE_ANON_KEY || '',
        { global: { headers: { Authorization: `Bearer ${token}` } } }
      );

      const { data, error } = await authClient
        .from("booking_sessions")
        .select("*")
        .eq("id", id)
        .eq("user_id", userId)
        .single();

      if (error) {
        console.error('❌ Error fetching booking session:', error);
        throw error;
      }

      console.log(`✅ Found booking session:`, data);
      return res.json(data);
    } catch (error: any) {
      console.error("Error fetching booking session:", error);
      return res.status(500).json({ error: "Failed to fetch booking session" });
    }
  });

  // POST /api/booking-sessions - Create new booking session
  app.post("/api/booking-sessions", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      console.log('➕ POST /api/booking-sessions - Creating booking session');
      console.log('📝 Request body:', JSON.stringify(req.body, null, 2));
      
      const userId = req.user?.userId;
      const workspaceId = req.body.workspace_id;
      
      console.log('👤 userId:', userId);
      console.log('🏢 workspaceId:', workspaceId);
      
      if (!userId) {
        console.log('❌ No user_id found');
        return res.status(401).json({ error: "Unauthorized" });
      }

      if (!workspaceId) {
        console.log('❌ No workspace_id provided');
        return res.status(400).json({ error: "workspace_id is required" });
      }

      // Generate unique booking link
      const bookingLink = `${workspaceId}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

      const sessionData = {
        user_id: userId as string, // userId is already a UUID string from auth.getUser()
        workspace_id: workspaceId,
        title: req.body.title,
        description: req.body.description,
        duration: req.body.duration,
        price: req.body.price || 0,
        currency: req.body.currency || 'INR',
        booking_link: bookingLink,
        is_active: req.body.is_active !== false,
        require_payment: req.body.require_payment || false,
        require_approval: req.body.require_approval || false,
        max_bookings_per_day: req.body.max_bookings_per_day,
        buffer_time: req.body.buffer_time || 0,
        availability_schedule: req.body.availability_schedule || [],
        custom_fields: req.body.custom_fields || [],
      };

      console.log('💾 Inserting session data:', JSON.stringify(sessionData, null, 2));

      // Use the auth token from the request header for RLS to work
      const authHeader = req.headers.authorization;
      const token = authHeader?.slice(7);
      
      console.log('🔐 Using auth token for RLS:', !!token);
      
      const { data, error } = await supabase
        .auth.getUser(token)
        .then(async ({ data: userData, error: userError }) => {
          if (userError) throw userError;
          
          // Create an authenticated Supabase client with the user's token
          const { createClient } = await import('@supabase/supabase-js');
          const authClient = createClient(
            process.env.SUPABASE_URL || '',
            process.env.SUPABASE_ANON_KEY || '',
            { global: { headers: { Authorization: `Bearer ${token}` } } }
          );
          
          return authClient
            .from("booking_sessions")
            .insert(sessionData)
            .select()
            .single();
        });

      if (error) {
        console.error('❌ Error creating booking session:', error);
        throw error;
      }

      console.log('✅ Booking session created:', data);
      return res.status(201).json(data);
    } catch (error: any) {
      console.error("Error creating booking session:", error);
      return res.status(500).json({ error: error.message || "Failed to create booking session" });
    }
  });

  // PUT /api/booking-sessions/:id - Update booking session
  app.put("/api/booking-sessions/:id", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const { id } = req.params;
      const userId = req.user?.userId;
      
      console.log('✏️ PUT /api/booking-sessions/:id - id:', id, 'user_id:', userId);
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const updateData = {
        title: req.body.title,
        description: req.body.description,
        duration: req.body.duration,
        price: req.body.price,
        currency: req.body.currency,
        is_active: req.body.is_active,
        require_payment: req.body.require_payment,
        require_approval: req.body.require_approval,
        max_bookings_per_day: req.body.max_bookings_per_day,
        buffer_time: req.body.buffer_time,
        availability_schedule: req.body.availability_schedule,
        custom_fields: req.body.custom_fields,
        updated_at: new Date().toISOString(),
      };

      console.log('💾 Updating session data:', updateData);

      // Use authenticated client for RLS to work on UPDATE
      const authHeader = req.headers.authorization;
      const token = authHeader?.slice(7);
      
      if (!token) {
        return res.status(401).json({ error: "No auth token" });
      }

      const { createClient } = await import('@supabase/supabase-js');
      const authClient = createClient(
        process.env.SUPABASE_URL || '',
        process.env.SUPABASE_ANON_KEY || '',
        { global: { headers: { Authorization: `Bearer ${token}` } } }
      );

      const { data, error } = await authClient
        .from("booking_sessions")
        .update(updateData)
        .eq("id", id)
        .eq("user_id", userId)
        .select()
        .single();

      if (error) {
        console.error('❌ Error updating booking session:', error);
        throw error;
      }

      console.log('✅ Booking session updated:', data);
      return res.json(data);
    } catch (error: any) {
      console.error("Error updating booking session:", error);
      return res.status(500).json({ error: "Failed to update booking session" });
    }
  });

  // DELETE /api/booking-sessions/:id - Delete booking session
  app.delete("/api/booking-sessions/:id", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const { id } = req.params;
      const userId = req.user?.userId;
      
      console.log('🗑️ DELETE /api/booking-sessions/:id - id:', id, 'user_id:', userId);
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      // Use authenticated client for RLS to work on DELETE
      const authHeader = req.headers.authorization;
      const token = authHeader?.slice(7);
      
      if (!token) {
        return res.status(401).json({ error: "No auth token" });
      }

      const { createClient } = await import('@supabase/supabase-js');
      const authClient = createClient(
        process.env.SUPABASE_URL || '',
        process.env.SUPABASE_ANON_KEY || '',
        { global: { headers: { Authorization: `Bearer ${token}` } } }
      );

      const { error } = await authClient
        .from("booking_sessions")
        .delete()
        .eq("id", id)
        .eq("user_id", userId);

      if (error) {
        console.error('❌ Error deleting booking session:', error);
        throw error;
      }

      console.log('✅ Booking session deleted');
      return res.status(204).send();
    } catch (error: any) {
      console.error("Error deleting booking session:", error);
      return res.status(500).json({ error: "Failed to delete booking session" });
    }
  });
}
