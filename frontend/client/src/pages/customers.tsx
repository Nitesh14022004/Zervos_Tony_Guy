import { useState, useEffect, useCallback, useMemo } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from '@/components/ui/badge';
import { Plus, Search, MoreVertical, Edit2, Trash2, Eye, Phone, Mail, MapPin, Building2, Zap, Loader2, AlertCircle } from 'lucide-react';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { useToast } from '@/hooks/use-toast';
import { apiRequest } from '@/lib/queryClient';

interface Customer {
  id: string;
  workspace_id: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  company: string;
  status: 'active' | 'inactive' | 'lead';
  source: string;
  notes?: string;
  customer_value: number;
  created_at: string;
  updated_at: string;
}

interface CreateCustomerInput {
  name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  company: string;
  status: 'active' | 'inactive' | 'lead';
  source: string;
  notes?: string;
  customer_value: number;
}

const CUSTOMER_SOURCES = [
  'Direct Contact',
  'Referral',
  'Website',
  'Social Media',
  'Advertisement',
  'Event',
  'Other'
];

const STATUS_OPTIONS: Array<{ value: 'active' | 'inactive' | 'lead'; label: string; color: string }> = [
  { value: 'active', label: 'Active', color: 'bg-green-100 text-green-800' },
  { value: 'inactive', label: 'Inactive', color: 'bg-gray-100 text-gray-800' },
  { value: 'lead', label: 'Lead', color: 'bg-blue-100 text-blue-800' }
];

