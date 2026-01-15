import { Router } from 'express';
import { supabaseAuthMiddleware } from '../auth';
import { createAuthenticatedClient } from '../supabase-service';

const router = Router();

// Apply Supabase auth middleware to all routes
router.use(supabaseAuthMiddleware);

// Get all invoices for a workspace
router.get('/api/invoices', async (req, res) => {
  try {
    const { workspace_id, transaction_id } = req.query;
    const token = (req as any).token;

    if (!workspace_id) {
      return res.status(400).json({ error: 'workspace_id is required' });
    }

    const supabase = createAuthenticatedClient(token);
    if (!supabase) {
      return res.status(500).json({ error: 'Database not configured' });
    }

    console.log(`📋 GET /api/invoices - workspace_id: ${workspace_id}, transaction_id: ${transaction_id}`);

    let query = supabase
      .from('invoices')
      .select('*')
      .eq('workspace_id', workspace_id as string)
      .order('created_at', { ascending: false });

    if (transaction_id) {
      query = query.eq('transaction_id', transaction_id as string);
    }

    const { data, error } = await query;

    if (error) {
      console.error('❌ Error fetching invoices:', error);
      throw error;
    }

    // Convert snake_case to camelCase for frontend
    const invoices = (data || []).map((invoice: any) => ({
      id: invoice.id,
      workspaceId: invoice.workspace_id,
      transactionId: invoice.transaction_id,
      invoiceNumber: invoice.invoice_number,
      customerName: invoice.customer_name,
      customerEmail: invoice.customer_email,
      customerPhone: invoice.customer_phone,
      items: invoice.items,
      amount: parseInt(invoice.amount, 10),
      subtotal: invoice.subtotal ? parseInt(invoice.subtotal, 10) : undefined,
      taxAmount: invoice.tax_amount ? parseInt(invoice.tax_amount, 10) : 0,
      paymentMethod: invoice.payment_method,
      currency: invoice.currency,
      status: invoice.status,
      showTax: invoice.show_tax === 'true',
      billDate: invoice.bill_date,
      notes: invoice.notes,
      createdAt: invoice.created_at,
      updatedAt: invoice.updated_at,
    }));

    console.log(`✅ Found ${invoices.length} invoices`);
    res.json(invoices);
  } catch (error) {
    console.error('❌ Error fetching invoices:', error);
    res.status(500).json({ error: 'Failed to fetch invoices' });
  }
});

// Get invoice by ID
router.get('/api/invoices/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const token = (req as any).token;
    
    const supabase = createAuthenticatedClient(token);
    if (!supabase) {
      return res.status(500).json({ error: 'Database not configured' });
    }
    
    console.log(`📋 GET /api/invoices/${id}`);

    const { data, error } = await supabase
      .from('invoices')
      .select('*')
      .eq('id', id)
      .single();

    if (error) {
      console.error('❌ Error fetching invoice:', error);
      if (error.code === 'PGRST116') {
        return res.status(404).json({ error: 'Invoice not found' });
      }
      throw error;
    }

    // Convert snake_case to camelCase for frontend
    const invoice = {
      id: data.id,
      workspaceId: data.workspace_id,
      transactionId: data.transaction_id,
      invoiceNumber: data.invoice_number,
      customerName: data.customer_name,
      customerEmail: data.customer_email,
      customerPhone: data.customer_phone,
      items: data.items,
      amount: parseInt(data.amount, 10),
      subtotal: data.subtotal ? parseInt(data.subtotal, 10) : undefined,
      taxAmount: data.tax_amount ? parseInt(data.tax_amount, 10) : 0,
      paymentMethod: data.payment_method,
      currency: data.currency,
      status: data.status,
      showTax: data.show_tax === 'true',
      billDate: data.bill_date,
      notes: data.notes,
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    };

    console.log(`✅ Invoice found:`, invoice.invoiceNumber);
    res.json(invoice);
  } catch (error) {
    console.error('❌ Error fetching invoice:', error);
    res.status(500).json({ error: 'Failed to fetch invoice' });
  }
});

