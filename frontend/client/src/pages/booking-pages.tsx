import { useState, useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import QRCode from 'qrcode';
import DashboardLayout from '@/components/DashboardLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Calendar,
  Clock,
  Users,
  Globe,
  Share2,
  Palette,
  Search,
  Plus,
  Edit,
  Trash2,
  Copy,
  ExternalLink,
  MapPin,
  User,
  Settings,
  BarChart3,
  TrendingUp,
  Eye,
  CheckCircle,
  AlertCircle,
  Star,
  Zap,
  Filter,
  Download,
  QrCode,
  Phone,
  Mail,
  Building2,
  ArrowRight,
  ArrowLeft,
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { apiRequest } from '@/lib/queryClient';

interface Service {
  id: string;
  name: string;
  description: string;
  duration: number;
  price: number;
}

interface Product {
  id: string;
  name: string;
  quantity: number;
  price: number;
  description?: string;
  category?: string;
  sku?: string;
  stock?: number;
}

interface BookingSession {
  id: string;
  title: string;
  description: string;
  duration: number; // in minutes
  price: number; // in cents
  category: string;
  color: string;
  isActive: boolean;
  bookingType: 'individual' | 'group';
  maxParticipants?: number;
  location: 'office' | 'client-location';
  requirements?: string;
  tags: string[];
  createdAt: string;
  assignedStaff: string[];
  selectedServices: Service[];
  selectedProducts: Product[];
  availability: {
    days: string[];
    startTime: string;
    endTime: string;
  };
}

interface Booking {
  id: string;
  sessionId: string;
  sessionTitle: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  bookedDate: string;
  bookedTime: string;
  status: 'confirmed' | 'pending' | 'cancelled' | 'completed';
  notes?: string;
  amount: number;
  paymentStatus: 'paid' | 'pending' | 'refunded';
  createdAt: string;
  assignedStaff?: string;
}

interface Staff {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: string;
  avatar?: string;
  specializations: string[];
  availability: {
    days: string[];
    startTime: string;
    endTime: string;
  };
  isActive: boolean;
}

const SESSION_CATEGORIES = [
  { value: 'consultation', label: 'Consultation', icon: User, color: 'blue' },
  { value: 'spa-service', label: 'Spa Service', icon: Star, color: 'pink' },
  { value: 'beauty-treatment', label: 'Beauty Treatment', icon: Palette, color: 'purple' },
  { value: 'massage', label: 'Massage Therapy', icon: Zap, color: 'green' },
  { value: 'wellness', label: 'Wellness Session', icon: CheckCircle, color: 'teal' },
  { value: 'skincare', label: 'Skincare Treatment', icon: Star, color: 'amber' },
  { value: 'hair-service', label: 'Hair Service', icon: Palette, color: 'red' },
  { value: 'fitness', label: 'Fitness Session', icon: TrendingUp, color: 'orange' },
];

const STAFF_ROLES = [
  { value: 'therapist', label: 'Therapist' },
  { value: 'consultant', label: 'Consultant' },
  { value: 'specialist', label: 'Specialist' },
  { value: 'trainer', label: 'Trainer' },
  { value: 'beautician', label: 'Beautician' },
  { value: 'masseuse', label: 'Masseuse' },
];

const WEEK_DAYS = [
  'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'
];

const AUTO_ASSIGN_HOST_VALUE = 'auto-assign-host';
const NO_BOOKING_STAFF_VALUE = 'no-booking-staff';

export default function BookingPagesPage() {
  const { toast } = useToast();
  const { selectedWorkspace } = useWorkspace();
  
  // State management
  const [activeTab, setActiveTab] = useState('sessions');
  const [sessions, setSessions] = useState<BookingSession[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  
  // Dialog states
  const [isSessionDialogOpen, setIsSessionDialogOpen] = useState(false);
  const [isStaffDialogOpen, setIsStaffDialogOpen] = useState(false);
  const [isBookingDialogOpen, setIsBookingDialogOpen] = useState(false);
  const [isQRCodeDialogOpen, setIsQRCodeDialogOpen] = useState(false);
  const [qrCodeValue, setQrCodeValue] = useState('');
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState('');
  const [selectedSessionForQR, setSelectedSessionForQR] = useState<BookingSession | null>(null);
  const qrImageRef = useRef<string>('');
  const [editingSession, setEditingSession] = useState<BookingSession | null>(null);
  const [editingStaff, setEditingStaff] = useState<Staff | null>(null);
  
  // Available services and products from storage
  const [availableServices, setAvailableServices] = useState<Service[]>([]);
  const [availableProducts, setAvailableProducts] = useState<Product[]>([]);
  
  // Form states
  const [sessionForm, setSessionForm] = useState({
    title: '',
    description: '',
    duration: 60,
    price: 0,
    category: 'consultation',
    color: '#3B82F6',
    isActive: true,
    bookingType: 'individual' as 'individual' | 'group',
    maxParticipants: 1,
    location: 'office' as 'office' | 'client-location',
    requirements: '',
    tags: [] as string[],
    assignedStaff: [] as string[],
    selectedServices: [] as Service[],
    selectedProducts: [] as Product[],
    availability: {
      days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
      startTime: '09:00',
      endTime: '17:00',
    },
  });

  const [staffForm, setStaffForm] = useState({
    name: '',
    email: '',
    phone: '',
    role: 'therapist',
    specializations: [] as string[],
    availability: {
      days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
      startTime: '09:00',
      endTime: '17:00',
    },
    isActive: true,
  });

  const [bookingForm, setBookingForm] = useState({
    sessionId: '',
    customerName: '',
    customerEmail: '',
    customerPhone: '',
    bookedDate: new Date().toISOString().split('T')[0],
    bookedTime: '10:00',
    notes: '',
    assignedStaff: '',
  });

  // Storage keys
  const storageKeyBookingSessions = selectedWorkspace 
    ? `zervos_booking_sessions_${selectedWorkspace.id}`
    : 'zervos_booking_sessions';
  const storageKeyBookings = selectedWorkspace 
    ? `zervos_bookings_${selectedWorkspace.id}`
    : 'zervos_bookings';
  const storageKeyBookingStaff = selectedWorkspace 
    ? `zervos_booking_staff_${selectedWorkspace.id}`
    : 'zervos_booking_staff';

  // Load data
  useEffect(() => {
    loadData();
  }, [selectedWorkspace]);

  // Generate QR code when dialog opens
  useEffect(() => {
    if (isQRCodeDialogOpen && qrCodeValue) {
      console.log('🎲 Generating QR code for:', qrCodeValue);
      QRCode.toDataURL(qrCodeValue, {
        errorCorrectionLevel: 'H',
        margin: 1,
        width: 200,
        color: {
          dark: '#000000',
          light: '#FFFFFF',
        },
      } as any)
        .then((url) => {
          console.log('✅ QR code generated successfully');
          qrImageRef.current = url;
          setQrCodeDataUrl(url);
        })
        .catch((err) => {
          console.error('❌ Error generating QR code:', err);
        });
    } else {
      setQrCodeDataUrl('');
    }
  }, [isQRCodeDialogOpen, qrCodeValue]);

  const loadData = async () => {
    if (!selectedWorkspace?.id) {
      console.log('⏳ No workspace selected, skipping booking sessions load');
      return;
    }

    try {
      // Load sessions from API
      console.log('📅 Fetching booking sessions from API for workspace:', selectedWorkspace.id);
      const response = await apiRequest('GET', `/api/booking-sessions?workspace_id=${selectedWorkspace.id}`);
      const data = await response.json();
      console.log('✅ Loaded booking sessions from API:', data);
      
      // Transform API data to match frontend interface
      const transformedSessions = await Promise.all(data.map(async (session: any) => {
        // Fetch staff assignments for this session
        let assignedStaffIds: string[] = [];
        try {
          const staffResponse = await apiRequest('GET', `/api/booking-sessions/${session.id}/staff`);
          const staffData = await staffResponse.json();
          assignedStaffIds = staffData.map((s: any) => s.staff_id);
          console.log('👥 Loaded staff for session', session.id, ':', assignedStaffIds);
        } catch (error) {
          console.warn('⚠️ Could not load staff for session:', session.id, error);
        }

        return {
          id: session.id,
          title: session.title,
          description: session.description,
          duration: session.duration,
          price: session.price, // API stores in cents
          category: 'consultation', // Default category
          color: '#3B82F6', // Default color
          isActive: session.is_active,
          bookingType: 'individual' as 'individual' | 'group',
          maxParticipants: session.max_bookings_per_day || 1,
          location: 'office' as 'office' | 'client-location',
          requirements: '',
          tags: [],
          createdAt: session.created_at,
          assignedStaff: assignedStaffIds,
          selectedServices: [],
          selectedProducts: [],
          availability: session.availability_schedule || {
            days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
            startTime: '09:00',
            endTime: '17:00',
          },
        };
      }));
      
      setSessions(transformedSessions);
    } catch (error) {
      console.error('❌ Error loading booking sessions:', error);
      toast({
        title: 'Error',
        description: 'Failed to load booking sessions',
        variant: 'destructive',
      });
    }

    // Load bookings from API
    try {
      console.log('📋 Fetching bookings from API for workspace:', selectedWorkspace.id);
      const bookingsResponse = await apiRequest('GET', `/api/bookings?workspace_id=${selectedWorkspace.id}`);
      const bookingsData = await bookingsResponse.json();
      console.log('✅ Loaded bookings from API:', bookingsData);
      
      // Transform API data to match frontend interface
      const transformedBookings = bookingsData.map((booking: any) => {
        const session = sessions.find(s => s.id === booking.session_id);
        return {
          id: booking.id,
          sessionId: booking.session_id,
          sessionTitle: session?.title || 'Unknown Session',
          customerName: booking.customer_name,
          customerEmail: booking.customer_email,
          customerPhone: booking.customer_phone,
          bookedDate: booking.booking_date,
          bookedTime: booking.booking_time,
          status: booking.status,
          notes: booking.notes,
          amount: booking.amount,
          paymentStatus: booking.payment_status,
          createdAt: booking.created_at,
        };
      });
      setBookings(transformedBookings);
    } catch (error) {
      console.warn('⚠️ Could not load bookings from API:', error);
      // Fallback to localStorage if API fails
      const storedBookings = localStorage.getItem(storageKeyBookings);
      if (storedBookings) {
        setBookings(JSON.parse(storedBookings));
      }
    }

    // Load team members from API for staff assignment in booking sessions
    try {
      console.log('👥 Fetching team members from API for workspace:', selectedWorkspace.id);
      const teamMembersResponse = await apiRequest('GET', `/api/team-members?workspace_id=${selectedWorkspace.id}`);
      const teamMembersData = await teamMembersResponse.json();
      console.log('✅ Loaded team members from API:', teamMembersData);
      
      // Convert team members to Staff format
      const formattedStaff = teamMembersData.map((member: any) => ({
        id: member.id,
        name: member.name,
        email: member.email || '',
        phone: member.phone || '',
        role: member.role || '',
        avatar: member.avatar || '',
        specializations: [],
        availability: {
          days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
          startTime: '09:00',
          endTime: '17:00',
        },
        isActive: member.status === 'active',
      }));
      setStaff(formattedStaff);
    } catch (error) {
      console.warn('⚠️ Could not load team members from API:', error);
      // Fallback to localStorage if API fails
      const storedStaff = localStorage.getItem(storageKeyBookingStaff);
      if (storedStaff) {
        setStaff(JSON.parse(storedStaff));
      }
    }

    // Load services from API
    try {
      console.log('🔧 Fetching services from API for workspace:', selectedWorkspace.id);
      const servicesResponse = await apiRequest('GET', `/api/services?workspace_id=${selectedWorkspace.id}`);
      const servicesData = await servicesResponse.json();
      console.log('✅ Loaded services from API:', servicesData);
      
      // Convert to Service format
      const formattedServices = servicesData.map((s: any) => ({
        id: s.id,
        name: s.name,
        description: s.description || '',
        duration: s.duration || 30,
        price: s.price || 0, // Already in cents from database
      }));
      setAvailableServices(formattedServices);
    } catch (err) {
      console.warn('⚠️ Could not load services from API:', err);
      // Fallback to localStorage if API fails
      try {
        const workspaceId = selectedWorkspace?.id || localStorage.getItem('currentWorkspace') || 'default';
        let servicesKey = `zervos_services_${workspaceId}`;
        let storedServices = localStorage.getItem(servicesKey);
        
        if (!storedServices) {
          const allKeys = Object.keys(localStorage);
          const serviceKey = allKeys.find(key => key.startsWith('zervos_services_'));
          if (serviceKey) {
            storedServices = localStorage.getItem(serviceKey);
          }
        }
        
        if (storedServices) {
          const parsed = JSON.parse(storedServices);
          const servicesList = Array.isArray(parsed) ? parsed : [];
          const formattedServices = servicesList
            .filter((s: any) => s.isEnabled !== false)
            .map((s: any) => ({
              id: s.id,
              name: s.name,
              description: s.description || '',
              duration: parseInt(String(s.duration)) || 30,
              price: Math.round(parseFloat(String(s.price || s.offerPrice || '0')) * 100),
            }));
          console.log('✅ Loaded services from localStorage:', servicesKey, formattedServices);
          setAvailableServices(formattedServices);
        } else {
          setAvailableServices([]);
        }
      } catch (fallbackErr) {
        console.error('❌ Error loading services from fallback:', fallbackErr);
        setAvailableServices([]);
      }
    }

    // Load products from API
    try {
      console.log('📦 Fetching products from API for workspace:', selectedWorkspace.id);
      const productsResponse = await apiRequest('GET', `/api/products?workspace_id=${selectedWorkspace.id}`);
      const productsData = await productsResponse.json();
      console.log('✅ Loaded products from API:', productsData);
      
      // Convert to Product format and filter available ones (quantity > 0 and status active)
      const formattedProducts = productsData
        .filter((p: any) => p.quantity > 0 && p.status === 'active')
        .map((p: any) => ({
          id: p.id,
          name: p.name,
          quantity: p.quantity,
          price: p.price || 0, // Already in cents from database
          description: p.description || '',
          category: p.category || '',
        }));
      setAvailableProducts(formattedProducts);
    } catch (err) {
      console.warn('⚠️ Could not load products from API:', err);
      // Fallback to localStorage if API fails
      try {
        const workspaceId = selectedWorkspace?.id || localStorage.getItem('currentWorkspace') || 'default';
        let productsKey = `zervos_products_${workspaceId}`;
        let storedProducts = localStorage.getItem(productsKey);
        
        const allKeys = Object.keys(localStorage);
        const productKeys = allKeys.filter(key => key.startsWith('zervos_products_'));
        
        if (!storedProducts && productKeys.length > 0) {
          productsKey = productKeys[0];
          storedProducts = localStorage.getItem(productsKey);
        }
        
        if (storedProducts) {
          const parsed = JSON.parse(storedProducts);
          const productsList = Array.isArray(parsed) ? parsed : [];
          const formattedProducts = productsList
            .filter((p: any) => {
              const stock = parseInt(String(p.stock ?? '0'));
              const isEnabled = p.isEnabled !== false;
              return stock > 0 && isEnabled;
            })
            .map((p: any) => ({
              id: p.id,
              name: p.name,
              quantity: parseInt(String(p.stock ?? '0')),
              price: Math.round(parseFloat(String(p.price || '0')) * 100),
              description: p.description || '',
              category: p.category || '',
              sku: p.sku || '',
            }));
          console.log('✅ Loaded products from localStorage:', productsKey, formattedProducts);
          setAvailableProducts(formattedProducts);
        } else {
          setAvailableProducts([]);
        }
      } catch (fallbackErr) {
        console.error('❌ Error loading products from fallback:', fallbackErr);
        setAvailableProducts([]);
      }
    }
  };

  const saveSessions = (data: BookingSession[]) => {
    // No longer needed - API calls handle this
    setSessions(data);
  };

  const saveBookings = (data: Booking[]) => {
    // No longer saving to localStorage - bookings are saved to API
    setBookings(data);
  };

  const saveStaff = (data: Staff[]) => {
    localStorage.setItem(storageKeyBookingStaff, JSON.stringify(data));
    setStaff(data);
  };

  // Session CRUD
  const handleAddSession = async () => {
    if (!sessionForm.title || !sessionForm.description) {
      toast({
        title: 'Missing Information',
        description: 'Session title and description are required',
        variant: 'destructive',
      });
      return;
    }

    if (!selectedWorkspace?.id) {
      toast({
        title: 'Error',
        description: 'No workspace selected',
        variant: 'destructive',
      });
      return;
    }

    try {
      const sessionData = {
        workspace_id: selectedWorkspace.id,
        title: sessionForm.title,
        description: sessionForm.description,
        duration: sessionForm.duration,
        price: sessionForm.price * 100, // Convert to cents
        currency: 'INR',
        is_active: sessionForm.isActive,
        require_payment: false,
        require_approval: false,
        buffer_time: 0,
        availability_schedule: sessionForm.availability,
        custom_fields: [],
      };

      console.log('➕ Creating booking session:', sessionData);
      const response = await apiRequest('POST', '/api/booking-sessions', sessionData);
      const newSession = await response.json();
      console.log('✅ Booking session created:', newSession);

      // Assign staff if any selected
      if (sessionForm.assignedStaff && sessionForm.assignedStaff.length > 0) {
        console.log('👥 Assigning staff to session:', sessionForm.assignedStaff);
        for (let i = 0; i < sessionForm.assignedStaff.length; i++) {
          const staffId = sessionForm.assignedStaff[i];
          try {
            const staffAssignData = {
              staff_id: staffId,
              workspace_id: selectedWorkspace.id,
              is_primary: i === 0, // First staff is primary
              priority: i,
            };
            console.log('📤 Sending staff assignment:', staffAssignData, 'to /api/booking-sessions/' + newSession.id + '/staff');
            const staffResponse = await apiRequest('POST', `/api/booking-sessions/${newSession.id}/staff`, staffAssignData);
            const staffResult = await staffResponse.json();
            console.log('✅ Staff assigned successfully:', staffResult);
          } catch (staffError: any) {
            console.error('❌ Error assigning staff:', staffId, '- Error:', staffError?.message || staffError);
            toast({
              title: 'Warning',
              description: `Failed to assign staff member: ${staffError?.message || 'Unknown error'}`,
              variant: 'destructive',
            });
          }
        }
      } else {
        console.log('ℹ️ No staff selected for this session');
      }

      // Reload sessions from API
      await loadData();
      
      toast({ 
        title: 'Session Created', 
        description: `${sessionForm.title} added successfully` 
      });

      resetSessionForm();
      setIsSessionDialogOpen(false);
    } catch (error) {
      console.error('❌ Error creating booking session:', error);
      toast({
        title: 'Error',
        description: 'Failed to create booking session',
        variant: 'destructive',
      });
    }
  };

  const handleUpdateSession = async () => {
    if (!editingSession) return;

    try {
      const updateData = {
        title: sessionForm.title,
        description: sessionForm.description,
        duration: sessionForm.duration,
        price: sessionForm.price * 100, // Convert to cents
        currency: 'INR',
        is_active: sessionForm.isActive,
        require_payment: false,
        require_approval: false,
        buffer_time: 0,
        availability_schedule: sessionForm.availability,
        custom_fields: [],
      };

      console.log('✏️ Updating booking session:', editingSession.id, updateData);
      const response = await apiRequest('PUT', `/api/booking-sessions/${editingSession.id}`, updateData);
      const updatedSession = await response.json();
      console.log('✅ Booking session updated:', updatedSession);

      // Update staff assignments if changed
      if (editingSession && sessionForm.assignedStaff) {
        console.log('👥 Updating staff assignments for session:', editingSession.id);
        // First get current staff assignments
        try {
          const staffResponse = await apiRequest('GET', `/api/booking-sessions/${editingSession.id}/staff`);
          const currentStaff = await staffResponse.json();
          const currentStaffIds = currentStaff.map((s: any) => s.staff_id);
          console.log('📋 Current staff assigned:', currentStaffIds);

          // Remove staff that are no longer assigned
          for (const staffId of currentStaffIds) {
            if (!sessionForm.assignedStaff.includes(staffId)) {
              try {
                await apiRequest('DELETE', `/api/booking-sessions/${editingSession.id}/staff/${staffId}`);
                console.log('➖ Staff removed:', staffId);
              } catch (delError: any) {
                console.error('❌ Error removing staff:', staffId, delError?.message || delError);
              }
            }
          }

          // Add new staff assignments
          for (let i = 0; i < sessionForm.assignedStaff.length; i++) {
            const staffId = sessionForm.assignedStaff[i];
            if (!currentStaffIds.includes(staffId)) {
              try {
                const staffAssignData = {
                  staff_id: staffId,
                  workspace_id: selectedWorkspace?.id,
                  is_primary: i === 0,
                  priority: i,
                };
                console.log('📤 Adding staff:', staffAssignData);
                await apiRequest('POST', `/api/booking-sessions/${editingSession.id}/staff`, staffAssignData);
                console.log('✅ Staff assigned:', staffId);
              } catch (addError: any) {
                console.error('❌ Error adding staff:', staffId, addError?.message || addError);
              }
            }
          }
        } catch (error: any) {
          console.error('❌ Error updating staff assignments:', error?.message || error);
        }
      }

      // Reload sessions from API
      await loadData();

      toast({ 
        title: 'Session Updated', 
        description: 'Changes saved successfully' 
      });
      resetSessionForm();
      setIsSessionDialogOpen(false);
      setEditingSession(null);
    } catch (error) {
      console.error('❌ Error updating booking session:', error);
      toast({
        title: 'Error',
        description: 'Failed to update booking session',
        variant: 'destructive',
      });
    }
  };

  const handleDeleteSession = async (id: string) => {
    if (!confirm('Are you sure you want to delete this session?')) return;
    
    try {
      console.log('🗑️ Deleting booking session:', id);
      await apiRequest('DELETE', `/api/booking-sessions/${id}`);
      console.log('✅ Booking session deleted');

      // Reload sessions from API
      await loadData();

      toast({ 
        title: 'Session Deleted', 
        description: 'Session removed successfully' 
      });
    } catch (error) {
      console.error('❌ Error deleting booking session:', error);
      toast({
        title: 'Error',
        description: 'Failed to delete booking session',
        variant: 'destructive',
      });
    }
  };

  const openEditSession = async (session: BookingSession) => {
    setEditingSession(session);
    
    // Load staff assignments for this session
    let assignedStaffIds: string[] = [];
    try {
      const staffResponse = await apiRequest('GET', `/api/booking-sessions/${session.id}/staff`);
      const staffData = await staffResponse.json();
      assignedStaffIds = staffData.map((s: any) => s.staff_id);
      console.log('👥 Loaded staff for editing session:', assignedStaffIds);
    } catch (error) {
      console.warn('⚠️ Could not load staff for session:', session.id, error);
    }

    setSessionForm({
      ...session,
      price: session.price / 100, // Convert from cents
      selectedServices: session.selectedServices || [],
      selectedProducts: session.selectedProducts || [],
      assignedStaff: assignedStaffIds,
      maxParticipants: session.maxParticipants || 1,
    });
    setIsSessionDialogOpen(true);
  };

  const resetSessionForm = () => {
    setSessionForm({
      title: '',
      description: '',
      duration: 60,
      price: 0,
      category: 'consultation',
      color: '#3B82F6',
      isActive: true,
      bookingType: 'individual',
      maxParticipants: 1,
      location: 'office',
      requirements: '',
      tags: [],
      assignedStaff: [],
      selectedServices: [],
      selectedProducts: [],
      availability: {
        days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
        startTime: '09:00',
        endTime: '17:00',
      },
    });
  };

  // Staff CRUD
  const handleAddStaff = () => {
    if (!staffForm.name || !staffForm.email) {
      toast({
        title: 'Missing Information',
        description: 'Staff name and email are required',
        variant: 'destructive',
      });
      return;
    }

    const newStaff: Staff = {
      id: `staff-${Date.now()}`,
      ...staffForm,
      avatar: staffForm.name.split(' ').map(n => n[0]).join('').toUpperCase(),
    };

    saveStaff([newStaff, ...staff]);
    toast({ title: 'Staff Added', description: `${newStaff.name} added successfully` });
    resetStaffForm();
    setIsStaffDialogOpen(false);
  };

  const handleUpdateStaff = () => {
    if (!editingStaff) return;

    const updated = staff.map(s =>
      s.id === editingStaff.id ? { ...s, ...staffForm } : s
    );

    saveStaff(updated);
    toast({ title: 'Staff Updated', description: 'Changes saved successfully' });
    resetStaffForm();
    setIsStaffDialogOpen(false);
    setEditingStaff(null);
  };

  const handleDeleteStaff = (id: string) => {
    if (!confirm('Are you sure you want to remove this staff member?')) return;
    
    saveStaff(staff.filter(s => s.id !== id));
    toast({ title: 'Staff Removed', description: 'Staff member removed successfully' });
  };

  const openEditStaff = (staffMember: Staff) => {
    setEditingStaff(staffMember);
    setStaffForm({
      ...staffMember,
      phone: staffMember.phone || '',
    });
    setIsStaffDialogOpen(true);
  };

  const resetStaffForm = () => {
    setStaffForm({
      name: '',
      email: '',
      phone: '',
      role: 'therapist',
      specializations: [],
      availability: {
        days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
        startTime: '09:00',
        endTime: '17:00',
      },
      isActive: true,
    });
  };

  // Booking management
  const handleAddBooking = async () => {
    if (!bookingForm.sessionId || !bookingForm.customerName || !bookingForm.customerEmail) {
      toast({
        title: 'Missing Information',
        description: 'Session, customer name, and email are required',
        variant: 'destructive',
      });
      return;
    }

    const session = sessions.find(s => s.id === bookingForm.sessionId);
    if (!session) return;

    try {
      const bookingData = {
        workspace_id: selectedWorkspace?.id,
        session_id: bookingForm.sessionId,
        customer_name: bookingForm.customerName,
        customer_email: bookingForm.customerEmail,
        customer_phone: bookingForm.customerPhone || null,
        booking_date: bookingForm.bookedDate,
        booking_time: bookingForm.bookedTime,
        status: 'confirmed',
        payment_status: 'pending',
        amount: session.price,
        notes: bookingForm.notes || null,
      };

      console.log('📤 Creating booking:', bookingData);
      const response = await apiRequest('POST', '/api/bookings', bookingData);
      const newBookingData = await response.json();
      console.log('✅ Booking created:', newBookingData);

      const newBooking: Booking = {
        id: newBookingData.id,
        sessionId: newBookingData.session_id,
        sessionTitle: session.title,
        customerName: newBookingData.customer_name,
        customerEmail: newBookingData.customer_email,
        customerPhone: newBookingData.customer_phone,
        bookedDate: newBookingData.booking_date,
        bookedTime: newBookingData.booking_time,
        status: newBookingData.status,
        notes: newBookingData.notes,
        amount: newBookingData.amount,
        paymentStatus: newBookingData.payment_status,
        createdAt: newBookingData.created_at,
      };

      saveBookings([newBooking, ...bookings]);
      toast({ title: 'Booking Created', description: `Booking for ${newBooking.customerName} confirmed` });
      resetBookingForm();
      setIsBookingDialogOpen(false);
    } catch (error) {
      console.error('❌ Error creating booking:', error);
      toast({
        title: 'Error',
        description: 'Failed to create booking',
        variant: 'destructive',
      });
    }
  };

  const resetBookingForm = () => {
    setBookingForm({
      sessionId: '',
      customerName: '',
      customerEmail: '',
      customerPhone: '',
      bookedDate: new Date().toISOString().split('T')[0],
      bookedTime: '10:00',
      notes: '',
      assignedStaff: '',
    });
  };

  // Filtering and searching
  const filteredSessions = sessions.filter(session => {
    const matchesSearch = 
      session.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      session.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      session.tags.some(tag => tag.toLowerCase().includes(searchQuery.toLowerCase()));
    
    const matchesCategory = filterCategory === 'all' || session.category === filterCategory;
    const matchesStatus = filterStatus === 'all' || 
      (filterStatus === 'active' && session.isActive) ||
      (filterStatus === 'inactive' && !session.isActive);

    return matchesSearch && matchesCategory && matchesStatus;
  });

  const filteredBookings = bookings.filter(booking => {
    const matchesSearch = 
      booking.customerName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      booking.customerEmail.toLowerCase().includes(searchQuery.toLowerCase()) ||
      booking.sessionTitle.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesStatus = filterStatus === 'all' || booking.status === filterStatus;

    return matchesSearch && matchesStatus;
  });

  const filteredStaff = staff.filter(member => {
    const matchesSearch = 
      member.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      member.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      member.role.toLowerCase().includes(searchQuery.toLowerCase()) ||
      member.specializations.some(spec => spec.toLowerCase().includes(searchQuery.toLowerCase()));
    
    const matchesStatus = filterStatus === 'all' || 
      (filterStatus === 'active' && member.isActive) ||
      (filterStatus === 'inactive' && !member.isActive);

    return matchesSearch && matchesStatus;
  });

  // Analytics
  const totalRevenue = bookings
    .filter(b => b.status === 'completed' && b.paymentStatus === 'paid')
    .reduce((sum, b) => sum + b.amount, 0);
  
  const pendingBookings = bookings.filter(b => b.status === 'pending').length;
  const confirmedBookings = bookings.filter(b => b.status === 'confirmed').length;
  const completedBookings = bookings.filter(b => b.status === 'completed').length;

  const formatPrice = (cents: number) => `₹${(cents / 100).toFixed(2)}`;

  const getStatusBadge = (status: string | boolean, type: 'session' | 'booking' | 'staff' = 'session') => {
    if (type === 'session' || type === 'staff') {
      return status === 'active' || status === true ? 
        <Badge className="bg-green-100 text-green-700 border-green-300">Active</Badge> :
        <Badge className="bg-red-100 text-red-700 border-red-300">Inactive</Badge>;
    }

    switch (status) {
      case 'confirmed':
        return <Badge className="bg-blue-100 text-blue-700 border-blue-300">Confirmed</Badge>;
      case 'pending':
        return <Badge className="bg-yellow-100 text-yellow-700 border-yellow-300">Pending</Badge>;
      case 'completed':
        return <Badge className="bg-green-100 text-green-700 border-green-300">Completed</Badge>;
      case 'cancelled':
        return <Badge className="bg-red-100 text-red-700 border-red-300">Cancelled</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const getCategoryInfo = (category: string) => {
    return SESSION_CATEGORIES.find(c => c.value === category) || SESSION_CATEGORIES[0];
  };

  const copyBookingLink = (sessionId: string) => {
    // Find the session
    const session = sessions.find(s => s.id === sessionId);
    if (!session) {
      toast({ title: 'Error', description: 'Session not found', variant: 'destructive' });
      return;
    }

    // Generate session-specific link with services, products, and staff
    // Format: /booking/{sessionId}?services=[serviceIds]&products=[productIds]&staff=[staffIds]
    const serviceIds = session.selectedServices?.map(s => s.id).join(',') || '';
    const productIds = session.selectedProducts?.map(p => p.id).join(',') || '';
    const staffIds = session.assignedStaff?.join(',') || '';
    
    const params = new URLSearchParams();
    if (serviceIds) params.append('services', serviceIds);
    if (productIds) params.append('products', productIds);
    if (staffIds) params.append('staff', staffIds);
    
    const queryString = params.toString();
    const link = queryString 
      ? `${window.location.origin}/booking/${sessionId}?${queryString}`
      : `${window.location.origin}/booking/${sessionId}`;
    
    navigator.clipboard.writeText(link);
    toast({ 
      title: '✅ Link Copied', 
      description: `Session link with ${session.selectedServices?.length || 0} services, ${session.selectedProducts?.length || 0} products, and ${session.assignedStaff?.length || 0} staff copied to clipboard` 
    });
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div>
            <h1 className="text-3xl font-bold text-slate-900">Booking Management</h1>
            <p className="text-slate-600 mt-1">Manage sessions, bookings, and staff schedules</p>
          </div>
          <div className="flex gap-2">
            <Button 
              variant="outline" 
              className="gap-2"
              onClick={() => {
                // Public booking link - not connected to any specific session
                const publicUrl = `${window.location.origin}/booking`;
                setSelectedSessionForQR(null); // Clear any session selection for public booking QR
                setQrCodeValue(publicUrl);
                setIsQRCodeDialogOpen(true);
              }}
            >
              <QrCode className="h-4 w-4" />
              QR Code
            </Button>
            <Button variant="outline" className="gap-2">
              <Download className="h-4 w-4" />
              Export
            </Button>
            <Button 
              onClick={() => {
                setActiveTab('sessions');
                resetSessionForm();
                setIsSessionDialogOpen(true);
              }}
              className="bg-gradient-to-r from-brand-500 to-purple-600"
            >
              <Plus className="h-4 w-4 mr-2" />
              New Session
            </Button>
          </div>
        </motion.div>

        {/* Analytics Cards */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
          >
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
                <BarChart3 className="h-4 w-4 text-green-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-green-600">{formatPrice(totalRevenue)}</div>
                <p className="text-xs text-slate-500 mt-1">From completed bookings</p>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
          >
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Active Sessions</CardTitle>
                <Calendar className="h-4 w-4 text-blue-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-blue-600">{sessions.filter(s => s.isActive).length}</div>
                <p className="text-xs text-slate-500 mt-1">Available for booking</p>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
          >
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Confirmed Bookings</CardTitle>
                <CheckCircle className="h-4 w-4 text-purple-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-purple-600">{confirmedBookings}</div>
                <p className="text-xs text-slate-500 mt-1">Ready to proceed</p>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
          >
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Active Staff</CardTitle>
                <Users className="h-4 w-4 text-amber-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-amber-600">{staff.filter(s => s.isActive).length}</div>
                <p className="text-xs text-slate-500 mt-1">Available for assignments</p>
              </CardContent>
            </Card>
          </motion.div>
        </div>

        {/* Main Content Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <TabsList className="grid w-full max-w-2xl grid-cols-4">
            <TabsTrigger value="sessions">Sessions</TabsTrigger>
            <TabsTrigger value="bookings">Bookings</TabsTrigger>
            <TabsTrigger value="staff">Staff</TabsTrigger>
            <TabsTrigger value="analytics">Analytics</TabsTrigger>
          </TabsList>

          {/* Sessions Tab */}
          <TabsContent value="sessions" className="space-y-4">
            {/* Filters */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-1 items-center gap-2">
                  <Search className="h-4 w-4 text-slate-400" />
                  <Input
                    placeholder="Search sessions..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="flex-1"
                  />
                </div>
                <div className="flex gap-2">
                  <Select value={filterCategory} onValueChange={setFilterCategory}>
                    <SelectTrigger className="w-[180px]">
                      <Filter className="mr-2 h-4 w-4" />
                      <SelectValue placeholder="Category" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Categories</SelectItem>
                      {SESSION_CATEGORIES.map(cat => (
                        <SelectItem key={cat.value} value={cat.value}>{cat.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <Select value={filterStatus} onValueChange={setFilterStatus}>
                    <SelectTrigger className="w-[140px]">
                      <SelectValue placeholder="Status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Status</SelectItem>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="inactive">Inactive</SelectItem>
                    </SelectContent>
                  </Select>

                  <Button
                    onClick={() => {
                      resetSessionForm();
                      setIsSessionDialogOpen(true);
                    }}
                    className="bg-gradient-to-r from-brand-500 to-purple-600"
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Add Session
                  </Button>
                </div>
              </div>
            </motion.div>

            {/* Sessions Grid */}
            {filteredSessions.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-12 text-center shadow-sm">
                <Calendar className="mx-auto h-12 w-12 text-slate-300" />
                <h3 className="mt-4 text-lg font-semibold text-slate-900">No sessions found</h3>
                <p className="mt-2 text-sm text-slate-600">
                  {sessions.length === 0
                    ? 'Create your first booking session'
                    : 'Try adjusting your search or filters'}
                </p>
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                <AnimatePresence>
                  {filteredSessions.map((session, index) => {
                    const categoryInfo = getCategoryInfo(session.category);
                    const Icon = categoryInfo.icon;
                    
                    return (
                      <motion.div
                        key={session.id}
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.9 }}
                        transition={{ delay: index * 0.05 }}
                        className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm hover:shadow-md transition-shadow"
                      >
                        <div className="flex items-start justify-between mb-4">
                          <div className="flex items-center gap-3">
                            <div className="h-12 w-12 rounded-lg bg-gradient-to-br from-brand-100 to-purple-100 flex items-center justify-center">
                              <Icon className="h-6 w-6 text-brand-600" />
                            </div>
                            <div>
                              <h3 className="font-semibold text-slate-900">{session.title}</h3>
                              <p className="text-xs text-slate-500">{categoryInfo.label}</p>
                            </div>
                          </div>
                          {getStatusBadge(session.isActive, 'session')}
                        </div>

                        <div className="space-y-2 mb-4">
                          <p className="text-sm text-slate-600 line-clamp-2">{session.description}</p>
                          <div className="flex items-center gap-4 text-sm text-slate-600">
                            <div className="flex items-center gap-1">
                              <Clock className="h-4 w-4" />
                              <span>{session.duration} min</span>
                            </div>
                            <div className="flex items-center gap-1">
                              <span className="font-semibold text-green-600">{formatPrice(session.price)}</span>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 text-sm text-slate-600">
                            <MapPin className="h-4 w-4" />
                            <span className="capitalize">{session.location.replace('-', ' ')}</span>
                          </div>
                          {session.tags.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-2">
                              {session.tags.slice(0, 3).map(tag => (
                                <Badge key={tag} variant="outline" className="text-xs">{tag}</Badge>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="flex gap-2 pt-4 border-t">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => copyBookingLink(session.id)}
                            className="flex-1"
                          >
                            <Copy className="h-4 w-4 mr-1" />
                            Copy Link
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setSelectedSessionForQR(session);
                              // Generate session-specific URL with services, products, and staff
                              const serviceIds = session.selectedServices?.map(s => s.id).join(',') || '';
                              const productIds = session.selectedProducts?.map(p => p.id).join(',') || '';
                              const staffIds = session.assignedStaff?.join(',') || '';
                              
                              const params = new URLSearchParams();
                              if (serviceIds) params.append('services', serviceIds);
                              if (productIds) params.append('products', productIds);
                              if (staffIds) params.append('staff', staffIds);
                              
                              const queryString = params.toString();
                              const publicUrl = queryString 
                                ? `${window.location.origin}/booking/${session.id}?${queryString}`
                                : `${window.location.origin}/booking/${session.id}`;
                              
                              setQrCodeValue(publicUrl);
                              setIsQRCodeDialogOpen(true);
                            }}
                            title="Generate QR Code"
                          >
                            <QrCode className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openEditSession(session)}
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleDeleteSession(session.id)}
                            className="text-red-600 hover:text-red-700"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              </div>
            )}
          </TabsContent>

          {/* Bookings Tab */}
          <TabsContent value="bookings" className="space-y-4">
            {/* Filters */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-1 items-center gap-2">
                  <Search className="h-4 w-4 text-slate-400" />
                  <Input
                    placeholder="Search bookings..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="flex-1"
                  />
                </div>
                <div className="flex gap-2">
                  <Select value={filterStatus} onValueChange={setFilterStatus}>
                    <SelectTrigger className="w-[140px]">
                      <SelectValue placeholder="Status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Status</SelectItem>
                      <SelectItem value="confirmed">Confirmed</SelectItem>
                      <SelectItem value="pending">Pending</SelectItem>
                      <SelectItem value="completed">Completed</SelectItem>
                      <SelectItem value="cancelled">Cancelled</SelectItem>
                    </SelectContent>
                  </Select>

                  <Button
                    onClick={() => {
                      resetBookingForm();
                      setIsBookingDialogOpen(true);
                    }}
                    className="bg-gradient-to-r from-brand-500 to-purple-600"
                    disabled={sessions.length === 0}
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    New Booking
                  </Button>
                </div>
              </div>
            </motion.div>

            {/* Bookings Table */}
            {filteredBookings.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-12 text-center shadow-sm">
                <Calendar className="mx-auto h-12 w-12 text-slate-300" />
                <h3 className="mt-4 text-lg font-semibold text-slate-900">No bookings found</h3>
                <p className="mt-2 text-sm text-slate-600">
                  {bookings.length === 0
                    ? 'Start accepting bookings from customers'
                    : 'Try adjusting your search or filters'}
                </p>
              </div>
            ) : (
              <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-slate-50 border-b">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-medium text-slate-600 uppercase">Customer</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-slate-600 uppercase">Session</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-slate-600 uppercase">Date & Time</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-slate-600 uppercase">Amount</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-slate-600 uppercase">Status</th>
                        <th className="px-6 py-3 text-right text-xs font-medium text-slate-600 uppercase">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {filteredBookings.map((booking) => (
                        <tr key={booking.id} className="hover:bg-slate-50">
                          <td className="px-6 py-4">
                            <div>
                              <div className="text-sm font-medium text-slate-900">{booking.customerName}</div>
                              <div className="text-sm text-slate-500">{booking.customerEmail}</div>
                            </div>
                          </td>
                          <td className="px-6 py-4 text-sm text-slate-600">{booking.sessionTitle}</td>
                          <td className="px-6 py-4 text-sm text-slate-600">
                            {new Date(booking.bookedDate).toLocaleDateString()} at {booking.bookedTime}
                          </td>
                          <td className="px-6 py-4 text-sm font-semibold text-green-600">
                            {formatPrice(booking.amount)}
                          </td>
                          <td className="px-6 py-4">{getStatusBadge(booking.status, 'booking')}</td>
                          <td className="px-6 py-4 text-right">
                            <div className="flex justify-end gap-2">
                              <Button variant="ghost" size="sm">
                                <Eye className="h-4 w-4" />
                              </Button>
                              <Button variant="ghost" size="sm">
                                <Edit className="h-4 w-4" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </TabsContent>

          {/* Staff Tab */}
          <TabsContent value="staff" className="space-y-4">
            {/* Staff Management Redirect */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-xl border border-blue-200 bg-blue-50 p-8 text-center shadow-sm"
            >
              <Users className="mx-auto h-12 w-12 text-blue-500 mb-4" />
              <h3 className="text-lg font-semibold text-slate-900 mb-2">Staff Management</h3>
              <p className="text-sm text-slate-600 mb-4">
                Staff members are now managed through the Team Members page. All team members are automatically available when creating booking sessions.
              </p>
              <p className="text-sm text-slate-600 mb-6">
                To add, edit, or manage staff members, go to the <strong>Team Members</strong> section.
              </p>
              <div className="flex gap-2 justify-center">
                <Button 
                  variant="outline"
                  onClick={() => window.location.hash = '#/team-members'}
                >
                  Go to Team Members
                </Button>
              </div>
            </motion.div>
            
            {/* Current Staff List from Team Members */}
            {staff.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <h3 className="font-semibold text-slate-900 mb-4">Available Team Members</h3>
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  <AnimatePresence>
                    {staff.filter(s => s.isActive).map((member, index) => (
                      <motion.div
                        key={member.id}
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.9 }}
                        transition={{ delay: index * 0.05 }}
                        className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm hover:shadow-md transition-shadow"
                      >
                        <div className="flex items-start justify-between mb-3">
                          <div className="flex items-center gap-3">
                            <div className="h-10 w-10 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white font-bold text-sm">
                              {member.avatar || member.name.slice(0, 2).toUpperCase()}
                            </div>
                            <div>
                              <h4 className="font-semibold text-slate-900 text-sm">{member.name}</h4>
                              <p className="text-xs text-slate-500 capitalize">{member.role}</p>
                            </div>
                          </div>
                        </div>

                        <div className="space-y-1 text-xs text-slate-600">
                          {member.email && (
                            <div className="flex items-center gap-2">
                              <Mail className="h-3 w-3" />
                              <span className="truncate">{member.email}</span>
                            </div>
                          )}
                          {member.phone && (
                            <div className="flex items-center gap-2">
                              <Phone className="h-3 w-3" />
                              <span>{member.phone}</span>
                            </div>
                          )}
                        </div>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              </motion.div>
            )}
          </TabsContent>

          {/* Analytics Tab */}
          <TabsContent value="analytics" className="space-y-4">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="grid gap-4 md:grid-cols-2"
            >
              {/* Booking Status Distribution */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <BarChart3 className="h-5 w-5" />
                    Booking Status
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex justify-between items-center">
                    <span className="text-sm">Confirmed</span>
                    <span className="text-sm font-bold">{confirmedBookings}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm">Pending</span>
                    <span className="text-sm font-bold">{pendingBookings}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm">Completed</span>
                    <span className="text-sm font-bold">{completedBookings}</span>
                  </div>
                </CardContent>
              </Card>

              {/* Revenue Overview */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <TrendingUp className="h-5 w-5" />
                    Revenue Overview
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex justify-between items-center">
                    <span className="text-sm">Total Revenue</span>
                    <span className="text-sm font-bold text-green-600">{formatPrice(totalRevenue)}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm">Average Session Price</span>
                    <span className="text-sm font-bold">
                      {sessions.length > 0 
                        ? formatPrice(sessions.reduce((sum, s) => sum + s.price, 0) / sessions.length)
                        : '₹0.00'
                      }
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm">Pending Payments</span>
                    <span className="text-sm font-bold text-amber-600">
                      {formatPrice(bookings
                        .filter(b => b.paymentStatus === 'pending')
                        .reduce((sum, b) => sum + b.amount, 0)
                      )}
                    </span>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          </TabsContent>
        </Tabs>

        {/* Session Dialog */}
        <Dialog open={isSessionDialogOpen} onOpenChange={(open) => {
          if (!open) {
            setIsSessionDialogOpen(false);
            setEditingSession(null);
          }
        }}>
          <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editingSession ? 'Edit Session' : 'Create New Session'}</DialogTitle>
              <DialogDescription className="text-sm text-slate-500">
                Provide core information, pricing, and availability for this in-person or hybrid service.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="title">Session Title *</Label>
                  <Input
                    id="title"
                    value={sessionForm.title}
                    onChange={(e) => setSessionForm({ ...sessionForm, title: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="category">Category *</Label>
                  <Select value={sessionForm.category} onValueChange={(value) => setSessionForm({ ...sessionForm, category: value })}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select category" />
                    </SelectTrigger>
                    <SelectContent>
                      {SESSION_CATEGORIES.map(cat => (
                        <SelectItem key={cat.value} value={cat.value}>{cat.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <Label htmlFor="description">Description *</Label>
                <Textarea
                  id="description"
                  value={sessionForm.description}
                  onChange={(e) => setSessionForm({ ...sessionForm, description: e.target.value })}
                  rows={3}
                />
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <Label htmlFor="duration">Duration (minutes)</Label>
                  <Input
                    id="duration"
                    type="number"
                    value={sessionForm.duration}
                    onChange={(e) => setSessionForm({ ...sessionForm, duration: parseInt(e.target.value) || 60 })}
                  />
                </div>
                <div>
                  <Label htmlFor="price">Price (₹)</Label>
                  <Input
                    id="price"
                    type="number"
                    step="0.01"
                    value={sessionForm.price}
                    onChange={(e) => setSessionForm({ ...sessionForm, price: parseFloat(e.target.value) || 0 })}
                  />
                </div>
                <div>
                  <Label htmlFor="bookingType">Booking Type</Label>
                  <Select value={sessionForm.bookingType} onValueChange={(value: 'individual' | 'group') => setSessionForm({ ...sessionForm, bookingType: value })}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="individual">Individual</SelectItem>
                      <SelectItem value="group">Group</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {sessionForm.bookingType === 'group' && (
                <div>
                  <Label htmlFor="maxParticipants">Max Participants</Label>
                  <Input
                    id="maxParticipants"
                    type="number"
                    value={sessionForm.maxParticipants}
                    onChange={(e) => setSessionForm({ ...sessionForm, maxParticipants: parseInt(e.target.value) || 1 })}
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="location">Location</Label>
                  <Select value={sessionForm.location} onValueChange={(value: 'office' | 'client-location') => setSessionForm({ ...sessionForm, location: value })}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="office">Office</SelectItem>
                      <SelectItem value="client-location">Client Location</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="isActive">Status</Label>
                  <Select value={sessionForm.isActive ? 'active' : 'inactive'} onValueChange={(value) => setSessionForm({ ...sessionForm, isActive: value === 'active' })}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="inactive">Inactive</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <Label htmlFor="requirements">Requirements</Label>
                <Textarea
                  id="requirements"
                  value={sessionForm.requirements}
                  onChange={(e) => setSessionForm({ ...sessionForm, requirements: e.target.value })}
                  rows={2}
                  placeholder="Any special requirements or preparations needed..."
                />
              </div>

              {/* Services Selection */}
              <div>
                <Label>Services Included</Label>
                <p className="text-sm text-slate-600 mb-2">Select services offered in this session</p>
                {availableServices.length === 0 ? (
                  <div className="border border-slate-200 rounded-lg p-4 bg-slate-50 text-center">
                    <p className="text-sm text-slate-500">No services available. Please create services in Items first.</p>
                  </div>
                ) : (
                  <div className="space-y-2 max-h-48 overflow-y-auto border border-slate-200 rounded-lg p-2">
                    {availableServices.map(service => (
                      <div key={service.id} className="flex items-center gap-2 p-2 hover:bg-slate-100 rounded">
                        <input
                          type="checkbox"
                          id={`service-${service.id}`}
                          checked={sessionForm.selectedServices && sessionForm.selectedServices.some(s => s.id === service.id)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSessionForm({
                                ...sessionForm,
                                selectedServices: [...(sessionForm.selectedServices || []), service]
                              });
                            } else {
                              setSessionForm({
                                ...sessionForm,
                                selectedServices: (sessionForm.selectedServices || []).filter(s => s.id !== service.id)
                              });
                            }
                          }}
                          className="w-4 h-4 cursor-pointer"
                        />
                        <label htmlFor={`service-${service.id}`} className="flex-1 cursor-pointer text-sm">
                          <div className="font-medium">{service.name}</div>
                          <div className="text-xs text-slate-500">{service.description} • {service.duration} min • ₹{service.price/100}</div>
                        </label>
                      </div>
                    ))}
                  </div>
                )}
                {sessionForm.selectedServices && sessionForm.selectedServices.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {sessionForm.selectedServices.map(service => (
                      <Badge key={service.id} variant="secondary" className="cursor-pointer" onClick={() => 
                        setSessionForm({
                          ...sessionForm,
                          selectedServices: sessionForm.selectedServices.filter(s => s.id !== service.id)
                        })
                      }>
                        {service.name} ×
                      </Badge>
                    ))}
                  </div>
                )}
              </div>

              {/* Products Selection */}
              <div>
                <Label>Products Available</Label>
                <p className="text-sm text-slate-600 mb-2">Select products that can be purchased with this session</p>
                {availableProducts.length === 0 ? (
                  <div className="border border-slate-200 rounded-lg p-4 bg-slate-50 text-center">
                    <p className="text-sm text-slate-500">No products available. Please create products in Items first.</p>
                  </div>
                ) : (
                  <div className="space-y-2 max-h-48 overflow-y-auto border border-slate-200 rounded-lg p-2">
                    {availableProducts.map(product => (
                      <div key={product.id} className="flex items-center gap-2 p-2 hover:bg-slate-100 rounded transition-colors">
                        <input
                          type="checkbox"
                          id={`product-${product.id}`}
                          checked={sessionForm.selectedProducts && sessionForm.selectedProducts.some(p => p.id === product.id)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSessionForm({
                                ...sessionForm,
                                selectedProducts: [...(sessionForm.selectedProducts || []), product]
                              });
                            } else {
                              setSessionForm({
                                ...sessionForm,
                                selectedProducts: (sessionForm.selectedProducts || []).filter(p => p.id !== product.id)
                              });
                            }
                          }}
                          className="w-4 h-4 cursor-pointer"
                        />
                        <label htmlFor={`product-${product.id}`} className="flex-1 cursor-pointer text-sm">
                          <div className="font-medium">{product.name}</div>
                          <div className="text-xs text-slate-500">
                            Price: ₹{product.price/100} 
                            {product.category && ` • Category: ${product.category}`}
                            {product.stock !== undefined && ` • Stock: ${product.stock}`}
                          </div>
                          {product.description && <div className="text-xs text-slate-400 mt-0.5">{product.description}</div>}
                        </label>
                      </div>
                    ))}
                  </div>
                )}
                {sessionForm.selectedProducts && sessionForm.selectedProducts.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {sessionForm.selectedProducts.map(product => (
                      <Badge key={product.id} variant="secondary" className="cursor-pointer" onClick={() => 
                        setSessionForm({
                          ...sessionForm,
                          selectedProducts: sessionForm.selectedProducts.filter(p => p.id !== product.id)
                        })
                      }>
                        {product.name} ×
                      </Badge>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <Label>Availability</Label>
                <div className="grid grid-cols-3 gap-4 mt-2">
                  <div>
                    <Label htmlFor="startTime" className="text-sm">Start Time</Label>
                    <Input
                      id="startTime"
                      type="time"
                      value={sessionForm.availability.startTime}
                      onChange={(e) => setSessionForm({ 
                        ...sessionForm, 
                        availability: { ...sessionForm.availability, startTime: e.target.value }
                      })}
                    />
                  </div>
                  <div>
                    <Label htmlFor="endTime" className="text-sm">End Time</Label>
                    <Input
                      id="endTime"
                      type="time"
                      value={sessionForm.availability.endTime}
                      onChange={(e) => setSessionForm({ 
                        ...sessionForm, 
                        availability: { ...sessionForm.availability, endTime: e.target.value }
                      })}
                    />
                  </div>
                  <div>
                    <Label className="text-sm">Working Days</Label>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {WEEK_DAYS.map(day => (
                        <button
                          key={day}
                          type="button"
                          onClick={() => {
                            const days = sessionForm.availability.days.includes(day)
                              ? sessionForm.availability.days.filter(d => d !== day)
                              : [...sessionForm.availability.days, day];
                            setSessionForm({ 
                              ...sessionForm, 
                              availability: { ...sessionForm.availability, days }
                            });
                          }}
                          className={`px-2 py-1 text-xs rounded border ${
                            sessionForm.availability.days.includes(day)
                              ? 'bg-brand-100 text-brand-700 border-brand-300'
                              : 'bg-gray-100 text-gray-600 border-gray-300'
                          }`}
                        >
                          {day.slice(0, 3)}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Staff Assignment */}
              <div>
                <Label>Assign Staff</Label>
                <p className="text-sm text-slate-600 mb-2">Select team members who will handle this session</p>
                {staff.length === 0 ? (
                  <div className="border border-slate-200 rounded-lg p-4 bg-slate-50 text-center">
                    <p className="text-sm text-slate-500">No team members available. Please add team members in the <strong>Team Members</strong> section first.</p>
                  </div>
                ) : (
                  <div className="space-y-2 max-h-48 overflow-y-auto border border-slate-200 rounded-lg p-2">
                    {staff.filter(s => s.isActive).map(member => (
                      <div key={member.id} className="flex items-center gap-2 p-2 hover:bg-slate-100 rounded">
                        <input
                          type="checkbox"
                          id={`staff-${member.id}`}
                          checked={sessionForm.assignedStaff?.includes(member.id) || false}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSessionForm({
                                ...sessionForm,
                                assignedStaff: [...(sessionForm.assignedStaff || []), member.id]
                              });
                            } else {
                              setSessionForm({
                                ...sessionForm,
                                assignedStaff: (sessionForm.assignedStaff || []).filter(id => id !== member.id)
                              });
                            }
                          }}
                          className="w-4 h-4 cursor-pointer"
                        />
                        <label htmlFor={`staff-${member.id}`} className="flex-1 cursor-pointer text-sm">
                          <div className="font-medium">{member.name}</div>
                          <div className="text-xs text-slate-500">{member.role}</div>
                        </label>
                      </div>
                    ))}
                  </div>
                )}
                {sessionForm.assignedStaff && sessionForm.assignedStaff.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {sessionForm.assignedStaff.map(staffId => {
                      const member = staff.find(s => s.id === staffId);
                      return member ? (
                        <Badge key={staffId} variant="secondary" className="cursor-pointer" onClick={() => 
                          setSessionForm({
                            ...sessionForm,
                            assignedStaff: sessionForm.assignedStaff.filter(id => id !== staffId)
                          })
                        }>
                          {member.name} ×
                        </Badge>
                      ) : null;
                    })}
                  </div>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-3">
              <Button variant="outline" onClick={() => setIsSessionDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={editingSession ? handleUpdateSession : handleAddSession}>
                {editingSession ? 'Update Session' : 'Create Session'}
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* Staff Dialog */}
        <Dialog open={isStaffDialogOpen} onOpenChange={(open) => {
          if (!open) {
            setIsStaffDialogOpen(false);
            setEditingStaff(null);
          }
        }}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editingStaff ? 'Edit Staff Member' : 'Add New Staff Member'}</DialogTitle>
              <DialogDescription className="text-sm text-slate-500">
                Capture contact details, roles, and availability so team members can be scheduled correctly.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="staffName">Full Name *</Label>
                  <Input
                    id="staffName"
                    value={staffForm.name}
                    onChange={(e) => setStaffForm({ ...staffForm, name: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="staffEmail">Email *</Label>
                  <Input
                    id="staffEmail"
                    type="email"
                    value={staffForm.email}
                    onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="staffPhone">Phone</Label>
                  <Input
                    id="staffPhone"
                    value={staffForm.phone}
                    onChange={(e) => setStaffForm({ ...staffForm, phone: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="staffRole">Role</Label>
                  <Select value={staffForm.role} onValueChange={(value) => setStaffForm({ ...staffForm, role: value })}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {STAFF_ROLES.map(role => (
                        <SelectItem key={role.value} value={role.value}>{role.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <Label>Availability</Label>
                <div className="grid grid-cols-3 gap-4 mt-2">
                  <div>
                    <Label htmlFor="staffStartTime" className="text-sm">Start Time</Label>
                    <Input
                      id="staffStartTime"
                      type="time"
                      value={staffForm.availability.startTime}
                      onChange={(e) => setStaffForm({ 
                        ...staffForm, 
                        availability: { ...staffForm.availability, startTime: e.target.value }
                      })}
                    />
                  </div>
                  <div>
                    <Label htmlFor="staffEndTime" className="text-sm">End Time</Label>
                    <Input
                      id="staffEndTime"
                      type="time"
                      value={staffForm.availability.endTime}
                      onChange={(e) => setStaffForm({ 
                        ...staffForm, 
                        availability: { ...staffForm.availability, endTime: e.target.value }
                      })}
                    />
                  </div>
                  <div>
                    <Label className="text-sm">Working Days</Label>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {WEEK_DAYS.map(day => (
                        <button
                          key={day}
                          type="button"
                          onClick={() => {
                            const days = staffForm.availability.days.includes(day)
                              ? staffForm.availability.days.filter(d => d !== day)
                              : [...staffForm.availability.days, day];
                            setStaffForm({ 
                              ...staffForm, 
                              availability: { ...staffForm.availability, days }
                            });
                          }}
                          className={`px-2 py-1 text-xs rounded border ${
                            staffForm.availability.days.includes(day)
                              ? 'bg-brand-100 text-brand-700 border-brand-300'
                              : 'bg-gray-100 text-gray-600 border-gray-300'
                          }`}
                        >
                          {day.slice(0, 3)}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <Label htmlFor="staffStatus">Status</Label>
                <Select value={staffForm.isActive ? 'active' : 'inactive'} onValueChange={(value) => setStaffForm({ ...staffForm, isActive: value === 'active' })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="inactive">Inactive</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex justify-end gap-3">
              <Button variant="outline" onClick={() => setIsStaffDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={editingStaff ? handleUpdateStaff : handleAddStaff}>
                {editingStaff ? 'Update Staff' : 'Add Staff'}
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* Booking Dialog */}
        <Dialog open={isBookingDialogOpen} onOpenChange={(open) => {
          if (!open) {
            setIsBookingDialogOpen(false);
          }
        }}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Create New Booking</DialogTitle>
              <DialogDescription className="text-sm text-slate-500">
                Select the session, assign a specialist, and confirm the client details to reserve a slot.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div>
                <Label htmlFor="sessionSelect">Session *</Label>
                <Select value={bookingForm.sessionId} onValueChange={(value) => setBookingForm({ ...bookingForm, sessionId: value })}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select session" />
                  </SelectTrigger>
                  <SelectContent>
                    {sessions.filter(s => s.isActive).map(session => (
                      <SelectItem key={session.id} value={session.id}>
                        {session.title} - {formatPrice(session.price)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="customerName">Customer Name *</Label>
                  <Input
                    id="customerName"
                    value={bookingForm.customerName}
                    onChange={(e) => setBookingForm({ ...bookingForm, customerName: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="customerEmail">Customer Email *</Label>
                  <Input
                    id="customerEmail"
                    type="email"
                    value={bookingForm.customerEmail}
                    onChange={(e) => setBookingForm({ ...bookingForm, customerEmail: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <Label htmlFor="customerPhone">Phone</Label>
                  <Input
                    id="customerPhone"
                    value={bookingForm.customerPhone}
                    onChange={(e) => setBookingForm({ ...bookingForm, customerPhone: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="bookedDate">Date *</Label>
                  <Input
                    id="bookedDate"
                    type="date"
                    value={bookingForm.bookedDate}
                    onChange={(e) => setBookingForm({ ...bookingForm, bookedDate: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="bookedTime">Time *</Label>
                  <Input
                    id="bookedTime"
                    type="time"
                    value={bookingForm.bookedTime}
                    onChange={(e) => setBookingForm({ ...bookingForm, bookedTime: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="assignedStaffSelect">Assign Staff</Label>
                <Select
                  value={bookingForm.assignedStaff || NO_BOOKING_STAFF_VALUE}
                  onValueChange={(value) => setBookingForm({
                    ...bookingForm,
                    assignedStaff: value === NO_BOOKING_STAFF_VALUE ? '' : value,
                  })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select staff member" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NO_BOOKING_STAFF_VALUE}>No staff assigned</SelectItem>
                    {staff.filter(s => s.isActive).map(member => (
                      <SelectItem key={member.id} value={member.id}>
                        {member.name} - {member.role}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="bookingNotes">Notes</Label>
                <Textarea
                  id="bookingNotes"
                  value={bookingForm.notes}
                  onChange={(e) => setBookingForm({ ...bookingForm, notes: e.target.value })}
                  rows={3}
                  placeholder="Any special notes or requests..."
                />
              </div>
            </div>

            <div className="flex justify-end gap-3">
              <Button variant="outline" onClick={() => setIsBookingDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleAddBooking}>
                Create Booking
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* QR Code Dialog */}
        <Dialog open={isQRCodeDialogOpen} onOpenChange={setIsQRCodeDialogOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>
                {selectedSessionForQR ? 'Session QR Code' : 'Public Booking QR Code'}
              </DialogTitle>
              <DialogDescription>
                {selectedSessionForQR ? (
                  <div className="mt-2 space-y-1">
                    <p className="font-semibold text-slate-900">{selectedSessionForQR.title}</p>
                    <p className="text-xs text-slate-600">{selectedSessionForQR.description}</p>
                    {selectedSessionForQR.selectedServices && selectedSessionForQR.selectedServices.length > 0 && (
                      <p className="text-xs text-slate-600">
                        Services: {selectedSessionForQR.selectedServices.map(s => s.name).join(', ')}
                      </p>
                    )}
                    {selectedSessionForQR.assignedStaff && selectedSessionForQR.assignedStaff.length > 0 && (
                      <p className="text-xs text-slate-600">
                        Staff: {selectedSessionForQR.assignedStaff.map(staffId => {
                          const staffMember = staff.find(s => s.id === staffId);
                          return staffMember?.name || staffId;
                        }).join(', ')}
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="text-sm text-slate-600 mt-1">
                    Scan this QR code to access your public booking page
                  </p>
                )}
              </DialogDescription>
            </DialogHeader>
            
            <div className="flex flex-col items-center gap-4 py-4">
              <div 
                className="p-4 bg-white border-2 border-slate-200 rounded-lg cursor-pointer hover:border-brand-400 transition"
                onDoubleClick={() => {
                  // Double click - open the public booking URL
                  window.open(qrCodeValue, '_blank');
                }}
              >
                {qrCodeDataUrl ? (
                  <img 
                    src={qrCodeDataUrl} 
                    alt="QR Code"
                    style={{ width: '200px', height: '200px', borderRadius: '8px' }}
                  />
                ) : (
                  <div className="flex items-center justify-center w-[200px] h-[200px] bg-slate-100 rounded">
                    <p className="text-sm text-slate-600">Generating QR code...</p>
                  </div>
                )}
              </div>
              
              <div className="text-center text-sm text-slate-600 w-full">
                <p className="font-medium text-slate-900 break-all text-xs">{qrCodeValue}</p>
                <p className="text-xs text-slate-500 mt-1">Double-click QR to open</p>
              </div>

              {selectedSessionForQR && selectedSessionForQR.selectedServices && selectedSessionForQR.selectedServices.length > 0 && (
                <div className="w-full bg-slate-50 p-3 rounded-lg text-left">
                  <p className="text-xs font-semibold text-slate-900 mb-2">Services Available:</p>
                  <div className="space-y-1">
                    {selectedSessionForQR.selectedServices.map(service => (
                      <div key={service.id} className="text-xs text-slate-600">
                        <p className="font-medium">{service.name}</p>
                        <p className="text-slate-500">{service.duration} min • ₹{service.price/100}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {selectedSessionForQR && selectedSessionForQR.selectedProducts && selectedSessionForQR.selectedProducts.length > 0 && (
                <div className="w-full bg-slate-50 p-3 rounded-lg text-left">
                  <p className="text-xs font-semibold text-slate-900 mb-2">Products Available:</p>
                  <div className="space-y-1">
                    {selectedSessionForQR.selectedProducts.map(product => (
                      <div key={product.id} className="text-xs text-slate-600">
                        <p className="font-medium">{product.name}</p>
                        <p className="text-slate-500">₹{product.price/100}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {selectedSessionForQR && selectedSessionForQR.assignedStaff && selectedSessionForQR.assignedStaff.length > 0 && (
                <div className="w-full bg-blue-50 p-3 rounded-lg text-left">
                  <p className="text-xs font-semibold text-slate-900 mb-2">Assigned Staff:</p>
                  <div className="space-y-1">
                    {selectedSessionForQR.assignedStaff.map(staffId => {
                      const staffMember = staff.find(s => s.id === staffId);
                      return staffMember ? (
                        <div key={staffId} className="text-xs text-slate-600">
                          <p className="font-medium">{staffMember.name}</p>
                          <p className="text-slate-500">{staffMember.role}</p>
                        </div>
                      ) : null;
                    })}
                  </div>
                </div>
              )}

              <div className="flex gap-2 w-full">
                <Button
                  variant="outline"
                  onClick={async () => {
                    try {
                      if (qrImageRef.current) {
                        const link = document.createElement('a');
                        link.href = qrImageRef.current;
                        link.download = selectedSessionForQR 
                          ? `${selectedSessionForQR.title}-qr-code.png`
                          : 'public-booking-qr-code.png';
                        document.body.appendChild(link);
                        link.click();
                        document.body.removeChild(link);
                        toast({
                          title: 'Downloaded',
                          description: 'QR code downloaded successfully',
                        });
                      } else {
                        toast({
                          title: 'Error',
                          description: 'QR code not ready. Please wait.',
                          variant: 'destructive',
                        });
                      }
                    } catch (error) {
                      toast({
                        title: 'Error',
                        description: 'Failed to download QR code',
                        variant: 'destructive',
                      });
                    }
                  }}
                  className="flex-1 gap-2"
                >
                  <Download className="h-4 w-4" />
                  Download
                </Button>

                <Button
                  variant="outline"
                  onClick={() => {
                    if (navigator.share) {
                      navigator.share({
                        title: 'Booking Page',
                        text: 'Book an appointment with us',
                        url: qrCodeValue,
                      });
                    } else {
                      // Fallback: copy to clipboard
                      navigator.clipboard.writeText(qrCodeValue);
                      toast({
                        title: 'Copied',
                        description: 'Booking link copied to clipboard',
                      });
                    }
                  }}
                  className="flex-1 gap-2"
                >
                  <Share2 className="h-4 w-4" />
                  Share
                </Button>
              </div>
            </div>

            <DialogFooter>
              <Button onClick={() => setIsQRCodeDialogOpen(false)}>Close</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
}