export default function CustomersPage() {
  const { selectedWorkspace } = useWorkspace();
  const { toast } = useToast();

  // State management
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterSource, setFilterSource] = useState<string>('all');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isViewDialogOpen, setIsViewDialogOpen] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form state
  const [formData, setFormData] = useState<CreateCustomerInput>({
    name: '',
    email: '',
    phone: '',
    address: '',
    city: '',
    company: '',
    status: 'lead',
    source: '',
    notes: '',
    customer_value: 0,
  });

  // Load customers
  const loadCustomers = useCallback(async () => {
    if (!selectedWorkspace?.id) return;

    try {
      setLoading(true);
      const response = await apiRequest(
        'GET',
        `/api/customers?workspace_id=${selectedWorkspace.id}`
      );
      const data = await response.json();
      setCustomers(Array.isArray(data) ? data : data.customers || []);
    } catch (error) {
      console.error('Error loading customers:', error);
      toast({
        title: 'Error',
        description: 'Failed to load customers',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  }, [selectedWorkspace?.id, toast]);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  // Handle form input changes
  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: name === 'customer_value' ? parseFloat(value) || 0 : value,
    }));
  };

  const handleSelectChange = (name: string, value: string) => {
    setFormData(prev => ({
      ...prev,
      [name]: value,
    }));
  };

  // Create customer
  const handleCreateCustomer = async () => {
    if (!selectedWorkspace?.id) {
      toast({
        title: 'Error',
        description: 'Please select a workspace',
        variant: 'destructive',
      });
      return;
    }

    if (!formData.name || !formData.email || !formData.phone) {
      toast({
        title: 'Validation Error',
        description: 'Please fill in required fields: Name, Email, and Phone',
        variant: 'destructive',
      });
      return;
    }

    try {
      setIsSubmitting(true);
      const response = await apiRequest('POST', '/api/customers', {
        ...formData,
        workspace_id: selectedWorkspace.id,
      });
      const newCustomer = await response.json();

      setCustomers(prev => [...prev, newCustomer]);
      toast({
        title: 'Success',
        description: 'Customer created successfully',
      });
      resetForm();
      setIsDialogOpen(false);
    } catch (error: any) {
      console.error('Error creating customer:', error);
      toast({
        title: 'Error',
        description: error?.message || 'Failed to create customer',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Update customer
  const handleUpdateCustomer = async () => {
    if (!selectedCustomer?.id) return;

    if (!formData.name || !formData.email || !formData.phone) {
      toast({
        title: 'Validation Error',
        description: 'Please fill in required fields: Name, Email, and Phone',
        variant: 'destructive',
      });
      return;
    }

    try {
      setIsSubmitting(true);
      const response = await apiRequest(
        'PUT',
        `/api/customers/${selectedCustomer.id}`,
        formData
      );
      const updatedCustomer = await response.json();

      setCustomers(prev =>
        prev.map(c => (c.id === selectedCustomer.id ? updatedCustomer : c))
      );
      toast({
        title: 'Success',
        description: 'Customer updated successfully',
      });
      resetForm();
      setIsDialogOpen(false);
      setSelectedCustomer(null);
    } catch (error: any) {
      console.error('Error updating customer:', error);
      toast({
        title: 'Error',
        description: error?.message || 'Failed to update customer',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Delete customer
  const handleDeleteCustomer = async (customerId: string) => {
    if (!window.confirm('Are you sure you want to delete this customer?')) {
      return;
    }

    try {
      await apiRequest('DELETE', `/api/customers/${customerId}`);
      setCustomers(prev => prev.filter(c => c.id !== customerId));
      toast({
        title: 'Success',
        description: 'Customer deleted successfully',
      });
    } catch (error: any) {
      console.error('Error deleting customer:', error);
      toast({
        title: 'Error',
        description: error?.message || 'Failed to delete customer',
        variant: 'destructive',
      });
    }
  };

  // Open edit dialog
  const openEditDialog = (customer: Customer) => {
    setSelectedCustomer(customer);
    setFormData({
      name: customer.name,
      email: customer.email,
      phone: customer.phone,
      address: customer.address,
      city: customer.city,
      company: customer.company,
      status: customer.status,
      source: customer.source,
      notes: customer.notes || '',
      customer_value: customer.customer_value,
    });
    setIsDialogOpen(true);
  };

  // Open view dialog
  const openViewDialog = (customer: Customer) => {
    setSelectedCustomer(customer);
    setIsViewDialogOpen(true);
  };

  // Reset form
  const resetForm = () => {
    setFormData({
      name: '',
      email: '',
      phone: '',
      address: '',
      city: '',
      company: '',
      status: 'lead',
      source: '',
      notes: '',
      customer_value: 0,
    });
    setSelectedCustomer(null);
  };

  // Filter and search customers
  const filteredCustomers = useMemo(() => {
    return customers.filter(customer => {
      const matchesSearch = customer.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        customer.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
        customer.phone.includes(searchTerm) ||
        customer.company.toLowerCase().includes(searchTerm.toLowerCase());

      const matchesStatus = filterStatus === 'all' || customer.status === filterStatus;
      const matchesSource = filterSource === 'all' || customer.source === filterSource;

      return matchesSearch && matchesStatus && matchesSource;
    });
  }, [customers, searchTerm, filterStatus, filterSource]);

  const getStatusColor = (status: string) => {
    const option = STATUS_OPTIONS.find(opt => opt.value === status);
    return option?.color || 'bg-gray-100 text-gray-800';
  };

  return (
    <DashboardLayout>
      <div className="min-h-screen bg-gradient-to-br from-cyan-50 via-blue-50 to-indigo-50 p-6">
        <div className="max-w-7xl mx-auto">
          {/* Header */}
          <div className="mb-8">
            <h1 className="text-4xl font-bold bg-gradient-to-r from-cyan-600 to-blue-600 bg-clip-text text-transparent mb-2">
              Customers
            </h1>
            <p className="text-gray-600">Manage and track all your customers</p>
          </div>

          {/* Controls */}
          <div className="mb-6 space-y-4">
            <div className="flex gap-4 items-center flex-wrap">
              <div className="flex-1 min-w-xs">
                <div className="relative">
                  <Search className="absolute left-3 top-3 h-5 w-5 text-gray-400" />
                  <Input
                    placeholder="Search by name, email, phone..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10 bg-white border-gray-200"
                  />
                </div>
              </div>

              <Button
                onClick={() => {
                  resetForm();
                  setIsDialogOpen(true);
                }}
                className="bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-600 hover:to-blue-600 text-white"
              >
                <Plus className="h-4 w-4 mr-2" />
                Add Customer
              </Button>
            </div>

            {/* Filters */}
            <div className="flex gap-4 flex-wrap">
              <div className="w-full sm:w-48">
                <Select value={filterStatus} onValueChange={setFilterStatus}>
                  <SelectTrigger className="bg-white border-gray-200">
                    <SelectValue placeholder="Filter by status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Status</SelectItem>
                    {STATUS_OPTIONS.map(opt => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="w-full sm:w-48">
                <Select value={filterSource} onValueChange={setFilterSource}>
                  <SelectTrigger className="bg-white border-gray-200">
                    <SelectValue placeholder="Filter by source" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Sources</SelectItem>
                    {CUSTOMER_SOURCES.map(source => (
                      <SelectItem key={source} value={source}>
                        {source}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          {/* Loading State */}
          {loading && (
            <div className="flex flex-col items-center justify-center py-12">
              <Loader2 className="h-8 w-8 text-cyan-500 animate-spin mb-4" />
              <p className="text-gray-600">Loading customers...</p>
            </div>
          )}

          {/* Empty State */}
          {!loading && filteredCustomers.length === 0 && (
            <div className="bg-white rounded-lg border border-gray-200 p-12 text-center">
              {customers.length === 0 ? (
                <>
                  <AlertCircle className="h-12 w-12 text-gray-300 mx-auto mb-4" />
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">No customers yet</h3>
                  <p className="text-gray-600 mb-6">Create your first customer to get started</p>
                  <Button
                    onClick={() => {
                      resetForm();
                      setIsDialogOpen(true);
                    }}
                    className="bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-600 hover:to-blue-600 text-white"
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Add First Customer
                  </Button>
                </>
              ) : (
                <>
                  <AlertCircle className="h-12 w-12 text-gray-300 mx-auto mb-4" />
                  <h3 className="text-lg font-semibold text-gray-900">No results found</h3>
                  <p className="text-gray-600">Try adjusting your search or filters</p>
                </>
              )}
            </div>
          )}

          {/* Customers Grid */}
          {!loading && filteredCustomers.length > 0 && (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filteredCustomers.map(customer => (
                <div
                  key={customer.id}
                  className="bg-white rounded-lg border border-gray-200 hover:border-cyan-300 transition-all hover:shadow-lg overflow-hidden group"
                >
                  {/* Card Header with Status */}
                  <div className="bg-gradient-to-r from-cyan-50 to-blue-50 p-4 border-b border-gray-200">
                    <div className="flex items-start justify-between mb-2">
                      <h3 className="font-semibold text-gray-900 flex-1">{customer.name}</h3>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="opacity-0 group-hover:opacity-100 transition-opacity"
                          >
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => openViewDialog(customer)}>
                            <Eye className="h-4 w-4 mr-2" />
                            View
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => openEditDialog(customer)}>
                            <Edit2 className="h-4 w-4 mr-2" />
                            Edit
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => handleDeleteCustomer(customer.id)}
                            className="text-red-600"
                          >
                            <Trash2 className="h-4 w-4 mr-2" />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                    <Badge className={`${getStatusColor(customer.status)}`}>
                      {STATUS_OPTIONS.find(opt => opt.value === customer.status)?.label || customer.status}
                    </Badge>
                  </div>

                  {/* Card Body */}
                  <div className="p-4 space-y-3">
                    {customer.company && (
                      <div className="flex items-center gap-2 text-sm text-gray-700">
                        <Building2 className="h-4 w-4 text-cyan-500" />
                        <span>{customer.company}</span>
                      </div>
                    )}

                    {customer.email && (
                      <div className="flex items-center gap-2 text-sm text-gray-700">
                        <Mail className="h-4 w-4 text-cyan-500" />
                        <span className="truncate">{customer.email}</span>
                      </div>
                    )}

                    {customer.phone && (
                      <div className="flex items-center gap-2 text-sm text-gray-700">
                        <Phone className="h-4 w-4 text-cyan-500" />
                        <span>{customer.phone}</span>
                      </div>
                    )}

                    {customer.city && (
                      <div className="flex items-center gap-2 text-sm text-gray-700">
                        <MapPin className="h-4 w-4 text-cyan-500" />
                        <span>{customer.city}</span>
                      </div>
                    )}

                    {customer.customer_value > 0 && (
                      <div className="flex items-center gap-2 text-sm font-semibold text-cyan-600">
                        <Zap className="h-4 w-4" />
                        <span>Value: ₹{(customer.customer_value / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                      </div>
                    )}
                  </div>

                  {/* Card Footer */}
                  <div className="bg-gray-50 px-4 py-3 border-t border-gray-200 text-xs text-gray-600">
                    <div className="flex justify-between items-center">
                      <span>Source: {customer.source}</span>
                      <span>{new Date(customer.created_at).toLocaleDateString()}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Results Count */}
          {!loading && customers.length > 0 && (
            <div className="mt-6 text-center text-sm text-gray-600">
              Showing {filteredCustomers.length} of {customers.length} customers
            </div>
          )}
        </div>
      </div>
      {/* Add/Edit Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-2xl">
              {selectedCustomer ? 'Edit Customer' : 'Add New Customer'}
            </DialogTitle>
            <DialogDescription>
              {selectedCustomer
                ? 'Update customer details'
                : 'Create a new customer record'}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4">
            {/* Basic Info */}
            <div className="space-y-4 border-b pb-4">
              <h4 className="font-semibold text-gray-900">Basic Information</h4>
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <Label htmlFor="name" className="text-sm font-medium">
                    Name *
                  </Label>
                  <Input
                    id="name"
                    name="name"
                    value={formData.name}
                    onChange={handleInputChange}
                    placeholder="John Doe"
                    className="mt-1 bg-gray-50 border-gray-200"
                  />
                </div>
                <div>
                  <Label htmlFor="company" className="text-sm font-medium">
                    Company
                  </Label>
                  <Input
                    id="company"
                    name="company"
                    value={formData.company}
                    onChange={handleInputChange}
                    placeholder="ACME Corp"
                    className="mt-1 bg-gray-50 border-gray-200"
                  />
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <Label htmlFor="email" className="text-sm font-medium">
                    Email *
                  </Label>
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    value={formData.email}
                    onChange={handleInputChange}
                    placeholder="john@example.com"
                    className="mt-1 bg-gray-50 border-gray-200"
                  />
                </div>
                <div>
                  <Label htmlFor="phone" className="text-sm font-medium">
                    Phone *
                  </Label>
                  <Input
                    id="phone"
                    name="phone"
                    value={formData.phone}
                    onChange={handleInputChange}
                    placeholder="+1 (555) 000-0000"
                    className="mt-1 bg-gray-50 border-gray-200"
                  />
                </div>
              </div>
            </div>

            {/* Address Info */}
            <div className="space-y-4 border-b pb-4">
              <h4 className="font-semibold text-gray-900">Address</h4>
              <div>
                <Label htmlFor="address" className="text-sm font-medium">
                  Address
                </Label>
                <Input
                  id="address"
                  name="address"
                  value={formData.address}
                  onChange={handleInputChange}
                  placeholder="123 Main Street"
                  className="mt-1 bg-gray-50 border-gray-200"
                />
              </div>

              <div>
                <Label htmlFor="city" className="text-sm font-medium">
                  City
                </Label>
                <Input
                  id="city"
                  name="city"
                  value={formData.city}
                  onChange={handleInputChange}
                  placeholder="New York"
                  className="mt-1 bg-gray-50 border-gray-200"
                />
              </div>
            </div>

            {/* Management Info */}
            <div className="space-y-4 border-b pb-4">
              <h4 className="font-semibold text-gray-900">Management</h4>
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <Label htmlFor="status" className="text-sm font-medium">
                    Status *
                  </Label>
                  <Select value={formData.status} onValueChange={(value) => handleSelectChange('status', value)}>
                    <SelectTrigger className="mt-1 bg-gray-50 border-gray-200">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {STATUS_OPTIONS.map(opt => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="source" className="text-sm font-medium">
                    Source *
                  </Label>
                  <Select value={formData.source} onValueChange={(value) => handleSelectChange('source', value)}>
                    <SelectTrigger className="mt-1 bg-gray-50 border-gray-200">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {CUSTOMER_SOURCES.map(source => (
                        <SelectItem key={source} value={source}>
                          {source}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <Label htmlFor="customer_value" className="text-sm font-medium">
                  Customer Value ($)
                </Label>
                <Input
                  id="customer_value"
                  name="customer_value"
                  type="number"
                  step="0.01"
                  min="0"
                  value={formData.customer_value}
                  onChange={handleInputChange}
                  placeholder="0.00"
                  className="mt-1 bg-gray-50 border-gray-200"
                />
              </div>
            </div>

            {/* Notes */}
            <div className="space-y-4">
              <h4 className="font-semibold text-gray-900">Additional</h4>
              <div>
                <Label htmlFor="notes" className="text-sm font-medium">
                  Notes
                </Label>
                <Textarea
                  id="notes"
                  name="notes"
                  value={formData.notes || ''}
                  onChange={handleInputChange}
                  placeholder="Add any additional notes about this customer..."
                  rows={4}
                  className="mt-1 bg-gray-50 border-gray-200"
                />
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setIsDialogOpen(false);
                resetForm();
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={selectedCustomer ? handleUpdateCustomer : handleCreateCustomer}
              disabled={isSubmitting}
              className="bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-600 hover:to-blue-600 text-white"
            >
              {isSubmitting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {selectedCustomer ? 'Update Customer' : 'Create Customer'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* View Dialog */}
      <Dialog open={isViewDialogOpen} onOpenChange={setIsViewDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-2xl">Customer Details</DialogTitle>
          </DialogHeader>

          {selectedCustomer && (
            <div className="space-y-6">
              {/* Header */}
              <div className="border-b pb-4">
                <h3 className="text-xl font-bold text-gray-900 mb-2">{selectedCustomer.name}</h3>
                <Badge className={`${getStatusColor(selectedCustomer.status)}`}>
                  {STATUS_OPTIONS.find(opt => opt.value === selectedCustomer.status)?.label || selectedCustomer.status}
                </Badge>
              </div>

              {/* Contact Info */}
              <div className="space-y-3">
                <h4 className="font-semibold text-gray-900 text-sm">Contact Information</h4>
                <div className="space-y-2 text-sm">
                  {selectedCustomer.email && (
                    <div className="flex items-center gap-2">
                      <Mail className="h-4 w-4 text-cyan-500" />
                      <a href={`mailto:${selectedCustomer.email}`} className="text-blue-600 hover:underline">
                        {selectedCustomer.email}
                      </a>
                    </div>
                  )}
                  {selectedCustomer.phone && (
                    <div className="flex items-center gap-2">
                      <Phone className="h-4 w-4 text-cyan-500" />
                      <a href={`tel:${selectedCustomer.phone}`} className="text-blue-600 hover:underline">
                        {selectedCustomer.phone}
                      </a>
                    </div>
                  )}
                  {selectedCustomer.company && (
                    <div className="flex items-center gap-2">
                      <Building2 className="h-4 w-4 text-cyan-500" />
                      <span>{selectedCustomer.company}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Address */}
              {selectedCustomer.address && (
                <div className="space-y-3">
                  <h4 className="font-semibold text-gray-900 text-sm">Address</h4>
                  <div className="space-y-2 text-sm">
                    <div className="flex items-start gap-2">
                      <MapPin className="h-4 w-4 text-cyan-500 mt-0.5" />
                      <div>
                        <div>{selectedCustomer.address}</div>
                        {selectedCustomer.city && <div>{selectedCustomer.city}</div>}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Business Info */}
              <div className="space-y-3 border-t pt-4">
                <h4 className="font-semibold text-gray-900 text-sm">Business Information</h4>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-gray-600">Status</p>
                    <p className="font-semibold text-gray-900">
                      {STATUS_OPTIONS.find(opt => opt.value === selectedCustomer.status)?.label || selectedCustomer.status}
                    </p>
                  </div>
                  <div>
                    <p className="text-gray-600">Source</p>
                    <p className="font-semibold text-gray-900">{selectedCustomer.source}</p>
                  </div>
                  <div>
                    <p className="text-gray-600">Customer Value</p>
                    <p className="font-semibold text-cyan-600">₹{(selectedCustomer.customer_value / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                  </div>
                  <div>
                    <p className="text-gray-600">Member Since</p>
                    <p className="font-semibold text-gray-900">
                      {new Date(selectedCustomer.created_at).toLocaleDateString()}
                    </p>
                  </div>
                </div>
              </div>

              {/* Notes */}
              {selectedCustomer.notes && (
                <div className="space-y-3 border-t pt-4">
                  <h4 className="font-semibold text-gray-900 text-sm">Notes</h4>
                  <p className="text-sm text-gray-700 bg-gray-50 p-3 rounded">{selectedCustomer.notes}</p>
                </div>
              )}
            </div>
          )}

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsViewDialogOpen(false)}
            >
              Close
            </Button>
            {selectedCustomer && (
              <Button
                onClick={() => {
                  openEditDialog(selectedCustomer);
                  setIsViewDialogOpen(false);
                }}
                className="bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-600 hover:to-blue-600 text-white"
              >
                <Edit2 className="h-4 w-4 mr-2" />
                Edit
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
}