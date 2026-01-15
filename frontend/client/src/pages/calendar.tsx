import { useState, useMemo } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useQuery } from '@tanstack/react-query';
import { useWorkspace } from '@/contexts/WorkspaceContext';

interface Appointment {
  id: string;
  customerName: string;
  service: string;
  startTime: string;
  endTime: string;
  day: number; // 0-6 for Mon-Sun
  status: 'confirmed' | 'pending' | 'completed' | 'cancelled';
  date: string;
  time: string;
  appointmentStatus?: string;
}

export default function CalendarPage() {
  const { selectedWorkspace } = useWorkspace();
  const workspaceId = selectedWorkspace?.id;
  
  const [currentWeekStart, setCurrentWeekStart] = useState(new Date());
  const [selectedSlot, setSelectedSlot] = useState<{ day: number; time: string } | null>(null);
  const [isNewAppointmentOpen, setIsNewAppointmentOpen] = useState(false);
  const [newAppointment, setNewAppointment] = useState({
    customerName: '',
    service: '',
  });

  // Fetch appointments from Supabase
  const {
    data: appointmentsData = [],
    isLoading,
  } = useQuery({
    queryKey: [`/api/appointments?workspace_id=${workspaceId}`],
    enabled: !!workspaceId,
  });

  // Transform Supabase appointments to calendar format
  const appointments: Appointment[] = useMemo(() => {
    return appointmentsData.map((apt: any) => {
      const aptDate = new Date(apt.date);
      const dayOfWeek = (aptDate.getDay() + 6) % 7; // Convert Sunday=0 to Monday=0
      
      return {
        id: apt.id,
        customerName: apt.customerName || 'Unknown',
        service: apt.service || apt.serviceName || 'Service',
        startTime: apt.time || apt.startTime || '09:00',
        endTime: apt.endTime || '10:00',
        day: dayOfWeek,
        status: apt.appointmentStatus === 'completed' ? 'completed' : 
                apt.appointmentStatus === 'cancelled' ? 'cancelled' :
                apt.status === 'confirmed' ? 'confirmed' : 'pending',
        date: apt.date,
        time: apt.time,
        appointmentStatus: apt.appointmentStatus,
      };
    });
  }, [appointmentsData]);

  const timeSlots = [
    '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00'
  ];

  const weekDays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

  const getWeekDates = () => {
    const dates = [];
    const start = new Date(currentWeekStart);
    for (let i = 0; i < 7; i++) {
      const date = new Date(start);
      date.setDate(start.getDate() + i);
      dates.push(date);
    }
    return dates;
  };

  const weekDates = getWeekDates();

  const navigateWeek = (direction: 'prev' | 'next') => {
    const newDate = new Date(currentWeekStart);
    newDate.setDate(currentWeekStart.getDate() + (direction === 'next' ? 7 : -7));
    setCurrentWeekStart(newDate);
  };

  const getAppointmentsForSlot = (day: number, time: string) => {
    const currentWeekDate = weekDates[day];
    
    return appointments.filter(apt => {
      // Check if appointment date matches the week date
      const aptDate = new Date(apt.date);
      const isSameDate = aptDate.getFullYear() === currentWeekDate.getFullYear() &&
                         aptDate.getMonth() === currentWeekDate.getMonth() &&
                         aptDate.getDate() === currentWeekDate.getDate();
      
      if (!isSameDate) return false;
      
      // Check if time slot matches
      const slotHour = parseInt(time.split(':')[0]);
      const aptStartHour = parseInt(apt.startTime.split(':')[0]);
      return aptStartHour === slotHour;
    });
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'confirmed': return 'bg-green-500 border-green-600 text-white';
      case 'pending': return 'bg-yellow-400 border-yellow-500 text-gray-900';
      case 'completed': return 'bg-blue-500 border-blue-600 text-white';
      case 'cancelled': return 'bg-gray-400 border-gray-500 text-white';
      default: return 'bg-gray-300 border-gray-400 text-gray-900';
    }
  };

  const handleSlotClick = (day: number, time: string) => {
    setSelectedSlot({ day, time });
    setIsNewAppointmentOpen(true);
  };

  const handleCreateAppointment = () => {
    // Here you would create the appointment
    console.log('Creating appointment:', { ...newAppointment, ...selectedSlot });
    setIsNewAppointmentOpen(false);
    setNewAppointment({ customerName: '', service: '' });
    setSelectedSlot(null);
  };

  return (
    <DashboardLayout>
      <div className="p-6 space-y-6">
        {/* Header with Week Navigation */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Calendar View</h1>
            <p className="text-gray-600 mt-1">
              {weekDates[0].toLocaleDateString('en-US', { month: 'long', day: 'numeric' })} - {weekDates[6].toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => navigateWeek('prev')}>
              <ChevronLeft size={18} />
            </Button>
            <Button variant="outline" size="sm" onClick={() => setCurrentWeekStart(new Date())}>
              Today
            </Button>
            <Button variant="outline" size="sm" onClick={() => navigateWeek('next')}>
              <ChevronRight size={18} />
            </Button>
          </div>
        </div>

        {/* Loading State */}
        {isLoading && (
          <div className="bg-white rounded-lg shadow p-8 text-center">
            <div className="text-gray-600">Loading appointments...</div>
          </div>
        )}

        {/* Calendar Grid */}
        {!isLoading && (
          <div className="bg-white rounded-lg shadow overflow-x-auto">
            <div className="min-w-[900px]">
            {/* Day Headers */}
            <div className="grid grid-cols-8 border-b border-gray-200">
              <div className="p-3 border-r border-gray-200 bg-gray-50"></div>
              {weekDays.map((day, index) => (
                <div key={day} className="p-3 text-center border-r border-gray-200 bg-gray-50 last:border-r-0">
                  <div className="font-semibold text-gray-900">{day}</div>
                  <div className="text-sm text-gray-600">{weekDates[index].getDate()}</div>
                </div>
              ))}
            </div>

            {/* Time Slots Grid */}
            {timeSlots.map((time, timeIndex) => (
              <div key={time} className="grid grid-cols-8 border-b border-gray-200 last:border-b-0">
                {/* Time Label */}
                <div className="p-3 border-r border-gray-200 bg-gray-50 text-sm font-medium text-gray-600">
                  {time}
                </div>

                {/* Day Columns */}
                {weekDays.map((_, dayIndex) => {
                  const slotAppointments = getAppointmentsForSlot(dayIndex, time);
                  
                  return (
                    <div
                      key={dayIndex}
                      className="p-2 border-r border-gray-200 last:border-r-0 min-h-[80px] hover:bg-gray-50 cursor-pointer transition-colors relative"
                      onClick={() => handleSlotClick(dayIndex, time)}
                    >
                      {slotAppointments.map(apt => (
                        <div
                          key={apt.id}
                          className={`p-2 rounded border-l-4 mb-1 ${getStatusColor(apt.status)}`}
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="text-xs font-semibold truncate">{apt.customerName}</div>
                          <div className="text-xs truncate">{apt.service}</div>
                          <div className="text-xs mt-1">{apt.startTime} - {apt.endTime}</div>
                        </div>
                      ))}
                      {slotAppointments.length === 0 && (
                        <div className="absolute inset-0 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity">
                          <Plus size={20} className="text-gray-400" />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
            </div>
          </div>
        )}

        {/* Legend */}
        <div className="flex flex-wrap gap-4 items-center justify-center">
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded bg-green-500 border-2 border-green-600"></div>
            <span className="text-sm text-gray-600">Confirmed</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded bg-yellow-400 border-2 border-yellow-500"></div>
            <span className="text-sm text-gray-600">Pending</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded bg-blue-500 border-2 border-blue-600"></div>
            <span className="text-sm text-gray-600">Completed</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded bg-gray-400 border-2 border-gray-500"></div>
            <span className="text-sm text-gray-600">Cancelled</span>
          </div>
        </div>

        {/* New Appointment Modal */}
        <Dialog open={isNewAppointmentOpen} onOpenChange={setIsNewAppointmentOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Create Appointment</DialogTitle>
              <DialogDescription>
                {selectedSlot && `${weekDays[selectedSlot.day]} at ${selectedSlot.time}`}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="customerName">Customer Name</Label>
                <Input
                  id="customerName"
                  placeholder="John Doe"
                  value={newAppointment.customerName}
                  onChange={(e) => setNewAppointment({ ...newAppointment, customerName: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="service">Service</Label>
                <Input
                  id="service"
                  placeholder="Technical Interview"
                  value={newAppointment.service}
                  onChange={(e) => setNewAppointment({ ...newAppointment, service: e.target.value })}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsNewAppointmentOpen(false)}>
                Cancel
              </Button>
              <Button 
                onClick={handleCreateAppointment}
                disabled={!newAppointment.customerName || !newAppointment.service}
              >
                Create
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
}
