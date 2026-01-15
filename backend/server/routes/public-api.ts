import type { Express, Request } from "express";
import { supabaseClient as supabase } from "../supabase-service";

export function registerPublicApiRoutes(app: Express) {
  // GET /api/public/team-members/:workspaceId - Get all active team members for a workspace (no auth required)
  app.get("/api/public/team-members/:workspaceId", async (req: Request, res) => {
    try {
      const { workspaceId } = req.params;
      
      console.log('👥 GET /api/public/team-members/:workspaceId - workspace_id:', workspaceId);
      
      if (!workspaceId) {
        return res.status(400).json({ error: "workspaceId is required" });
      }

      const { data, error } = await supabase
        .from("team_members")
        .select("*")
        .eq("workspace_id", workspaceId)
        .eq("status", "active")
        .order("name", { ascending: true });

      if (error) {
        console.error('❌ Error fetching team members:', error);
        throw error;
      }

      console.log(`✅ Found ${data?.length || 0} active team members for workspace ${workspaceId}`);
      return res.json(data || []);
    } catch (error: any) {
      console.error("Error fetching team members:", error);
      return res.status(500).json({ error: "Failed to fetch team members" });
    }
  });

  // GET /api/public/booking-sessions/:workspaceId - Get all active booking sessions for a workspace (no auth required)
  app.get("/api/public/booking-sessions/:workspaceId", async (req: Request, res) => {
    try {
      const { workspaceId } = req.params;
      
      console.log('📅 GET /api/public/booking-sessions/:workspaceId - workspace_id:', workspaceId);
      
      if (!workspaceId) {
        return res.status(400).json({ error: "workspaceId is required" });
      }

      const { data, error } = await supabase
        .from("booking_sessions")
        .select("*")
        .eq("workspace_id", workspaceId)
        .eq("is_active", true)
        .order("created_at", { ascending: false });

      if (error) {
        console.error('❌ Error fetching booking sessions:', error);
        throw error;
      }

      console.log(`✅ Found ${data?.length || 0} active booking sessions for workspace ${workspaceId}`);
      return res.json(data || []);
    } catch (error: any) {
      console.error("Error fetching booking sessions:", error);
      return res.status(500).json({ error: "Failed to fetch booking sessions" });
    }
  });

  // GET /api/public/services/:workspaceId - Get all active services for a workspace (no auth required)
  app.get("/api/public/services/:workspaceId", async (req: Request, res) => {
    try {
      const { workspaceId } = req.params;
      
      console.log('🛎️ GET /api/public/services/:workspaceId - workspace_id:', workspaceId);
      
      if (!workspaceId) {
        return res.status(400).json({ error: "workspaceId is required" });
      }

      const { data, error } = await supabase
        .from("services")
        .select("*")
        .eq("workspace_id", workspaceId)
        .eq("status", "active")
        .order("name", { ascending: true });

      if (error) {
        console.error('❌ Error fetching services:', error);
        throw error;
      }

      console.log(`✅ Found ${data?.length || 0} active services for workspace ${workspaceId}`);
      return res.json(data || []);
    } catch (error: any) {
      console.error("Error fetching services:", error);
      return res.status(500).json({ error: "Failed to fetch services" });
    }
  });

  // GET /api/public/products/:workspaceId - Get all active products for a workspace (no auth required)
  app.get("/api/public/products/:workspaceId", async (req: Request, res) => {
    try {
      const { workspaceId } = req.params;
      
      console.log('🛍️ GET /api/public/products/:workspaceId - workspace_id:', workspaceId);
      
      if (!workspaceId) {
        return res.status(400).json({ error: "workspaceId is required" });
      }

      const { data, error } = await supabase
        .from("products")
        .select("*")
        .eq("workspace_id", workspaceId)
        .eq("status", "active")
        .order("name", { ascending: true });

      if (error) {
        console.error('❌ Error fetching products:', error);
        throw error;
      }

      console.log(`✅ Found ${data?.length || 0} active products for workspace ${workspaceId}`);
      return res.json(data || []);
    } catch (error: any) {
      console.error("Error fetching products:", error);
      return res.status(500).json({ error: "Failed to fetch products" });
    }
  });

  // POST /api/public/bookings - Create a new booking (no auth required)
  app.post("/api/public/bookings", async (req: Request, res) => {
    try {
      console.log('➕ POST /api/public/bookings - Creating public booking');
      console.log('📝 Request body:', JSON.stringify(req.body, null, 2));

      const {
        workspace_id,
        customer_name,
        customer_email,
        customer_phone,
        booking_date,
        booking_time,
        session_id,
        status,
        payment_status,
        payment_method,
        notes,
        amount,
        selected_services,
        selected_products,
        member_id,
      } = req.body;

      if (!workspace_id || !customer_name || !booking_date || !booking_time) {
        return res.status(400).json({ 
          error: "workspace_id, customer_name, booking_date, and booking_time are required" 
        });
      }

      // Validate that at least phone or email is provided
      if (!customer_email && !customer_phone) {
        return res.status(400).json({ 
          error: "Either customer_email or customer_phone must be provided" 
        });
      }

      // Parse time (e.g., "06:00 am" -> Date object)
      const timeParts = booking_time.match(/(\d+):(\d+)\s*(am|pm)/i);
      if (!timeParts) {
        return res.status(400).json({ error: "Invalid time format. Expected format: HH:MM am/pm" });
      }
      
      let hours = parseInt(timeParts[1]);
      const minutes = parseInt(timeParts[2]);
      const isPM = timeParts[3].toLowerCase() === 'pm';
      
      // Convert to 24-hour format
      if (isPM && hours !== 12) hours += 12;
      if (!isPM && hours === 12) hours = 0;
      
      // Create start_time timestamp
      const startTime = new Date(`${booking_date}T${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:00`);
      
      // Create end_time (1 hour after start by default)
      const endTime = new Date(startTime.getTime() + 60 * 60 * 1000);

      // Get service names for the title
      let serviceNames = 'Online Booking';
      if (selected_services && selected_services.length > 0) {
        try {
          const { data: servicesData } = await supabase
            .from("services")
            .select("name")
            .in("id", selected_services);
          if (servicesData && servicesData.length > 0) {
            serviceNames = servicesData.map((s: any) => s.name).join(', ');
          }
        } catch (err) {
          console.error('Error fetching service names:', err);
        }
      }

      // Store selected services and products in notes as JSON
      const bookingDetails = {
        customer_notes: notes || '',
        selected_services: selected_services || [],
        selected_products: selected_products || [],
      };

      const appointmentData = {
        workspace_id,
        title: serviceNames,
        customer_name,
        email: customer_email || null,
        phone: customer_phone || 'N/A',  // phone is NOT NULL in database
        service_name: serviceNames,
        assigned_staff: member_id || null,
        date: booking_date,
        time: booking_time,
        start_time: startTime.toISOString(),
        end_time: endTime.toISOString(),
        status: 'upcoming',  // Set to 'upcoming' so it shows in the dashboard
        appointment_status: 'confirmed',
        appointment_mode: 'online',
        amount: amount || 0,
        currency: 'INR',
        payment_method: payment_method || 'none',
        payment_status: payment_status || 'pending',
        notes: JSON.stringify(bookingDetails),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      const { data, error } = await supabase
        .from("appointments")
        .insert([appointmentData])
        .select()
        .single();

      if (error) {
        console.error('❌ Error creating appointment:', error);
        throw error;
      }

      console.log('✅ Online booking created as appointment:', data);
      return res.status(201).json(data);
    } catch (error: any) {
      console.error("Error creating booking:", error);
      return res.status(500).json({ error: "Failed to create booking" });
    }
  });
}
