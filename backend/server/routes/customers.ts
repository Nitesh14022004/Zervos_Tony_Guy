import type { Express, Request } from "express";
import { supabaseAuthMiddleware } from "../auth";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

function getAuthenticatedSupabaseClient(token: string, userId?: string) {
  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error("Supabase credentials not configured");
  }
  const client = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    }
  });
  
  // For RLS policies to work, we need to set auth.uid() via the user object
  const user = userId ? {
    id: userId,
    email: `user_${userId}@internal`,
    user_metadata: {},
    app_metadata: {},
    aud: 'authenticated',
    created_at: new Date().toISOString(),
  } : {} as any;
  
  client.auth.setSession({
    access_token: token,
    refresh_token: token,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    token_type: 'bearer',
    user: user as any,
  } as any);
  return client;
}

function getServiceSupabaseClient() {
  if (!supabaseUrl || !supabaseServiceKey) {
    throw new Error("Supabase service credentials not configured");
  }
  return createClient(supabaseUrl, supabaseServiceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    }
  });
}

export function registerCustomersRoutes(app: Express) {
  // GET /api/customers - Get all customers for workspace
  app.get("/api/customers", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const workspaceId = req.query.workspace_id as string;
      const phone = req.query.phone as string;
      const email = req.query.email as string;
      const token = (req as any).token;
      const userId = (req as any).user?.userId;
      
      console.log('👥 GET /api/customers - workspace_id:', workspaceId, 'phone:', phone, 'email:', email);
      
      if (!workspaceId) {
        console.log('❌ No workspace_id provided');
        return res.status(400).json({ error: "workspace_id is required" });
      }

      if (!token) {
        console.log('❌ No token available');
        return res.status(401).json({ error: "Not authenticated" });
      }

      const supabase = getAuthenticatedSupabaseClient(token, userId);
      
      // Get customers with the workspace_id
      let { data, error } = await supabase
        .from("customers")
        .select("*")
        .eq("workspace_id", workspaceId)
        .order("created_at", { ascending: false });
      
      // If no customers found, try getting customers with null workspace_id
      if (!data || data.length === 0) {
        console.log('📝 No customers found with workspace_id, checking for null workspace_id...');
        const nullResult = await supabase
          .from("customers")
          .select("*")
          .is("workspace_id", null)
          .order("created_at", { ascending: false });
        
        if (nullResult.data && nullResult.data.length > 0) {
          console.log(`📝 Found ${nullResult.data.length} customers with null workspace_id, updating...`);
          // Update them with the current workspace_id
          for (const customer of nullResult.data) {
            await supabase
              .from("customers")
              .update({ workspace_id: workspaceId })
              .eq("id", customer.id);
          }
          data = nullResult.data;
        }
      }
      
      // Apply phone filter if provided
      if (phone && data) {
        data = data.filter(c => c.phone === phone);
      }
      
      // Apply email filter if provided
      if (email && data) {
        data = data.filter(c => c.email === email);
      }

      if (error) {
        console.error('❌ Error fetching customers:', error);
        throw error;
      }

      console.log(`✅ Found ${data?.length || 0} customers for workspace ${workspaceId}`);
      return res.json(data || []);
    } catch (error: any) {
      console.error("Error fetching customers:", error);
      return res.status(500).json({ error: "Failed to fetch customers" });
    }
  });

  // GET /api/customers/:id - Get single customer
  app.get("/api/customers/:id", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const { id } = req.params;
      const workspaceId = req.query.workspace_id as string;
      const token = (req as any).token;
      const userId = (req as any).user?.userId;

      console.log('🔍 GET /api/customers/:id - id:', id, 'workspace_id:', workspaceId);

      if (!id || !workspaceId) {
        return res.status(400).json({ error: "id and workspace_id are required" });
      }

      if (!token) {
        console.log('❌ No token available');
        return res.status(401).json({ error: "Not authenticated" });
      }

      const supabase = getAuthenticatedSupabaseClient(token, userId);
      const { data, error } = await supabase
        .from("customers")
        .select("*")
        .eq("id", id)
        .eq("workspace_id", workspaceId)
        .single();

      if (error) {
        console.error('❌ Error fetching customer:', error);
        throw error;
      }

      console.log('✅ Customer found:', data?.id);
      return res.json(data);
    } catch (error: any) {
      console.error("Error fetching customer:", error);
      return res.status(500).json({ error: "Failed to fetch customer" });
    }
  });

  // POST /api/customers - Create new customer
  app.post("/api/customers", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      console.log('➕ POST /api/customers - Creating customer');
      console.log('📝 Request body:', JSON.stringify(req.body, null, 2));
      console.log('💰 customer_value received:', req.body.customer_value, typeof req.body.customer_value);
      
      const { 
        workspace_id, 
        name, 
        email, 
        phone, 
        city, 
        address, 
        company, 
        source, 
        notes, 
        status,
        loyalty_points,
        membership_tier,
        referral_code,
        referred_by,
        date_of_birth,
        customer_value
      } = req.body;
      const userId = (req as any).user?.userId;
      const token = (req as any).token;

      if (!workspace_id || !name) {
        console.log('❌ Missing required fields');
        return res.status(400).json({ error: "Missing required fields: workspace_id, name" });
      }

      if (!userId) {
        console.log('❌ User not authenticated');
        return res.status(401).json({ error: "User not authenticated" });
      }

      if (!token) {
        console.log('❌ No token available');
        return res.status(401).json({ error: "Not authenticated" });
      }

      const supabase = getAuthenticatedSupabaseClient(token, userId);

      // Check if email already exists in this workspace (if provided)
      if (email) {
        const { data: existingCustomer } = await supabase
          .from("customers")
          .select("id")
          .eq("workspace_id", workspace_id)
          .eq("email", email)
          .single();

        if (existingCustomer) {
          console.log('⚠️ Customer with this email already exists');
          return res.status(409).json({ error: "Customer with this email already exists" });
        }
      }

      // Check if referral code already exists (must be unique)
      if (referral_code) {
        const { data: existingCode } = await supabase
          .from("customers")
          .select("id")
          .eq("workspace_id", workspace_id)
          .eq("referral_code", referral_code)
          .single();

        if (existingCode) {
          console.log('⚠️ Referral code already exists');
          return res.status(409).json({ error: "Referral code already exists" });
        }
      }

      const { data, error } = await supabase
        .from("customers")
        .insert([
          {
            workspace_id,
            name,
            email: email || null,
            phone: phone || null,
            city: city || null,
            address: address || null,
            company: company || null,
            source: source || "manual",
            notes: notes || null,
            status: status || "active",
            customer_value: customer_value !== undefined ? customer_value : 0,
            loyalty_points: loyalty_points !== undefined ? loyalty_points : 0,
            membership_tier: membership_tier || "bronze",
            referral_code: referral_code || null,
            referred_by: referred_by || null,
            date_of_birth: date_of_birth || null,
            birthday_reward_claimed: false,
            visit_streak: 0,
            referral_count: 0,
          }
        ])
        .select()
        .single();

      if (error) {
        console.error('❌ Supabase INSERT Error:', {
          code: error.code,
          message: error.message,
          details: error.details,
          hint: error.hint,
        });
        throw error;
      }

      console.log('✅ Customer created:', {
        id: data?.id,
        name: data?.name,
        customer_value: data?.customer_value ? `${data.customer_value} paise (₹${(data.customer_value/100).toFixed(2)})` : '0',
        loyalty_points: data?.loyalty_points,
      });
      return res.json(data);
    } catch (error: any) {
      console.error("Error creating customer:", error);
      return res.status(500).json({ error: "Failed to create customer", details: error.message });
    }
  });

  // PUT /api/customers/:id - Update customer
  app.put("/api/customers/:id", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const { id } = req.params;
      const workspaceId = req.query.workspace_id as string || req.body.workspace_id;
      const { 
        name, 
        email, 
        phone, 
        city, 
        address, 
        company, 
        source, 
        notes, 
        status, 
        customer_value,
        loyalty_points,
        membership_tier,
        referral_count,
        visit_streak,
        last_visit_date,
        date_of_birth,
        birthday_reward_claimed,
      } = req.body;
      const token = (req as any).token;
      const userId = (req as any).user?.userId;

      console.log('✏️ PUT /api/customers/:id - Updating customer:', id);

      if (!id || !workspaceId) {
        return res.status(400).json({ error: "id and workspace_id are required" });
      }

      if (!token) {
        console.log('❌ No token available');
        return res.status(401).json({ error: "Not authenticated" });
      }

      const supabase = getAuthenticatedSupabaseClient(token, userId);

      // Check if email is being changed and if new email already exists
      if (email) {
        const { data: existingCustomer } = await supabase
          .from("customers")
          .select("id, email")
          .eq("workspace_id", workspaceId)
          .eq("email", email)
          .single();

        if (existingCustomer && existingCustomer.id !== id) {
          console.log('⚠️ Another customer with this email already exists');
          return res.status(409).json({ error: "Another customer with this email already exists" });
        }
      }

      const updateData: any = {};
      
      // Add provided fields
      if (name !== undefined) updateData.name = name;
      if (email !== undefined) updateData.email = email || null;
      if (phone !== undefined) updateData.phone = phone || null;
      if (city !== undefined) updateData.city = city || null;
      if (address !== undefined) updateData.address = address || null;
      if (company !== undefined) updateData.company = company || null;
      if (source !== undefined) updateData.source = source || "manual";
      if (notes !== undefined) updateData.notes = notes || null;
      if (status !== undefined) updateData.status = status || "active";
      if (customer_value !== undefined) updateData.customer_value = customer_value;
      if (loyalty_points !== undefined) updateData.loyalty_points = loyalty_points;
      if (membership_tier !== undefined) updateData.membership_tier = membership_tier;
      if (referral_count !== undefined) updateData.referral_count = referral_count;
      if (visit_streak !== undefined) updateData.visit_streak = visit_streak;
      if (last_visit_date !== undefined) updateData.last_visit_date = last_visit_date;
      if (date_of_birth !== undefined) updateData.date_of_birth = date_of_birth;
      if (birthday_reward_claimed !== undefined) updateData.birthday_reward_claimed = birthday_reward_claimed;

      console.log('📝 Update data being sent to Supabase:', {
        customerId: id,
        workspaceId,
        updateData: {
          ...updateData,
          customer_value: customer_value !== undefined ? `${customer_value} paise (₹${(customer_value/100).toFixed(2)})` : 'not updated',
          loyalty_points: loyalty_points !== undefined ? loyalty_points : 'not updated',
        }
      });

      const { data, error } = await supabase
        .from("customers")
        .update(updateData)
        .eq("id", id)
        .eq("workspace_id", workspaceId)
        .select()
        .single();

      if (error) {
        console.error('❌ Supabase UPDATE Error:', {
          code: error.code,
          message: error.message,
          details: error.details,
          hint: error.hint,
          updateData: updateData,
          customerId: id,
          workspaceId: workspaceId,
        });
        throw error;
      }

      console.log('✅ Customer updated:', {
        id: data?.id,
        name: data?.name,
        customer_value: data?.customer_value ? `${data.customer_value} paise (₹${(data.customer_value/100).toFixed(2)})` : 'null',
        loyalty_points: data?.loyalty_points,
        membership_tier: data?.membership_tier,
      });
      return res.json(data);
    } catch (error: any) {
      console.error("❌ Error updating customer:", {
        message: error.message,
        code: error.code,
        details: error.details,
      });
      return res.status(500).json({ 
        error: "Failed to update customer", 
        details: error.message 
      });
    }
  });

  // DELETE /api/customers/:id - Delete customer
  app.delete("/api/customers/:id", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const { id } = req.params;
      const workspaceId = req.query.workspace_id as string;
      const token = (req as any).token;
      const userId = (req as any).user?.userId;

      console.log('🗑️ DELETE /api/customers/:id - Deleting customer:', id);

      if (!id || !workspaceId) {
        return res.status(400).json({ error: "id and workspace_id are required" });
      }

      if (!token) {
        console.log('❌ No token available');
        return res.status(401).json({ error: "Not authenticated" });
      }

      const supabase = getAuthenticatedSupabaseClient(token, userId);
      const { error } = await supabase
        .from("customers")
        .delete()
        .eq("id", id)
        .eq("workspace_id", workspaceId);

      if (error) {
        console.error('❌ Error deleting customer:', error);
        throw error;
      }

      console.log('✅ Customer deleted:', id);
      return res.json({ success: true, message: "Customer deleted successfully" });
    } catch (error: any) {
      console.error("Error deleting customer:", error);
      return res.status(500).json({ error: "Failed to delete customer" });
    }
  });

  // POST /api/customers/bulk - Bulk import customers
  app.post("/api/customers/bulk", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      console.log('📦 POST /api/customers/bulk - Bulk importing customers');
      const { workspace_id, customers: customerList } = req.body;
      const token = (req as any).token;
      const userId = (req as any).user?.userId;

      if (!workspace_id || !Array.isArray(customerList) || customerList.length === 0) {
        return res.status(400).json({ error: "workspace_id and customers array are required" });
      }

      if (!token) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const supabase = getAuthenticatedSupabaseClient(token, userId);

      const customersToInsert = customerList.map((customer: any) => ({
        workspace_id,
        name: customer.name,
        email: customer.email || null,
        phone: customer.phone || null,
        city: customer.city || null,
        address: customer.address || null,
        company: customer.company || null,
        source: customer.source || "bulk_import",
        notes: customer.notes || null,
        status: customer.status || "active",
        customer_value: customer.customer_value || 0,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }));

      const { data, error } = await supabase
        .from("customers")
        .insert(customersToInsert)
        .select();

      if (error) {
        console.error('❌ Error bulk importing customers:', error);
        throw error;
      }

      console.log(`✅ Bulk imported ${data?.length || 0} customers`);
      return res.json({ success: true, imported: data?.length || 0, customers: data });
    } catch (error: any) {
      console.error("Error bulk importing customers:", error);
      return res.status(500).json({ error: "Failed to bulk import customers" });
    }
  });

  // GET /api/customers/search - Search customers
  app.get("/api/customers/search", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const workspaceId = req.query.workspace_id as string;
      const query = req.query.q as string;
      const token = (req as any).token;
      const userId = (req as any).user?.userId;

      console.log('🔎 GET /api/customers/search - query:', query, 'workspace_id:', workspaceId);

      if (!workspaceId || !query) {
        return res.status(400).json({ error: "workspace_id and q are required" });
      }

      if (!token) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const supabase = getAuthenticatedSupabaseClient(token, userId);

      const { data, error } = await supabase
        .from("customers")
        .select("*")
        .eq("workspace_id", workspaceId)
        .or(`name.ilike.%${query}%,email.ilike.%${query}%,phone.ilike.%${query}%`)
        .limit(10);

      if (error) {
        console.error('❌ Error searching customers:', error);
        throw error;
      }

      console.log(`✅ Found ${data?.length || 0} matching customers`);
      return res.json(data || []);
    } catch (error: any) {
      console.error("Error searching customers:", error);
      return res.status(500).json({ error: "Failed to search customers" });
    }
  });
}
