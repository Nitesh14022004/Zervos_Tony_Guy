import type { Express, Request } from "express";
import { supabaseAuthMiddleware } from "../auth";

export function registerBookingStaffRoutes(app: Express) {
  // GET /api/booking-sessions/:sessionId/staff - Get all staff assigned to a session
  app.get("/api/booking-sessions/:sessionId/staff", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const { sessionId } = req.params;
      const userId = req.user?.userId;
      
      console.log('📋 GET /api/booking-sessions/:sessionId/staff - sessionId:', sessionId, 'user_id:', userId);
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      // Use authenticated client for RLS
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

      // First verify the session belongs to the user
      const { data: session, error: sessionError } = await authClient
        .from("booking_sessions")
        .select("id")
        .eq("id", sessionId)
        .eq("user_id", userId)
        .single();

      if (sessionError || !session) {
        return res.status(403).json({ error: "Session not found or unauthorized" });
      }

      const { data: staff, error } = await authClient
        .from("booking_staff")
        .select("*")
        .eq("booking_session_id", sessionId)
        .order("priority", { ascending: true });

      if (error) {
        console.error('❌ Error fetching booking staff:', error);
        throw error;
      }

      console.log(`✅ Found ${staff?.length || 0} staff members for session`);
      return res.json(staff || []);
    } catch (error: any) {
      console.error("Error fetching booking staff:", error);
      return res.status(500).json({ error: "Failed to fetch booking staff" });
    }
  });

  // POST /api/booking-sessions/:sessionId/staff - Assign staff to a session
  app.post("/api/booking-sessions/:sessionId/staff", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const { sessionId } = req.params;
      const { staff_id, is_primary, priority } = req.body;
      const userId = req.user?.userId;
      const workspaceId = req.body.workspace_id;
      
      console.log('➕ POST /api/booking-sessions/:sessionId/staff - sessionId:', sessionId, 'staff_id:', staff_id);
      
      if (!userId || !staff_id || !workspaceId) {
        return res.status(400).json({ error: "Missing required fields" });
      }

      // Use authenticated client for RLS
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

      // Verify session belongs to user
      const { data: session, error: sessionError } = await authClient
        .from("booking_sessions")
        .select("id")
        .eq("id", sessionId)
        .eq("user_id", userId)
        .single();

      if (sessionError || !session) {
        return res.status(403).json({ error: "Session not found or unauthorized" });
      }

      const staffData = {
        booking_session_id: sessionId,
        staff_id,
        workspace_id: workspaceId,
        is_primary: is_primary || false,
        priority: priority || 0,
      };

      console.log('💾 Inserting booking staff:', staffData);

      const { data, error } = await authClient
        .from("booking_staff")
        .insert(staffData)
        .select()
        .single();

      if (error) {
        console.error('❌ Error assigning staff:', error);
        throw error;
      }

      console.log('✅ Staff assigned:', data);
      return res.status(201).json(data);
    } catch (error: any) {
      console.error("Error assigning staff:", error);
      return res.status(500).json({ error: error.message || "Failed to assign staff" });
    }
  });

  // DELETE /api/booking-sessions/:sessionId/staff/:staffId - Remove staff from a session
  app.delete("/api/booking-sessions/:sessionId/staff/:staffId", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const { sessionId, staffId } = req.params;
      const userId = req.user?.userId;
      
      console.log('🗑️ DELETE /api/booking-sessions/:sessionId/staff/:staffId - sessionId:', sessionId, 'staffId:', staffId);
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      // Use authenticated client for RLS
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

      // Verify session belongs to user
      const { data: session, error: sessionError } = await authClient
        .from("booking_sessions")
        .select("id")
        .eq("id", sessionId)
        .eq("user_id", userId)
        .single();

      if (sessionError || !session) {
        return res.status(403).json({ error: "Session not found or unauthorized" });
      }

      const { error } = await authClient
        .from("booking_staff")
        .delete()
        .eq("booking_session_id", sessionId)
        .eq("staff_id", staffId);

      if (error) {
        console.error('❌ Error removing staff:', error);
        throw error;
      }

      console.log('✅ Staff removed from session');
      return res.status(204).send();
    } catch (error: any) {
      console.error("Error removing staff:", error);
      return res.status(500).json({ error: "Failed to remove staff" });
    }
  });

  // PUT /api/booking-sessions/:sessionId/staff/:staffId - Update staff assignment
  app.put("/api/booking-sessions/:sessionId/staff/:staffId", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const { sessionId, staffId } = req.params;
      const { is_primary, priority } = req.body;
      const userId = req.user?.userId;
      
      console.log('✏️ PUT /api/booking-sessions/:sessionId/staff/:staffId - sessionId:', sessionId, 'staffId:', staffId);
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      // Use authenticated client for RLS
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

      // Verify session belongs to user
      const { data: session, error: sessionError } = await authClient
        .from("booking_sessions")
        .select("id")
        .eq("id", sessionId)
        .eq("user_id", userId)
        .single();

      if (sessionError || !session) {
        return res.status(403).json({ error: "Session not found or unauthorized" });
      }

      const updateData: any = {};
      if (is_primary !== undefined) updateData.is_primary = is_primary;
      if (priority !== undefined) updateData.priority = priority;

      console.log('💾 Updating booking staff:', updateData);

      const { data, error } = await authClient
        .from("booking_staff")
        .update(updateData)
        .eq("booking_session_id", sessionId)
        .eq("staff_id", staffId)
        .select()
        .single();

      if (error) {
        console.error('❌ Error updating staff assignment:', error);
        throw error;
      }

      console.log('✅ Staff assignment updated:', data);
      return res.json(data);
    } catch (error: any) {
      console.error("Error updating staff assignment:", error);
      return res.status(500).json({ error: "Failed to update staff assignment" });
    }
  });

  // GET /api/team-members/:memberId/assigned-sessions-count - Get count of assigned sessions for a team member
  app.get("/api/team-members/:memberId/assigned-sessions-count", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const { memberId } = req.params;
      const workspaceId = req.query.workspace_id as string;

      console.log('📊 GET /api/team-members/:memberId/assigned-sessions-count - memberId:', memberId, 'workspace_id:', workspaceId);

      if (!memberId || !workspaceId) {
        return res.status(400).json({ error: "memberId and workspace_id are required" });
      }

      const { supabaseClient } = await import("../supabase-service");
      
      if (!supabaseClient) {
        console.error('❌ Supabase client not initialized');
        return res.status(500).json({ error: "Database service not configured" });
      }

      // Count assigned sessions for this team member
      const { count, error } = await supabaseClient
        .from("booking_staff")
        .select("*", { count: "exact", head: true })
        .eq("staff_id", memberId)
        .eq("workspace_id", workspaceId);

      if (error) {
        console.error('❌ Error counting assigned sessions:', error);
        throw error;
      }

      console.log(`✅ Team member ${memberId} has ${count || 0} assigned sessions`);
      return res.json({ 
        memberId,
        workspaceId,
        assignedSessionsCount: count || 0
      });
    } catch (error: any) {
      console.error("Error counting assigned sessions:", error);
      return res.status(500).json({ error: "Failed to count assigned sessions" });
    }
  });

  // GET /api/team-members/:memberId/assigned-sessions-count - Get count of assigned sessions for a team member
  app.get("/api/team-members/:memberId/assigned-sessions-count", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const { memberId } = req.params;
      const workspaceId = req.query.workspace_id as string;

      console.log('📊 GET /api/team-members/:memberId/assigned-sessions-count - memberId:', memberId, 'workspace_id:', workspaceId);

      if (!memberId || !workspaceId) {
        return res.status(400).json({ error: "memberId and workspace_id are required" });
      }

      const { supabaseClient } = await import("../supabase-service");
      
      if (!supabaseClient) {
        console.error('❌ Supabase client not initialized');
        return res.status(500).json({ error: "Database service not configured" });
      }

      // Count assigned sessions for this team member using correct column names
      const { count, error } = await supabaseClient
        .from("booking_staff")
        .select("*", { count: "exact", head: true })
        .eq("staff_id", memberId)
        .eq("workspace_id", workspaceId);

      if (error) {
        console.error('❌ Error fetching assigned sessions count:', error);
        console.error('Error details:', error.message, error.code);
        throw error;
      }

      console.log(`✅ Team member ${memberId} has ${count || 0} assigned sessions`);
      return res.json({
        memberId,
        workspaceId,
        assignedSessionsCount: count || 0
      });
    } catch (error: any) {
      console.error("Error fetching assigned sessions count:", error);
      return res.status(500).json({ error: "Failed to fetch assigned sessions count" });
    }
  });

  // GET /api/team-members/:memberId/assigned-sessions - Get all assigned sessions for a team member
  app.get("/api/team-members/:memberId/assigned-sessions", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const { memberId } = req.params;
      const workspaceId = req.query.workspace_id as string;

      console.log('📋 GET /api/team-members/:memberId/assigned-sessions - memberId:', memberId, 'workspace_id:', workspaceId);

      if (!memberId || !workspaceId) {
        return res.status(400).json({ error: "memberId and workspace_id are required" });
      }

      const { supabaseAdmin } = await import("../supabase-service");
      
      if (!supabaseAdmin) {
        console.error('❌ Supabase admin client not initialized');
        return res.status(500).json({ error: "Database service not configured" });
      }

      // Get all assigned sessions with session details
      const { data, error } = await supabaseAdmin
        .from("booking_staff")
        .select(`
          id,
          booking_session_id,
          is_primary,
          priority,
          created_at,
          booking_sessions (
            id,
            title,
            description,
            status,
            created_at
          )
        `)
        .eq("staff_id", memberId)
        .eq("workspace_id", workspaceId)
        .order("priority", { ascending: true });

      if (error) {
        console.error('❌ Error fetching assigned sessions:', error);
        throw error;
      }

      console.log(`✅ Fetched ${data?.length || 0} assigned sessions for team member ${memberId}`);
      return res.json({
        memberId,
        workspaceId,
        assignedSessions: data || [],
        count: data?.length || 0
      });
    } catch (error: any) {
      console.error("Error fetching assigned sessions:", error);
      return res.status(500).json({ error: "Failed to fetch assigned sessions" });
    }
  });
}
