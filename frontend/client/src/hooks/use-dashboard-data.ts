import { useQuery } from '@tanstack/react-query';
import { useWorkspace } from '@/contexts/WorkspaceContext';

export function useDashboardData() {
  const { selectedWorkspace } = useWorkspace();
  const workspaceId = selectedWorkspace?.id;

  // Fetch appointments
  const {
    data: appointments = [],
    isLoading: isLoadingAppointments,
    error: appointmentsError,
  } = useQuery({
    queryKey: [`/api/appointments?workspace_id=${workspaceId}`],
    enabled: !!workspaceId,
  });

  const appointmentsArray = appointments as any[];

  // Fetch POS transactions
  const {
    data: transactions = [],
    isLoading: isLoadingTransactions,
    error: transactionsError,
  } = useQuery({
    queryKey: [`/api/pos-transactions?workspace_id=${workspaceId}`],
    enabled: !!workspaceId,
  });

  const transactionsArray = transactions as any[];

  // Fetch customers
  const {
    data: customers = [],
    isLoading: isLoadingCustomers,
    error: customersError,
  } = useQuery({
    queryKey: [`/api/customers?workspace_id=${workspaceId}`],
    enabled: !!workspaceId,
  });

  const customersArray = customers as any[];

  // Fetch leads
  const {
    data: leads = [],
    isLoading: isLoadingLeads,
    error: leadsError,
  } = useQuery({
    queryKey: [`/api/leads?workspace_id=${workspaceId}`],
    enabled: !!workspaceId,
  });

  const leadsArray = leads as any[];

  // Fetch services
  const {
    data: services = [],
    isLoading: isLoadingServices,
    error: servicesError,
  } = useQuery({
    queryKey: [`/api/services?workspace_id=${workspaceId}`],
    enabled: !!workspaceId,
  });

  const servicesArray = services as any[];

  // Fetch products
  const {
    data: products = [],
    isLoading: isLoadingProducts,
    error: productsError,
  } = useQuery({
    queryKey: [`/api/products?workspace_id=${workspaceId}`],
    enabled: !!workspaceId,
  });

  const productsArray = products as any[];

  // Fetch invoices
  const {
    data: invoices = [],
    isLoading: isLoadingInvoices,
    error: invoicesError,
  } = useQuery({
    queryKey: [`/api/invoices?workspace_id=${workspaceId}`],
    enabled: !!workspaceId,
    staleTime: 0, // Always fetch fresh data for invoices
    refetchOnMount: true,
  });

  const invoicesArray = invoices as any[];

  // Calculate metrics
  const totalAppointments = appointmentsArray.length;
  const completedAppointments = appointmentsArray.filter((a: any) => a.appointmentStatus === 'completed').length;
  const pendingAppointments = appointmentsArray.filter(
    (a: any) => a.appointmentStatus === 'confirmed' || a.status === 'upcoming'
  ).length;
  const cancelledAppointments = appointmentsArray.filter((a: any) => a.appointmentStatus === 'cancelled' || a.status === 'cancelled').length;

  // Calculate total revenue from invoices (primary source - matches invoices page)
  // Invoices: amount field (in paise, need to convert to main currency)
  const invoiceRevenue = invoicesArray
    .filter((inv: any) => inv.status === 'paid')
    .reduce((sum: number, inv: any) => {
      const amount = Number(inv.amount) || 0;
      return sum + amount;
    }, 0);

  // POS transactions: amount field (in paise/cents, need to convert to main currency)
  const posRevenue = transactionsArray.reduce((sum: number, t: any) => {
    const amount = Number(t.amount) || 0;
    return sum + amount;
  }, 0);

  // Appointments: amount field (already in main currency format)
  // Include ALL paid appointments regardless of completion status
  const appointmentRevenue = appointmentsArray
    .filter((a: any) => a.paymentStatus === 'paid')
    .reduce((sum: number, a: any) => {
      const amount = Number(a.amount) || 0;
      return sum + (amount * 100); // Convert to paise for consistency
    }, 0);

  // Total revenue in paise, converted to main currency for display
  // From: 1) Paid invoices + 2) ALL paid appointments (regardless of completion status)
  const totalRevenue = (invoiceRevenue + appointmentRevenue) / 100;
  
  const averageBookingValue = totalAppointments > 0 ? totalRevenue / totalAppointments : 0;

  const completionRate = totalAppointments > 0 ? (completedAppointments / totalAppointments) * 100 : 0;
  const cancellationRate = totalAppointments > 0 ? (cancelledAppointments / totalAppointments) * 100 : 0;

  const totalCustomers = customersArray.length;
  const totalLeads = leadsArray.length;
  const activeServices = servicesArray.filter((s: any) => s.status === 'active').length;
  const totalProducts = productsArray.length;

  return {
    // Data
    appointments,
    transactions,
    customers,
    leads,
    services,
    products,
    invoices,

    // Metrics
    totalAppointments,
    completedAppointments,
    pendingAppointments,
    cancelledAppointments,
    totalRevenue,
    averageBookingValue,
    completionRate,
    cancellationRate,
    totalCustomers,
    totalLeads,
    activeServices,
    totalProducts,

    // Loading states
    isLoading:
      isLoadingAppointments ||
      isLoadingTransactions ||
      isLoadingCustomers ||
      isLoadingLeads ||
      isLoadingServices ||
      isLoadingProducts ||
      isLoadingInvoices,

    // Errors
    errors: {
      appointments: appointmentsError,
      transactions: transactionsError,
      customers: customersError,
      leads: leadsError,
      services: servicesError,
      products: productsError,
      invoices: invoicesError,
    },
  };
}
