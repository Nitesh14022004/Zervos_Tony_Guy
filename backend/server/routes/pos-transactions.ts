import type { Express, Request } from "express";
import { supabaseAuthMiddleware } from "../auth";
import { supabaseClient as supabase } from "../supabase-service";

export function registerPOSTransactionsRoutes(app: Express) {
  // GET /api/pos-transactions - Get all POS transactions for workspace
  app.get("/api/pos-transactions", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const workspaceId = req.query.workspace_id as string;
      
      console.log('🧾 GET /api/pos-transactions - workspace_id:', workspaceId);
      
      if (!workspaceId) {
        console.log('❌ No workspace_id provided');
        return res.status(400).json({ error: "workspace_id is required" });
      }

      const { data, error } = await supabase
        .from("pos_transactions")
        .select("*")
        .eq("workspace_id", workspaceId)
        .order("created_at", { ascending: false });

      if (error) {
        console.error('❌ Error fetching POS transactions:', error);
        throw error;
      }

      console.log(`✅ Found ${data?.length || 0} POS transactions for workspace ${workspaceId}`);
      return res.json(data || []);
    } catch (error: any) {
      console.error("Error fetching POS transactions:", error);
      return res.status(500).json({ error: "Failed to fetch POS transactions" });
    }
  });

  // POST /api/pos-transactions - Create new POS transaction
  app.post("/api/pos-transactions", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      console.log('➕ POST /api/pos-transactions - Creating POS transaction');
      console.log('📝 Request body:', JSON.stringify(req.body, null, 2));
      
      const workspaceId = req.body.workspace_id;
      
      if (!workspaceId) {
        console.log('❌ No workspace_id provided');
        return res.status(400).json({ error: "workspace_id is required" });
      }

      console.log('🏢 Workspace ID:', workspaceId);

      // Transform data to match database schema (snake_case)
      const transactionData = {
        workspace_id: workspaceId,
        customer_id: req.body.customer_id || null,
        customer_name: req.body.customer_name || null,
        staff: req.body.staff || null,
        date: req.body.date || new Date().toISOString().split('T')[0],
        amount: req.body.amount, // Amount in cents/paise
        status: req.body.status || 'completed',
        staff_id: req.body.staff_id || null,
        items: req.body.items || [],
        payment_method: req.body.payment_method || null,
      };

      console.log('💾 POS transaction data to insert:', JSON.stringify(transactionData, null, 2));

      const { data, error } = await supabase
        .from("pos_transactions")
        .insert([transactionData])
        .select()
        .single();

      if (error) {
        console.error('❌ Supabase error:', error);
        throw error;
      }

      console.log('✅ POS transaction created:', data);
      return res.status(201).json(data);
    } catch (error: any) {
      console.error("❌ Error creating POS transaction:", error);
      console.error("Error details:", {
        message: error.message,
        code: error.code,
        details: error.details,
        hint: error.hint,
      });
      return res.status(500).json({ 
        error: "Failed to create POS transaction",
        details: error.message,
        code: error.code,
        hint: error.hint,
      });
    }
  });

  // GET /api/pos-transactions/:id - Get single POS transaction
  app.get("/api/pos-transactions/:id", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const { id } = req.params;
      
      console.log('🧾 GET /api/pos-transactions/:id - id:', id);

      const { data, error } = await supabase
        .from("pos_transactions")
        .select("*")
        .eq("id", id)
        .single();

      if (error) {
        console.error('❌ Error fetching POS transaction:', error);
        throw error;
      }

      console.log('✅ Found POS transaction:', data);
      return res.json(data);
    } catch (error: any) {
      console.error("Error fetching POS transaction:", error);
      return res.status(500).json({ error: "Failed to fetch POS transaction" });
    }
  });
}
