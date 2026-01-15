// Invoice Utility Functions - Supabase Integration
import { apiRequest } from './queryClient';

export interface POSInvoiceItem {
  name: string;
  qty: number;
  price: number; // in paise
  assignedPerson?: string;
  duration?: string; // e.g., "45 mins", "1 hour"
}

export interface POSInvoice {
  id: string;
  workspaceId: string;
  transactionId?: string;
  invoiceNumber: string;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  items: POSInvoiceItem[];
  amount: number; // Total in paise
  subtotal?: number; // in paise
  taxAmount?: number; // in paise
  paymentMethod: string;
  currency: string;
  status: 'paid' | 'pending' | 'cancelled';
  showTax: boolean;
  billDate?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Generate unique invoice ID with format: INV-YYYYMMDD-XXXX
 */
export function generateInvoiceId(): string {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const random = Math.floor(1000 + Math.random() * 9000); // 4-digit random
  
  return `INV-${year}${month}${day}-${random}`;
}

/**
 * Create and store an invoice in Supabase
 */
export async function createInvoice(invoiceData: {
  workspaceId: string;
  transactionId?: string;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  items: POSInvoiceItem[];
  amount: number; // in paise
  subtotal?: number; // in paise
  taxAmount?: number; // in paise
  paymentMethod: string;
  showTax?: boolean;
  notes?: string;
}): Promise<POSInvoice> {
  const invoiceNumber = generateInvoiceId();
  
  const payload = {
    workspace_id: invoiceData.workspaceId,
    transaction_id: invoiceData.transactionId,
    invoice_number: invoiceNumber,
    customer_name: invoiceData.customerName || 'Walk-in Customer',
    customer_email: invoiceData.customerEmail || null,
    customer_phone: invoiceData.customerPhone || null,
    items: invoiceData.items,
    amount: invoiceData.amount,
    subtotal: invoiceData.subtotal || invoiceData.amount,
    tax_amount: invoiceData.taxAmount || 0,
    payment_method: invoiceData.paymentMethod,
    currency: 'INR',
    status: 'paid',
    show_tax: invoiceData.showTax || false,
    bill_date: new Date().toISOString().split('T')[0],
    notes: invoiceData.notes || null,
  };

  console.log('📄 Creating invoice:', invoiceNumber);
  
  try {
    const response = await apiRequest('POST', '/api/invoices', payload);
    const invoice = await response.json();
    
    console.log('✅ Invoice created successfully:', invoice.invoiceNumber);
    
    // Trigger custom event for workflow integrations
    window.dispatchEvent(new CustomEvent('invoice_created', {
      detail: { invoice }
    }));
    
    return invoice;
  } catch (error) {
    console.error('❌ Failed to create invoice:', error);
    throw error;
  }
}

/**
 * Get all invoices for a workspace from Supabase
 */
export async function getAllInvoices(workspaceId?: string): Promise<POSInvoice[]> {
  if (!workspaceId) {
    console.warn('⚠️ No workspace_id provided to getAllInvoices, returning empty array');
    return [];
  }
  
  try {
    const response = await apiRequest('GET', `/api/invoices?workspace_id=${workspaceId}`);
    const invoices = await response.json();
    return invoices;
  } catch (error) {
    console.error('❌ Failed to fetch invoices:', error);
    return [];
  }
}

/**
 * Get invoice by ID from Supabase
 */
export async function getInvoiceById(invoiceId: string): Promise<POSInvoice | null> {
  try {
    const response = await apiRequest('GET', `/api/invoices/${invoiceId}`);
    const invoice = await response.json();
    return invoice;
  } catch (error) {
    console.error('❌ Failed to fetch invoice:', error);
    return null;
  }
}

/**
 * Get invoices by transaction ID from Supabase
 */
export async function getInvoicesByTransactionId(
  workspaceId: string,
  transactionId: string
): Promise<POSInvoice[]> {
  try {
    const response = await apiRequest(
      'GET',
      `/api/invoices?workspace_id=${workspaceId}&transaction_id=${transactionId}`
    );
    const invoices = await response.json();
    return invoices;
  } catch (error) {
    console.error('❌ Failed to fetch invoices by transaction:', error);
    return [];
  }
}

/**
 * Get invoices by customer email from Supabase
 */
export async function getInvoicesByCustomer(
  workspaceId: string,
  email: string
): Promise<POSInvoice[]> {
  try {
    const allInvoices = await getAllInvoices(workspaceId);
    return allInvoices.filter(
      inv => inv.customerEmail?.toLowerCase() === email.toLowerCase()
    );
  } catch (error) {
    console.error('❌ Failed to fetch invoices by customer:', error);
    return [];
  }
}

/**
 * Update invoice status in Supabase
 */
export async function updateInvoiceStatus(
  invoiceId: string,
  status: 'paid' | 'pending' | 'cancelled'
): Promise<POSInvoice | null> {
  try {
    const response = await apiRequest('PUT', `/api/invoices/${invoiceId}`, { status });
    const invoice = await response.json();
    return invoice;
  } catch (error) {
    console.error('❌ Failed to update invoice status:', error);
    return null;
  }
}

/**
 * Delete invoice from Supabase
 */
export async function deleteInvoice(invoiceId: string): Promise<boolean> {
  try {
    await apiRequest('DELETE', `/api/invoices/${invoiceId}`);
    return true;
  } catch (error) {
    console.error('❌ Failed to delete invoice:', error);
    return false;
  }
}

/**
 * Get invoice statistics for a workspace
 */
export async function getInvoiceStats(workspaceId: string) {
  const invoices = await getAllInvoices(workspaceId);
  
  return {
    total: invoices.length,
    paid: invoices.filter(inv => inv.status === 'paid').length,
    pending: invoices.filter(inv => inv.status === 'pending').length,
    cancelled: invoices.filter(inv => inv.status === 'cancelled').length,
    totalRevenue: invoices
      .filter(inv => inv.status === 'paid')
      .reduce((sum, inv) => sum + inv.amount, 0), // in paise
  };
}

/**
 * Format price from paise to rupees display
 */
export function formatInvoicePrice(paise: number): string {
  return `₹${(paise / 100).toFixed(2)}`;
}

// ============================================================================
// LEGACY COMPATIBILITY - For old invoices page using localStorage
// These will be removed once the invoices page is migrated to new system
// ============================================================================

export interface Invoice {
  invoiceId: string;
  bookingId: string;
  customer: {
    name: string;
    email: string;
    phone?: string;
  };
  service: {
    name: string;
    duration: string;
    price: number;
  };
  amount: number;
  paymentMethod: string;
  currency: string;
  dateIssued: string;
  status: 'Paid' | 'Pending' | 'Cancelled';
  company: {
    name: string;
    email?: string;
    logo?: string;
    brandColor?: string;
  };
  bookingDate?: string;
  bookingTime?: string;
  taxAmount?: number;
  subtotal?: number;
  notes?: string;
}

/**
 * @deprecated Use getAllInvoices(workspaceId) instead
 * Legacy function for old invoices page - returns empty array
 */
export function getAllInvoicesSync(): Invoice[] {
  try {
    const stored = localStorage.getItem('zervos_invoices');
    return stored ? JSON.parse(stored) : [];
  } catch (error) {
    console.error('Error loading invoices:', error);
    return [];
  }
}

/**
 * @deprecated Use getInvoiceStats(workspaceId) instead
 */
export function getInvoiceStatsSync() {
  const invoices = getAllInvoicesSync();
  
  return {
    total: invoices.length,
    paid: invoices.filter(inv => inv.status === 'Paid').length,
    pending: invoices.filter(inv => inv.status === 'Pending').length,
    cancelled: invoices.filter(inv => inv.status === 'Cancelled').length,
    totalRevenue: invoices
      .filter(inv => inv.status === 'Paid')
      .reduce((sum, inv) => sum + inv.amount, 0),
  };
}

/**
 * @deprecated 
 */
export function downloadInvoiceHTML(invoice: Invoice): void {
  console.warn('downloadInvoiceHTML is deprecated and will be removed');
}
