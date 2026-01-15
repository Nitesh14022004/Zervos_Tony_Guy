import { useEffect, useState, useMemo } from 'react';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { getAllInvoices, getInvoiceStats, formatInvoicePrice, type POSInvoice, type Invoice } from '@/lib/invoice-utils';
import { whatsappService } from '@/lib/whatsapp-service';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import InvoiceTemplate from '@/components/InvoiceTemplate';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { 
  Loader2, 
  FileText, 
  Search, 
  Calendar, 
  RefreshCw, 
  MoreVertical, 
  Eye, 
  Copy, 
  Printer, 
  Download, 
  Mail, 
  MessageCircle, 
  MessageSquare, 
  Trash2 
} from 'lucide-react';
import DashboardLayout from '@/components/DashboardLayout';
import { useToast } from '@/hooks/use-toast';

export default function InvoicesPage() {
  const { selectedWorkspace } = useWorkspace();
  const { toast } = useToast();
  const [invoices, setInvoices] = useState<POSInvoice[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [showInvoiceModal, setShowInvoiceModal] = useState(false);
  const [printMode, setPrintMode] = useState<'view' | 'print-tax' | 'print-no-tax' | 'download'>('view');

  useEffect(() => {
    if (selectedWorkspace?.id) {
      loadInvoices();
    } else {
      setLoading(false);
    }
  }, [selectedWorkspace?.id]);

  const loadInvoices = async () => {
    if (!selectedWorkspace?.id) return;

    try {
      setLoading(true);
      const [invoicesData, statsData] = await Promise.all([
        getAllInvoices(selectedWorkspace.id),
        getInvoiceStats(selectedWorkspace.id),
      ]);
      setInvoices(invoicesData);
      setStats(statsData);
    } catch (error) {
      console.error('Failed to load invoices:', error);
      toast({
        title: 'Error',
        description: 'Failed to load invoices',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const filteredInvoices = useMemo(() => {
    return invoices.filter((invoice) => {
      const matchesSearch = 
        invoice.invoiceNumber?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        invoice.customerName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        invoice.customerEmail?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        invoice.customerPhone?.toLowerCase().includes(searchQuery.toLowerCase());
      
      const matchesStatus = statusFilter === 'all' || invoice.status === statusFilter;
      
      return matchesSearch && matchesStatus;
    });
  }, [invoices, searchQuery, statusFilter]);

  const getStatusBadge = (status: string) => {
    const statusConfig: Record<string, { variant: any; label: string; className?: string }> = {
      paid: { variant: 'default', label: 'Paid', className: 'bg-green-100 text-green-800 hover:bg-green-100' },
      pending: { variant: 'secondary', label: 'Pending', className: 'bg-yellow-100 text-yellow-800 hover:bg-yellow-100' },
      cancelled: { variant: 'destructive', label: 'Cancelled' },
    };

    const config = statusConfig[status] || { variant: 'default', label: status };

    return (
      <Badge variant={config.variant} className={config.className}>
        {config.label}
      </Badge>
    );
  };

  const formatDate = (dateStr: string) => {
    if (!dateStr) return 'N/A';
    try {
      const date = new Date(dateStr);
      const day = String(date.getDate()).padStart(2, '0');
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const year = date.getFullYear();
      return `${day}/${month}/${year}`;
    } catch {
      return dateStr;
    }
  };

  // Convert POSInvoice to Invoice format for InvoiceTemplate
  const convertToInvoiceFormat = (posInvoice: POSInvoice, showTax: boolean = true): Invoice => {
    const orgDetails = getOrganizationDetails();
    const mainItem = posInvoice.items[0] || { name: 'Service', price: 0, qty: 1 };
    
    // Calculate amounts
    const subtotalInRupees = (posInvoice.subtotal || posInvoice.amount) / 100;
    const taxAmountInRupees = showTax ? (posInvoice.taxAmount || 0) / 100 : 0;
    const totalInRupees = showTax ? posInvoice.amount / 100 : subtotalInRupees;

    return {
      invoiceId: posInvoice.invoiceNumber,
      bookingId: posInvoice.transactionId || posInvoice.id,
      customer: {
        name: posInvoice.customerName || 'Walk-in Customer',
        email: posInvoice.customerEmail || 'N/A',
        phone: posInvoice.customerPhone,
      },
      service: {
        name: mainItem.name,
        duration: mainItem.duration || 'N/A',
        price: mainItem.price / 100,
      },
      amount: totalInRupees,
      subtotal: subtotalInRupees,
      taxAmount: showTax ? taxAmountInRupees : undefined,
      paymentMethod: posInvoice.paymentMethod,
      currency: '₹',
      dateIssued: posInvoice.billDate || posInvoice.createdAt,
      status: posInvoice.status === 'paid' ? 'Paid' : posInvoice.status === 'pending' ? 'Pending' : 'Cancelled',
      company: {
        name: orgDetails.businessName,
        email: orgDetails.email,
        logo: orgDetails.logo,
        brandColor: orgDetails.brandColor,
      },
      notes: posInvoice.notes,
    };
  };

  const getOrganizationDetails = () => {
    try {
      const stored = localStorage.getItem('zervos_organization');
      if (stored) {
        return JSON.parse(stored);
      }
    } catch (error) {
      console.error('Error loading organization details:', error);
    }
    return {
      businessName: 'Your Business',
      email: '',
      contactNumber: '',
      logo: '',
      brandColor: '#6366f1',
      gstNumber: '',
      address: { street: '', city: '', state: '', pincode: '', country: 'India' },
    };
  };

  const handleViewInvoice = (invoice: POSInvoice) => {
    const convertedInvoice = convertToInvoiceFormat(invoice, invoice.showTax);
    setSelectedInvoice(convertedInvoice);
    setPrintMode('view');
    setShowInvoiceModal(true);
  };

  const handleCopyInvoiceId = (invoiceNumber: string) => {
    navigator.clipboard.writeText(invoiceNumber);
    toast({
      title: 'Copied',
      description: 'Invoice ID copied to clipboard',
    });
  };

  const handlePrintWithTax = (invoice: POSInvoice) => {
    const convertedInvoice = convertToInvoiceFormat(invoice, true);
    setSelectedInvoice(convertedInvoice);
    setPrintMode('print-tax');
    setShowInvoiceModal(true);
    
    // Auto-trigger print after modal opens
    setTimeout(() => {
      window.print();
    }, 500);
  };

  const handlePrintWithoutTax = (invoice: POSInvoice) => {
    const convertedInvoice = convertToInvoiceFormat(invoice, false);
    setSelectedInvoice(convertedInvoice);
    setPrintMode('print-no-tax');
    setShowInvoiceModal(true);
    
    // Auto-trigger print after modal opens
    setTimeout(() => {
      window.print();
    }, 500);
  };

  const handleDownloadPDF = async (invoice: POSInvoice) => {
    const convertedInvoice = convertToInvoiceFormat(invoice, invoice.showTax);
    setSelectedInvoice(convertedInvoice);
    setPrintMode('download');
    setShowInvoiceModal(true);
    
    toast({
      title: 'Preparing PDF',
      description: 'Your invoice PDF will download shortly',
    });
  };

  const handleSendViaEmail = (invoice: POSInvoice) => {
    // TODO: Implement send via email functionality
    toast({
      title: 'Send via Email',
      description: `Sending invoice ${invoice.invoiceNumber} via email`,
    });
  };

  const handleSendViaWhatsApp = async (invoice: POSInvoice) => {
    if (!invoice.customerPhone) {
      toast({
        title: 'Phone Number Missing',
        description: 'Customer phone number is required to send invoice via WhatsApp',
        variant: 'destructive'
      });
      return;
    }

    try {
      // Show loading state
      toast({
        title: 'Preparing Invoice',
        description: 'Sending invoice via WhatsApp...',
      });

      const businessName = localStorage.getItem('zervos_company') 
        ? JSON.parse(localStorage.getItem('zervos_company')!).name 
        : 'Zervos';

      // Format items list
      const itemsList = invoice.items
        .map((item, idx) => {
          const itemTotal = (item.price * item.qty / 100).toFixed(2);
          return `${idx + 1}. ${item.name} × ${item.qty} - ₹${itemTotal}`;
        })
        .join('\n');

      const subtotal = (invoice.subtotal || invoice.amount) / 100;
      const tax = invoice.taxAmount ? (invoice.taxAmount / 100) : 0;
      const total = invoice.amount / 100;

      const message = `*INVOICE FROM ${businessName.toUpperCase()}*\n\n*Invoice Number:* ${invoice.invoiceNumber}\n*Date:* ${new Date(invoice.billDate || invoice.createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}\n*Customer:* ${invoice.customerName || 'Valued Customer'}\n\n*ITEMS*\n${itemsList}\n\n*Subtotal:* ₹${subtotal.toFixed(2)}${tax > 0 ? `\n*Tax:* ₹${tax.toFixed(2)}` : ''}\n*Total Amount:* ₹${total.toFixed(2)}\n\n*Payment Method:* ${invoice.paymentMethod}\n*Status:* ${invoice.status.toUpperCase()}${invoice.notes ? `\n\n*Notes:* ${invoice.notes}` : ''}\n\nThank you for your business.\n\nFor any queries, please contact us.`;

      // Send text message
      const textResult = await whatsappService.sendMessage(
        invoice.customerPhone,
        message
      );

      if (!textResult.success) {
        toast({
          title: 'Failed to Send',
          description: textResult.message,
          variant: 'destructive'
        });
        return;
      }

      toast({
        title: '✅ Invoice Sent',
        description: `Invoice ${invoice.invoiceNumber} sent to ${invoice.customerName || 'customer'} via WhatsApp`,
      });

      // Note: PDF attachment requires WAHA Plus version
      // You can upgrade at https://waha.devlike.pro/ to enable PDF attachments
      
    } catch (error: any) {
      console.error('Error sending invoice:', error);
      toast({
        title: 'Error',
        description: error.message || 'Failed to send invoice',
        variant: 'destructive'
      });
    }
  };

  // Helper function to generate PDF from invoice using jsPDF
  const generateInvoicePDF = async (invoice: POSInvoice): Promise<Blob> => {
    try {
      // Import jsPDF dynamically
      const { jsPDF } = await import('jspdf');
      
      const doc = new jsPDF();
      const orgDetails = getOrganizationDetails();
      
      // Header
      doc.setFontSize(20);
      doc.setTextColor(99, 102, 241); // Brand color
      doc.text(orgDetails.businessName || 'Invoice', 105, 20, { align: 'center' });
      
      // Invoice number and date
      doc.setFontSize(12);
      doc.setTextColor(0, 0, 0);
      doc.text(`Invoice: ${invoice.invoiceNumber}`, 20, 40);
      doc.text(`Date: ${new Date(invoice.billDate || invoice.createdAt).toLocaleDateString()}`, 20, 48);
      doc.text(`Status: ${invoice.status.toUpperCase()}`, 20, 56);
      
      // Customer details
      doc.setFontSize(14);
      doc.text('Bill To:', 20, 70);
      doc.setFontSize(11);
      doc.text(invoice.customerName || 'Walk-in Customer', 20, 78);
      if (invoice.customerEmail) doc.text(invoice.customerEmail, 20, 84);
      if (invoice.customerPhone) doc.text(invoice.customerPhone, 20, 90);
      
      // Items table header
      let yPos = 110;
      doc.setFontSize(12);
      doc.setFillColor(240, 240, 240);
      doc.rect(20, yPos - 5, 170, 10, 'F');
      doc.text('Item', 22, yPos);
      doc.text('Qty', 120, yPos);
      doc.text('Price', 140, yPos);
      doc.text('Total', 165, yPos);
      
      // Items
      yPos += 10;
      doc.setFontSize(10);
      invoice.items.forEach((item) => {
        const itemTotal = (item.price * item.qty / 100).toFixed(2);
        const itemPrice = (item.price / 100).toFixed(2);
        
        doc.text(item.name, 22, yPos);
        doc.text(item.qty.toString(), 120, yPos);
        doc.text(`₹${itemPrice}`, 140, yPos);
        doc.text(`₹${itemTotal}`, 165, yPos);
        yPos += 8;
      });
      
      // Totals
      yPos += 5;
      const subtotal = ((invoice.subtotal || invoice.amount) / 100).toFixed(2);
      const tax = invoice.taxAmount ? (invoice.taxAmount / 100).toFixed(2) : '0.00';
      const total = (invoice.amount / 100).toFixed(2);
      
      doc.setFontSize(11);
      doc.text('Subtotal:', 130, yPos);
      doc.text(`₹${subtotal}`, 165, yPos);
      
      if (invoice.taxAmount && invoice.taxAmount > 0) {
        yPos += 8;
        doc.text('Tax:', 130, yPos);
        doc.text(`₹${tax}`, 165, yPos);
      }
      
      yPos += 10;
      doc.setFontSize(12);
      doc.setFont(undefined, 'bold');
      doc.text('Total:', 130, yPos);
      doc.text(`₹${total}`, 165, yPos);
      
      // Payment method
      yPos += 15;
      doc.setFont(undefined, 'normal');
      doc.setFontSize(10);
      doc.text(`Payment Method: ${invoice.paymentMethod}`, 20, yPos);
      
      // Notes
      if (invoice.notes) {
        yPos += 10;
        doc.text('Notes:', 20, yPos);
        yPos += 6;
        doc.setFontSize(9);
        doc.text(invoice.notes, 20, yPos, { maxWidth: 170 });
      }
      
      // Footer
      doc.setFontSize(9);
      doc.setTextColor(128, 128, 128);
      doc.text('Thank you for your business!', 105, 280, { align: 'center' });
      if (orgDetails.contactNumber) {
        doc.text(`Contact: ${orgDetails.contactNumber}`, 105, 286, { align: 'center' });
      }
      
      // Convert to blob
      const pdfBlob = doc.output('blob');
      return pdfBlob;
    } catch (error) {
      console.error('PDF generation error:', error);
      throw new Error('Failed to generate PDF');
    }
  };

  const handleSendViaSMS = (invoice: POSInvoice) => {
    // TODO: Implement send via SMS functionality
    toast({
      title: 'Send via SMS',
      description: `Sending invoice ${invoice.invoiceNumber} via SMS`,
    });
  };

  const handleDeleteInvoice = (invoice: POSInvoice) => {
    // TODO: Implement delete invoice functionality with confirmation
    toast({
      title: 'Delete Invoice',
      description: `Invoice ${invoice.invoiceNumber} will be deleted`,
      variant: 'destructive',
    });
  };

  if (!selectedWorkspace) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-screen">
          <div className="text-center">
            <FileText className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">Select a Workspace</h3>
            <p className="text-muted-foreground">
              Please select a workspace to view invoices
            </p>
          </div>
        </div>
      </DashboardLayout>
    );
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-screen">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="container mx-auto p-6 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Invoices</h1>
            <p className="text-muted-foreground">
              View and manage all POS transaction invoices
            </p>
          </div>
          <Button onClick={loadInvoices}>
            <RefreshCw className="w-4 h-4 mr-2" />
            Refresh
          </Button>
        </div>

        {/* Stats Cards */}
        {stats && (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Invoices</CardTitle>
                <FileText className="w-4 h-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats.total}</div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Paid</CardTitle>
                <div className="w-3 h-3 rounded-full bg-green-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats.paid}</div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Pending</CardTitle>
                <div className="w-3 h-3 rounded-full bg-yellow-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats.pending}</div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
                <div className="text-green-600">₹</div>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {formatInvoicePrice(stats.totalRevenue)}
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Filters */}
        <Card>
          <CardContent className="pt-6">
            <div className="flex gap-4">
              <div className="flex-1 relative">
                <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search by invoice number, customer name, email, or phone..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="Filter by status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="paid">Paid</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="cancelled">Cancelled</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Invoices Table */}
        <Card>
          <CardHeader>
            <CardTitle>
              All Invoices ({filteredInvoices.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {filteredInvoices.length === 0 ? (
              <div className="text-center py-12">
                <FileText className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-lg font-semibold mb-2">No Invoices Found</h3>
                <p className="text-muted-foreground">
                  {searchQuery || statusFilter !== 'all'
                    ? 'No invoices match your search criteria'
                    : 'Invoices will appear here after completing POS transactions'}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>INVOICE ID</TableHead>
                      <TableHead>CUSTOMER</TableHead>
                      <TableHead>PHONE</TableHead>
                      <TableHead>SERVICE</TableHead>
                      <TableHead>DATE</TableHead>
                      <TableHead>AMOUNT</TableHead>
                      <TableHead>STATUS</TableHead>
                      <TableHead className="text-right">ACTIONS</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredInvoices.map((invoice) => (
                      <TableRow key={invoice.id}>
                        <TableCell className="font-mono text-sm">
                          {invoice.invoiceNumber}
                        </TableCell>
                        <TableCell>
                          <div>
                            <div className="font-medium">
                              {invoice.customerName || 'Walk-in'}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              {invoice.customerEmail || ''}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          {invoice.customerPhone || 'N/A'}
                        </TableCell>
                        <TableCell>
                          <div>
                            <div className="font-medium">
                              {invoice.items?.[0]?.name || 'Multiple Services'}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              {invoice.items?.[0]?.duration ? `${invoice.items[0].duration} mins` : ''}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          {invoice.billDate ? formatDate(invoice.billDate) : 'N/A'}
                        </TableCell>
                        <TableCell className="font-semibold">
                          {formatInvoicePrice(Number(invoice.amount) || 0)}
                        </TableCell>
                        <TableCell>
                          {getStatusBadge(invoice.status)}
                        </TableCell>
                        <TableCell className="text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon">
                                <MoreVertical className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-48">
                              <DropdownMenuItem onClick={() => handleViewInvoice(invoice)}>
                                <Eye className="mr-2 h-4 w-4" />
                                View Invoice
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => handleCopyInvoiceId(invoice.invoiceNumber)}>
                                <Copy className="mr-2 h-4 w-4" />
                                Copy Invoice ID
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem onClick={() => handlePrintWithTax(invoice)}>
                                <Printer className="mr-2 h-4 w-4" />
                                Print with Tax
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => handlePrintWithoutTax(invoice)}>
                                <Printer className="mr-2 h-4 w-4" />
                                Print without Tax
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem onClick={() => handleDownloadPDF(invoice)}>
                                <Download className="mr-2 h-4 w-4" />
                                Download PDF
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem onClick={() => handleSendViaEmail(invoice)}>
                                <Mail className="mr-2 h-4 w-4" />
                                Send via Email
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => handleSendViaWhatsApp(invoice)}>
                                <MessageCircle className="mr-2 h-4 w-4" />
                                Send via WhatsApp
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => handleSendViaSMS(invoice)}>
                                <MessageSquare className="mr-2 h-4 w-4" />
                                Send via SMS
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem 
                                onClick={() => handleDeleteInvoice(invoice)}
                                className="text-red-600"
                              >
                                <Trash2 className="mr-2 h-4 w-4" />
                                Delete Invoice
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Invoice Modal */}
        <Dialog open={showInvoiceModal} onOpenChange={setShowInvoiceModal}>
          <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>
                {printMode === 'download' ? 'Download Invoice' : 
                 printMode === 'print-tax' ? 'Print Invoice (With Tax)' : 
                 printMode === 'print-no-tax' ? 'Print Invoice (Without Tax)' : 
                 'View Invoice'}
              </DialogTitle>
            </DialogHeader>
            {selectedInvoice && (
              <InvoiceTemplate 
                invoice={selectedInvoice} 
                onClose={() => setShowInvoiceModal(false)} 
                showTax={printMode !== 'print-no-tax'}
              />
            )}
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
}