// Create new invoice
router.post('/api/invoices', async (req, res) => {
  try {
    const token = (req as any).token;
    
    const supabase = createAuthenticatedClient(token);
    if (!supabase) {
      return res.status(500).json({ error: 'Database not configured' });
    }
    
    console.log('➕ POST /api/invoices - Creating invoice');
    console.log('📝 Request body:', req.body);

    const {
      workspace_id,
      transaction_id,
      invoice_number,
      customer_name,
      customer_email,
      customer_phone,
      items,
      amount,
      subtotal,
      tax_amount,
      payment_method,
      currency = 'INR',
      status = 'paid',
      show_tax = false,
      notes,
    } = req.body;

    if (!workspace_id || !invoice_number || !amount) {
      return res.status(400).json({
        error: 'Missing required fields: workspace_id, invoice_number, amount',
      });
    }

    const invoiceData = {
      workspace_id,
      transaction_id: transaction_id || null,
      invoice_number,
      customer_name: customer_name || 'Walk-in Customer',
      customer_email: customer_email || null,
      customer_phone: customer_phone || null,
      items: items || [],
      amount: amount.toString(),
      subtotal: (subtotal || amount).toString(),
      tax_amount: (tax_amount || 0).toString(),
      payment_method: payment_method || 'cash',
      currency,
      status,
      show_tax: show_tax.toString(),
      notes: notes || null,
      bill_date: new Date().toISOString().split('T')[0],
    };

    console.log('💾 Invoice data to insert:', invoiceData);

    const { data, error } = await supabase
      .from('invoices')
      .insert([invoiceData])
      .select()
      .single();

    if (error) {
      console.error('❌ Supabase error:', error);
      throw error;
    }

    console.log('✅ Invoice created:', data);
    res.status(201).json(data);
  } catch (error: any) {
    console.error('❌ Error creating invoice:', error);
    res.status(500).json({ 
      error: 'Failed to create invoice',
      details: error.message 
    });
  }
});

// Uconst token = (req as any).token;
    
// Update invoice status
router.put('/api/invoices/:id', async (req, res) => {
  try {
    const token = (req as any).token;
    
    const supabase = createAuthenticatedClient(token);
    if (!supabase) {
      return res.status(500).json({ error: 'Database not configured' });
    }
    
    const { id } = req.params;
    console.log(`🔄 PUT /api/invoices/${id} - Updating invoice`);
    console.log('📝 Request body:', req.body);

    const { status, notes } = req.body;

    const updateData: any = {
      updated_at: new Date().toISOString(),
    };

    if (status) updateData.status = status;
    if (notes !== undefined) updateData.notes = notes;

    const { data, error } = await supabase
      .from('invoices')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error('❌ Error updating invoice:', error);
      if (error.code === 'PGRST116') {
        return res.status(404).json({ error: 'Invoice not found' });
      }
      throw error;
    }

    console.log('✅ Invoice updated:', data);
    res.json(data);
  } catch (error) {
    console.error('❌ Error updating invoice:', error);
    res.status(500).json({ error: 'Failed to update invoice' });
  }
});

// Delete invoice
router.delete('/api/invoices/:id', async (req, res) => {
  try {
    const token = (req as any).token;
    
    const supabase = createAuthenticatedClient(token);
    if (!supabase) {
      return res.status(500).json({ error: 'Database not configured' });
    }
        const { id } = req.params;
    console.log(`🗑️  DELETE /api/invoices/${id}`);

    const { error } = await supabase
      .from('invoices')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('❌ Error deleting invoice:', error);
      throw error;
    }

    console.log('✅ Invoice deleted');
    res.json({ success: true, message: 'Invoice deleted' });
  } catch (error) {
    console.error('❌ Error deleting invoice:', error);
    res.status(500).json({ error: 'Failed to delete invoice' });
  }
});

export function registerInvoicesRoutes(app: Router) {
  app.use(router);
}
