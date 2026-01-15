import type { Express, Request } from "express";
import { supabaseAuthMiddleware } from "../auth";
import { supabaseClient as supabase } from "../supabase-service";

export function registerExpensesRoutes(app: Express) {
  // GET /api/expenses - Get all expenses for workspace
  app.get("/api/expenses", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const workspaceId = req.query.workspace_id as string;
      
      console.log('💸 GET /api/expenses - workspace_id:', workspaceId);
      
      if (!workspaceId) {
        console.log('❌ No workspace_id provided');
        return res.status(400).json({ error: "workspace_id is required" });
      }

      if (!supabase) {
        console.error('❌ Supabase client not initialized');
        return res.status(500).json({ error: 'Database connection error' });
      }

      const { data, error } = await supabase
        .from("expenses")
        .select("*")
        .eq("workspace_id", workspaceId)
        .order("expense_date", { ascending: false });

      if (error) {
        console.error('❌ Error fetching expenses:', error);
        throw error;
      }

      console.log(`✅ Found ${data?.length || 0} expenses for workspace ${workspaceId}`);
      return res.json(data || []);
    } catch (error: any) {
      console.error("Error fetching expenses:", error);
      return res.status(500).json({ error: "Failed to fetch expenses" });
    }
  });

  // POST /api/expenses - Create new expense
  app.post("/api/expenses", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      console.log('➕ POST /api/expenses - Creating expense');
      
      if (!supabase) {
        console.error('❌ Supabase client not initialized');
        return res.status(500).json({ error: 'Database connection error' });
      }

      const {
        workspace_id,
        description,
        category,
        amount,
        expense_date,
        vendor,
        payment_method,
        status,
        notes,
      } = req.body;

      if (!workspace_id || !description || !category || !amount || !expense_date) {
        return res.status(400).json({ error: "Missing required fields" });
      }

      const expenseData = {
        workspace_id,
        description,
        category,
        amount: parseInt(amount),
        expense_date,
        vendor,
        payment_method: payment_method || 'Cash',
        status: status || 'paid',
        notes,
      };

      const { data, error } = await supabase
        .from("expenses")
        .insert([expenseData])
        .select()
        .single();

      if (error) {
        console.error('❌ Error creating expense:', error);
        throw error;
      }

      console.log('✅ Expense created:', data.id);
      return res.status(201).json(data);
    } catch (error: any) {
      console.error("Error creating expense:", error);
      return res.status(500).json({ error: "Failed to create expense" });
    }
  });

  // PUT /api/expenses/:id - Update expense
  app.put("/api/expenses/:id", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const expenseId = req.params.id;
      console.log('✏️ PUT /api/expenses/:id - Updating expense:', expenseId);

      if (!supabase) {
        console.error('❌ Supabase client not initialized');
        return res.status(500).json({ error: 'Database connection error' });
      }

      const {
        description,
        category,
        amount,
        expense_date,
        vendor,
        payment_method,
        status,
        notes,
      } = req.body;

      const updates: any = {
        updated_at: new Date().toISOString(),
      };

      if (description !== undefined) updates.description = description;
      if (category !== undefined) updates.category = category;
      if (amount !== undefined) updates.amount = parseInt(amount);
      if (expense_date !== undefined) updates.expense_date = expense_date;
      if (vendor !== undefined) updates.vendor = vendor;
      if (payment_method !== undefined) updates.payment_method = payment_method;
      if (status !== undefined) updates.status = status;
      if (notes !== undefined) updates.notes = notes;

      const { data, error } = await supabase
        .from("expenses")
        .update(updates)
        .eq("id", expenseId)
        .select()
        .single();

      if (error) {
        console.error('❌ Error updating expense:', error);
        throw error;
      }

      console.log('✅ Expense updated:', expenseId);
      return res.json(data);
    } catch (error: any) {
      console.error("Error updating expense:", error);
      return res.status(500).json({ error: "Failed to update expense" });
    }
  });

  // DELETE /api/expenses/:id - Delete expense
  app.delete("/api/expenses/:id", supabaseAuthMiddleware, async (req: Request, res) => {
    try {
      const expenseId = req.params.id;
      console.log('🗑️ DELETE /api/expenses/:id - Deleting expense:', expenseId);

      if (!supabase) {
        console.error('❌ Supabase client not initialized');
        return res.status(500).json({ error: 'Database connection error' });
      }

      const { error } = await supabase
        .from("expenses")
        .delete()
        .eq("id", expenseId);

      if (error) {
        console.error('❌ Error deleting expense:', error);
        throw error;
      }

      console.log('✅ Expense deleted:', expenseId);
      return res.status(204).send();
    } catch (error: any) {
      console.error("Error deleting expense:", error);
      return res.status(500).json({ error: "Failed to delete expense" });
    }
  });
}
