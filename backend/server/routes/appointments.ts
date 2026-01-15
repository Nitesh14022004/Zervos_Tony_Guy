import type { Express } from "express";
import { supabaseAuthMiddleware } from "../auth";
import { supabaseAdmin } from "../supabase-service";

export function registerAppointmentRoutes(app: Express) {
  // GET /api/appointments
  app.get("/api/appointments", supabaseAuthMiddleware, async (req: any, res) => {
    try {
      const workspaceId = req.query.workspace_id as string;
      console.log('📅 GET /api/appointments - workspace_id:', workspaceId);
      
      if (!workspaceId) {
        console.log('❌ No workspace_id provided');
        return res.status(400).json({ error: "workspace_id is required" });
      }

      if (!supabaseAdmin) {
        console.error('❌ Supabase admin client not initialized');
        return res.status(500).json({ error: "Database client not configured" });
      }

      const { data, error } = await supabaseAdmin
        .from("appointments")
        .select("*")
        .eq("workspace_id", workspaceId)
        .order("created_at", { ascending: false });

      if (error) {
        console.error("❌ Error fetching appointments:", error);
        return res.status(500).json({ error: "Failed to fetch appointments" });
      }

      console.log(`✅ Found ${data?.length || 0} appointments for workspace ${workspaceId}`);

      // Transform snake_case to camelCase for frontend
      const transformedData = (data || []).map((apt: any) => ({
        id: apt.id,
        workspaceId: apt.workspace_id,
        customerName: apt.customer_name,
        email: apt.email,
        phone: apt.phone,
        serviceName: apt.service_name,
        customService: apt.custom_service,
        assignedStaff: apt.assigned_staff,
        date: apt.date,
        time: apt.time,
        status: apt.status || 'scheduled',
        appointmentStatus: apt.appointment_status || 'pending',
        amount: apt.amount,
        currency: apt.currency || 'INR',
        paymentMethod: apt.payment_method || 'cash',
        paymentStatus: apt.payment_status || 'unpaid',
        notes: apt.notes,
        appointmentMode: apt.appointment_mode || 'offline',
        meetingPlatform: apt.meeting_platform,
        meetingLink: apt.meeting_link,
        callNumber: apt.call_number,
        location: apt.location,
        address: apt.address,
      }));

      console.log('📤 Returning transformed data:', transformedData.length, 'appointments');
      return res.json(transformedData);
    } catch (error) {
      console.error("Error fetching appointments:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  // POST /api/appointments
  app.post("/api/appointments", supabaseAuthMiddleware, async (req: any, res) => {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const body = req.body as any;
      if (!body || !body.customerName || !body.phone || !body.date || !body.time) {
        return res.status(400).json({ error: "Missing required fields: customerName, phone, date, time" });
      }

      // Fetch user's workspace from the workspaces table (get first active workspace)
      if (!supabaseAdmin) {
        return res.status(500).json({ error: "Database client not configured" });
      }

      const { data: workspaceData, error: workspaceError } = await supabaseAdmin
        .from("workspaces")
        .select("id")
        .eq("user_id", userId)
        .eq("is_active", true)
        .order("created_at", { ascending: true })
        .limit(1)
        .maybeSingle();

      if (workspaceError) {
        console.error("❌ Error fetching workspace:", workspaceError);
        return res.status(500).json({ error: "Failed to fetch workspace" });
      }

      if (!workspaceData) {
        console.error("❌ No workspace found for user:", userId);
        return res.status(400).json({ error: "No workspace found. Please complete onboarding first." });
      }

      console.log("✅ Found workspace:", workspaceData.id, "for user:", userId);

      // Convert date and time to timestamp
      const dateStr = body.date; // "2025-12-18"
      const timeStr = body.time; // "06:00 am"
      
      // Parse time (e.g., "06:00 am" -> Date object)
      const timeParts = timeStr.match(/(\d+):(\d+)\s*(am|pm)/i);
      if (!timeParts) {
        return res.status(400).json({ error: "Invalid time format" });
      }
      
      let hours = parseInt(timeParts[1]);
      const minutes = parseInt(timeParts[2]);
      const isPM = timeParts[3].toLowerCase() === 'pm';
      
      // Convert to 24-hour format
      if (isPM && hours !== 12) hours += 12;
      if (!isPM && hours === 12) hours = 0;
      
      // Create start_time timestamp
      const startTime = new Date(`${dateStr}T${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:00`);
      
      // Create end_time (1 hour after start by default)
      const endTime = new Date(startTime.getTime() + 60 * 60 * 1000);

      // Transform frontend data to database schema (camelCase -> snake_case)
      const appointmentData = {
        user_id: userId,
        workspace_id: workspaceData.id,
        title: body.serviceName || body.customService || "Appointment",
        customer_name: body.customerName,
        email: body.email || null,
        phone: body.phone,
        service_name: body.serviceName || body.customService || "General",
        custom_service: body.customService || null,
        assigned_staff: body.assignedStaff || null,
        date: body.date,
        time: body.time,
        start_time: startTime.toISOString(),
        end_time: endTime.toISOString(),
        status: body.status || "upcoming",
        appointment_status: body.appointmentStatus || "confirmed",
        amount: body.amount || null,
        currency: body.currency || "INR",
        payment_method: body.paymentMethod || "none",
        payment_status: body.paymentStatus || "unpaid",
        notes: body.notes || null,
        appointment_mode: body.appointmentMode || "offline",
        meeting_platform: body.meetingPlatform || null,
        meeting_link: body.meetingLink || null,
        call_number: body.callNumber || null,
        location: body.location || null,
        address: body.address || null,
      };

      const { data, error } = await supabaseAdmin
        .from("appointments")
        .insert([appointmentData])
        .select()
        .single();

      if (error) {
        console.error("Error creating appointment:", error);
        return res.status(500).json({ error: "Failed to create appointment", details: error.message });
      }

      return res.status(201).json(data);
    } catch (error) {
      console.error("Error creating appointment:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });
}
