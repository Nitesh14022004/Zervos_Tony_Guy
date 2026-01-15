import type { Express, Request } from "express";
import { supabaseAuthMiddleware } from "../auth";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.SUPABASE_URL!;
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY!;

export function registerTeamAttendanceRoutes(app: Express) {
  // GET /api/team-attendance - Get attendance records
  app.get("/api/team-attendance", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const workspaceId = req.query.workspace_id as string;
      const startDate = req.query.start_date as string;
      const endDate = req.query.end_date as string;
      const memberId = req.query.member_id as string;

      console.log('📋 GET /api/team-attendance', { workspaceId, startDate, endDate, memberId });

      if (!workspaceId) {
        return res.status(400).json({ error: "workspace_id is required" });
      }

      // Create authenticated Supabase client with user's token for RLS
      const token = (req as any).token;
      const supabase = createClient(supabaseUrl, supabaseAnonKey, {
        global: { headers: { Authorization: `Bearer ${token}` } }
      });

      let query = supabase
        .from("team_attendance")
        .select("*")
        .eq("workspace_id", workspaceId);

      if (startDate && endDate) {
        query = query.gte("date", startDate).lte("date", endDate);
      }

      if (memberId) {
        query = query.eq("member_id", memberId);
      }

      const { data, error } = await query.order("date", { ascending: false });

      if (error) {
        console.error('❌ Error fetching attendance:', error);
        throw error;
      }

      // Transform data to match frontend expectations (snake_case to camelCase)
      const transformedData = data?.map(record => ({
        id: record.id,
        member_id: record.member_id,
        member_name: record.notes?.split('|')[0] || '', // Temporary workaround
        date: record.date,
        check_in: record.check_in_time,
        check_out: record.check_out_time,
        status: record.status,
        method: record.method,
        notes: record.notes,
        location: record.location,
        work_hours: record.work_hours
      })) || [];

      console.log(`✅ Found ${transformedData.length} attendance records`);
      return res.json(transformedData);
    } catch (error: any) {
      console.error("Error fetching attendance records:", error);
      return res.status(500).json({ error: "Failed to fetch attendance records" });
    }
  });

  // POST /api/team-attendance - Create or update attendance record
  app.post("/api/team-attendance", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      console.log('➕ POST /api/team-attendance - Creating attendance record');
      console.log('📝 Request body:', JSON.stringify(req.body, null, 2));

      const {
        workspace_id,
        member_id,
        member_name,
        date,
        check_in,
        check_out,
        status,
        method,
        notes,
        location,
        work_hours
      } = req.body;

      if (!workspace_id || !member_id || !date) {
        return res.status(400).json({ error: "workspace_id, member_id, and date are required" });
      }

      // Create authenticated Supabase client with user's token for RLS
      const token = (req as any).token;
      const supabase = createClient(supabaseUrl, supabaseAnonKey, {
        global: { headers: { Authorization: `Bearer ${token}` } }
      });

      // Check if record exists for this member on this date
      const { data: existing } = await supabase
        .from("team_attendance")
        .select("id")
        .eq("workspace_id", workspace_id)
        .eq("member_id", member_id)
        .eq("date", date)
        .single();

      const attendanceData = {
        workspace_id,
        member_id: member_id,
        date,
        check_in_time: check_in || null,
        check_out_time: check_out || null,
        status: status || 'present',
        method: method || 'manual',
        notes: notes || null,
        location: location || null,
        work_hours: work_hours || null,
        updated_at: new Date().toISOString()
      };

      let result;

      if (existing?.id) {
        // Update existing record
        const { data, error } = await supabase
          .from("team_attendance")
          .update(attendanceData)
          .eq("id", existing.id)
          .select()
          .single();

        if (error) {
          console.error('❌ Error updating attendance:', error);
          throw error;
        }
        result = data;
        console.log('✅ Attendance record updated:', result);
      } else {
        // Insert new record
        const { data, error } = await supabase
          .from("team_attendance")
          .insert([attendanceData])
          .select()
          .single();

        if (error) {
          console.error('❌ Error creating attendance:', error);
          throw error;
        }
        result = data;
        console.log('✅ Attendance record created:', result);
      }

      return res.status(201).json(result);
    } catch (error: any) {
      console.error("❌ Error processing attendance:", error);
      return res.status(500).json({ error: "Failed to process attendance record" });
    }
  });

  // PUT /api/team-attendance/:id - Update specific attendance record
  app.put("/api/team-attendance/:id", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const { id } = req.params;
      console.log('✏️ PUT /api/team-attendance/:id - Updating attendance record', id);

      // Create authenticated Supabase client with user's token for RLS
      const token = (req as any).token;
      const supabase = createClient(supabaseUrl, supabaseAnonKey, {
        global: { headers: { Authorization: `Bearer ${token}` } }
      });

      const { data, error } = await supabase
        .from("team_attendance")
        .update(req.body)
        .eq("id", id)
        .select()
        .single();

      if (error) {
        console.error('❌ Error updating attendance:', error);
        throw error;
      }

      console.log('✅ Attendance record updated:', data);
      return res.json(data);
    } catch (error: any) {
      console.error("Error updating attendance:", error);
      return res.status(500).json({ error: "Failed to update attendance record" });
    }
  });

  // DELETE /api/team-attendance/:id - Delete attendance record
  app.delete("/api/team-attendance/:id", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const { id } = req.params;
      console.log('🗑️ DELETE /api/team-attendance/:id - Deleting attendance record', id);

      // Create authenticated Supabase client with user's token for RLS
      const token = (req as any).token;
      const supabase = createClient(supabaseUrl, supabaseAnonKey, {
        global: { headers: { Authorization: `Bearer ${token}` } }
      });

      const { error } = await supabase
        .from("team_attendance")
        .delete()
        .eq("id", id);

      if (error) {
        console.error('❌ Error deleting attendance:', error);
        throw error;
      }

      console.log('✅ Attendance record deleted');
      return res.json({ success: true });
    } catch (error: any) {
      console.error("Error deleting attendance:", error);
      return res.status(500).json({ error: "Failed to delete attendance record" });
    }
  });

  // GET /api/biometric-logs - Get biometric logs
  app.get("/api/biometric-logs", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const workspaceId = req.query.workspace_id as string;
      const startDate = req.query.start_date as string;
      const memberId = req.query.member_id as string;

      console.log('📋 GET /api/biometric-logs', { workspaceId, startDate, memberId });

      if (!workspaceId) {
        return res.status(400).json({ error: "workspace_id is required" });
      }

      let query = supabase
        .from("biometric_logs")
        .select("*")
        .eq("workspace_id", workspaceId);

      if (startDate) {
        query = query.gte("timestamp", startDate);
      }

      if (memberId) {
        query = query.eq("member_id", memberId);
      }

      const { data, error } = await query.order("timestamp", { ascending: false });

      if (error) {
        console.error('❌ Error fetching biometric logs:', error);
        throw error;
      }

      console.log(`✅ Found ${data?.length || 0} biometric logs`);
      return res.json(data || []);
    } catch (error: any) {
      console.error("Error fetching biometric logs:", error);
      return res.status(500).json({ error: "Failed to fetch biometric logs" });
    }
  });

  // POST /api/biometric-logs - Create biometric log
  app.post("/api/biometric-logs", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      console.log('➕ POST /api/biometric-logs - Creating biometric log');

      const { workspace_id, member_id, member_name, action, device_id, device_name, verified } = req.body;

      if (!workspace_id || !member_id || !action || !device_id) {
        return res.status(400).json({ error: "Required fields missing" });
      }

      const logData = {
        workspace_id,
        member_id,
        member_name,
        timestamp: new Date().toISOString(),
        action,
        device_id,
        device_name,
        verified: verified !== false
      };

      const { data, error } = await supabase
        .from("biometric_logs")
        .insert([logData])
        .select()
        .single();

      if (error) {
        console.error('❌ Error creating biometric log:', error);
        throw error;
      }

      console.log('✅ Biometric log created:', data);
      return res.status(201).json(data);
    } catch (error: any) {
      console.error("Error creating biometric log:", error);
      return res.status(500).json({ error: "Failed to create biometric log" });
    }
  });

  // GET /api/attendance-settings - Get attendance settings
  app.get("/api/attendance-settings", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const workspaceId = req.query.workspace_id as string;

      console.log('⚙️ GET /api/attendance-settings', { workspaceId });

      if (!workspaceId) {
        return res.status(400).json({ error: "workspace_id is required" });
      }

      const { data, error } = await supabase
        .from("attendance_settings")
        .select("*")
        .eq("workspace_id", workspaceId)
        .single();

      if (error && error.code === 'PGRST116') {
        // No settings found, return defaults
        return res.json({
          check_in_time: '09:00',
          check_out_time: '18:00',
          late_threshold_minutes: 15,
          half_day_hours: 4
        });
      }

      if (error) {
        console.error('❌ Error fetching settings:', error);
        throw error;
      }

      console.log('✅ Attendance settings found');
      return res.json(data);
    } catch (error: any) {
      console.error("Error fetching attendance settings:", error);
      return res.status(500).json({ error: "Failed to fetch attendance settings" });
    }
  });

  // POST /api/attendance-settings - Create or update attendance settings
  app.post("/api/attendance-settings", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const { workspace_id, check_in_time, check_out_time, late_threshold_minutes, half_day_hours } = req.body;

      console.log('➕ POST /api/attendance-settings - Creating/updating settings');

      if (!workspace_id) {
        return res.status(400).json({ error: "workspace_id is required" });
      }

      // Check if settings exist
      const { data: existing } = await supabase
        .from("attendance_settings")
        .select("id")
        .eq("workspace_id", workspace_id)
        .single();

      const settingsData = {
        workspace_id,
        check_in_time: check_in_time || '09:00:00',
        check_out_time: check_out_time || '18:00:00',
        late_threshold_minutes: late_threshold_minutes || 15,
        half_day_hours: half_day_hours || 4,
        updated_at: new Date().toISOString()
      };

      let result;

      if (existing?.id) {
        const { data, error } = await supabase
          .from("attendance_settings")
          .update(settingsData)
          .eq("id", existing.id)
          .select()
          .single();

        if (error) throw error;
        result = data;
        console.log('✅ Settings updated');
      } else {
        const { data, error } = await supabase
          .from("attendance_settings")
          .insert([settingsData])
          .select()
          .single();

        if (error) throw error;
        result = data;
        console.log('✅ Settings created');
      }

      return res.status(201).json(result);
    } catch (error: any) {
      console.error("Error managing attendance settings:", error);
      return res.status(500).json({ error: "Failed to manage attendance settings" });
    }
  });
}
