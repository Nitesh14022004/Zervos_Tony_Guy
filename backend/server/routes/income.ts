import type { Express } from "express";
import { supabaseAuthMiddleware } from "../auth";
import { supabaseClient } from "../supabase-service";

export function registerIncomeRoutes(app: Express) {
  // GET /api/income - Get income analytics with date filtering
  app.get("/api/income", supabaseAuthMiddleware, async (req: any, res) => {
    try {
      const workspaceId = req.query.workspace_id as string;
      const dateRange = req.query.date_range as string || 'today'; // today, week, month, year, custom
      const startDate = req.query.start_date as string;
      const endDate = req.query.end_date as string;
      const source = req.query.source as string || 'all'; // all, pos, appointment, product, service
      const paymentMethod = req.query.payment_method as string || 'all';

      console.log('💰 GET /api/income - workspace_id:', workspaceId, 'dateRange:', dateRange, 'source:', source, 'paymentMethod:', paymentMethod);

      if (!workspaceId) {
        console.log('❌ No workspace_id provided');
        return res.status(400).json({ error: "workspace_id is required" });
      }

      // Calculate date range
      const now = new Date();
      now.setHours(23, 59, 59, 999);
      
      let filterStartDate: Date;
      let filterEndDate: Date = now;

      switch (dateRange) {
        case 'today':
          filterStartDate = new Date(now);
          filterStartDate.setHours(0, 0, 0, 0);
          break;
        case 'week':
          filterStartDate = new Date(now);
          filterStartDate.setDate(now.getDate() - 7);
          filterStartDate.setHours(0, 0, 0, 0);
          break;
        case 'month':
          filterStartDate = new Date(now.getFullYear(), now.getMonth(), 1);
          filterStartDate.setHours(0, 0, 0, 0);
          break;
        case 'year':
          filterStartDate = new Date(now.getFullYear(), 0, 1);
          filterStartDate.setHours(0, 0, 0, 0);
          break;
        case 'custom':
          filterStartDate = startDate ? new Date(startDate) : new Date(0);
          filterEndDate = endDate ? new Date(endDate) : now;
          filterEndDate.setHours(23, 59, 59, 999);
          break;
        default:
          filterStartDate = new Date(0);
      }

      const incomeData = {
        total: 0,
        posIncome: 0,
        appointmentIncome: 0,
        productIncome: 0,
        serviceIncome: 0,
        transactions: [] as any[],
        byPaymentMethod: {
          Cash: 0,
          UPI: 0,
          Card: 0,
          'Bank Transfer': 0,
        },
        transactionCount: 0,
      };

      // 1. Load POS Sales (completed transactions)
      if (source === 'all' || source === 'pos') {
        try {
          if (!supabaseClient) {
            console.error('❌ Supabase client not initialized');
            return res.status(500).json({ error: 'Database connection error' });
          }

          const { data: posTransactions, error } = await supabaseClient
            .from("pos_transactions")
            .select("*")
            .eq("workspace_id", workspaceId)
            .in("status", ["completed", "Completed"])
            .gte("date", filterStartDate.toISOString())
            .lte("date", filterEndDate.toISOString());

          if (error) {
            console.error("❌ Error fetching POS transactions:", error);
          } else if (posTransactions) {
            console.log(`✅ Found ${posTransactions.length} POS transactions`);
            
            posTransactions.forEach((tx: any) => {
              const amount = tx.amount || 0;
              const payMethod = tx.payment_method || 'Cash';
              
              if (paymentMethod === 'all' || paymentMethod === payMethod) {
                incomeData.posIncome += amount;
                incomeData.total += amount;
                
                if (payMethod in incomeData.byPaymentMethod) {
                  incomeData.byPaymentMethod[payMethod as keyof typeof incomeData.byPaymentMethod] += amount;
                }
                
                incomeData.transactions.push({
                  id: tx.id,
                  source: 'pos',
                  description: `POS Sale - ${tx.items?.length || 0} items`,
                  amount: amount,
                  date: tx.date || tx.created_at,
                  customer: tx.customer_name || 'Walk-in Customer',
                  paymentMethod: payMethod,
                  staff: tx.staff_id,
                });
                incomeData.transactionCount++;
              }
            });
          }
        } catch (e) {
          console.error('❌ Error loading POS transactions:', e);
        }
      }

      // 2. Load Paid Appointments
      if (source === 'all' || source === 'appointment') {
        try {
          if (!supabaseClient) {
            console.error('❌ Supabase client not initialized');
            return res.status(500).json({ error: 'Database connection error' });
          }

          // Query appointments using start_time field (timestamp)
          const { data: appointments, error } = await supabaseClient
            .from("appointments")
            .select("*")
            .eq("workspace_id", workspaceId)
            .eq("payment_status", "paid")
            .gte("start_time", filterStartDate.toISOString())
            .lte("start_time", filterEndDate.toISOString());

          if (error) {
            console.error("❌ Error fetching appointments:", error);
            console.error("Error details:", error);
          } else if (appointments) {
            console.log(`✅ Found ${appointments.length} paid appointments in date range`);
            console.log('Date filter:', filterStartDate.toISOString(), 'to', filterEndDate.toISOString());
            
            appointments.forEach((apt: any) => {
              if (apt.amount) {
                const amount = apt.amount;
                const payMethod = apt.payment_method || 'Cash';
                
                console.log(`📅 Processing appointment: ${apt.customer_name}, amount: ${amount}, payment: ${payMethod}`);
                
                if (paymentMethod === 'all' || paymentMethod === payMethod) {
                  incomeData.appointmentIncome += amount;
                  incomeData.total += amount;
                  
                  if (payMethod in incomeData.byPaymentMethod) {
                    incomeData.byPaymentMethod[payMethod as keyof typeof incomeData.byPaymentMethod] += amount;
                  }
                  
                  incomeData.transactions.push({
                    id: apt.id,
                    source: 'appointment',
                    description: `Appointment - ${apt.service_name || apt.custom_service || apt.title || 'Service'}`,
                    amount: amount,
                    date: apt.start_time || apt.created_at,
                    customer: apt.customer_name || apt.customer_email || 'Customer',
                    paymentMethod: payMethod,
                    staff: apt.staff_id || apt.assigned_staff,
                  });
                  incomeData.transactionCount++;
                }
              } else {
                console.log(`⚠️ Appointment ${apt.id} has no amount`);
              }
            });
          }
        } catch (e) {
          console.error('❌ Error loading appointments:', e);
        }
      }

      // 3. Load Product Sales (from POS transaction items)
      if (source === 'all' || source === 'product') {
        try {
          if (!supabaseClient) {
            console.error('❌ Supabase client not initialized');
            return res.status(500).json({ error: 'Database connection error' });
          }

          // Get products sold in POS transactions
          const { data: posTransactions, error } = await supabaseClient
            .from("pos_transactions")
            .select("*")
            .eq("workspace_id", workspaceId)
            .in("status", ["completed", "Completed"])
            .gte("date", filterStartDate.toISOString())
            .lte("date", filterEndDate.toISOString());

          if (error) {
            console.error("❌ Error fetching products from POS:", error);
          } else if (posTransactions) {
            let productCount = 0;
            posTransactions.forEach((tx: any) => {
              if (tx.items && Array.isArray(tx.items)) {
                tx.items.forEach((item: any) => {
                  // Simple product detection: NOT a service/appointment
                  const hasServiceMarker = item.serviceId || item.service_id || item.appointmentId || item.appointment_id;
                  const isLikelyProduct = !hasServiceMarker && item.price && item.name;
                  
                  if (isLikelyProduct) {
                    const amount = (item.price || 0) * (item.qty || 1);
                    const payMethod = tx.payment_method || 'Cash';
                    
                    if (amount > 0 && (paymentMethod === 'all' || paymentMethod === payMethod)) {
                      incomeData.productIncome += amount;
                      incomeData.total += amount;
                      
                      if (payMethod in incomeData.byPaymentMethod) {
                        incomeData.byPaymentMethod[payMethod as keyof typeof incomeData.byPaymentMethod] += amount;
                      }
                      
                      incomeData.transactions.push({
                        id: `${tx.id}-${item.id || item.name}`,
                        source: 'product',
                        description: `Product - ${item.name}`,
                        amount: amount,
                        date: tx.date || tx.created_at,
                        customer: tx.customer_name || 'Walk-in Customer',
                        paymentMethod: payMethod,
                        staff: tx.staff_id,
                      });
                      incomeData.transactionCount++;
                      productCount++;
                    }
                  }
                });
              }
            });
            console.log(`✅ Processed ${productCount} products from ${posTransactions.length} POS transactions`);
          }
        } catch (e) {
          console.error('❌ Error loading products:', e);
        }
      }

      // 4. Load Service Sales (from POS transaction items)
      if (source === 'all' || source === 'service') {
        try {
          if (!supabaseClient) {
            console.error('❌ Supabase client not initialized');
            return res.status(500).json({ error: 'Database connection error' });
          }

          // Get services sold in POS transactions
          const { data: posTransactions, error } = await supabaseClient
            .from("pos_transactions")
            .select("*")
            .eq("workspace_id", workspaceId)
            .in("status", ["completed", "Completed"])
            .gte("date", filterStartDate.toISOString())
            .lte("date", filterEndDate.toISOString());

          if (error) {
            console.error("❌ Error fetching services from POS:", error);
          } else if (posTransactions) {
            let serviceCount = 0;
            posTransactions.forEach((tx: any) => {
              if (tx.items && Array.isArray(tx.items)) {
                tx.items.forEach((item: any) => {
                  // Service detection: productId starts with 'service-'
                  const isService = item.productId?.startsWith('service-');
                  
                  if (isService && item.price && item.name) {
                    const amount = (item.price || 0) * (item.qty || 1);
                    const payMethod = tx.payment_method || 'Cash';
                    
                    if (amount > 0 && (paymentMethod === 'all' || paymentMethod === payMethod)) {
                      incomeData.serviceIncome += amount;
                      incomeData.total += amount;
                      
                      if (payMethod in incomeData.byPaymentMethod) {
                        incomeData.byPaymentMethod[payMethod as keyof typeof incomeData.byPaymentMethod] += amount;
                      }
                      
                      console.log(`🔧 Service: ${item.name}, amount: ₹${amount/100}`);
                      
                      incomeData.transactions.push({
                        id: `${tx.id}-${item.productId}`,
                        source: 'service',
                        description: `Service - ${item.name}`,
                        amount: amount,
                        date: tx.date || tx.created_at,
                        customer: tx.customer_name || 'Walk-in Customer',
                        paymentMethod: payMethod,
                        staff: item.assignedPerson || tx.staff_id,
                      });
                      incomeData.transactionCount++;
                      serviceCount++;
                    }
                  }
                });
              }
            });
            console.log(`✅ Processed ${serviceCount} services from ${posTransactions.length} POS transactions`);
          }
        } catch (e) {
          console.error('❌ Error loading services:', e);
        }
      }

      // 5. Load Booking Sessions (paid bookings)
      if (source === 'all' || source === 'booking') {
        try {
          if (!supabaseClient) {
            console.error('❌ Supabase client not initialized');
            return res.status(500).json({ error: 'Database connection error' });
          }

          // Get all confirmed bookings (use status field, not payment_status)
          const { data: bookings, error } = await supabaseClient
            .from("bookings")
            .select("*")
            .eq("workspace_id", workspaceId);

          if (error) {
            console.error("❌ Error fetching bookings:", error);
          } else if (bookings && bookings.length > 0) {
            console.log(`✅ Found ${bookings.length} bookings total, filtering...`);
            
            const filteredBookings = bookings.filter((booking: any) => {
              // Filter by status (confirmed = paid/income)
              const isConfirmed = booking.status === 'confirmed' || booking.status === 'paid';
              if (!isConfirmed) return false;
              
              // Filter by date
              const bookingDate = new Date(booking.booking_date);
              return bookingDate >= filterStartDate && bookingDate <= filterEndDate;
            });
            
            console.log(`✅ Filtered to ${filteredBookings.length} confirmed bookings in date range`);
            
            filteredBookings.forEach((booking: any) => {
              const amount = booking.total_amount || 0;
              
              if (amount > 0) {
                const payMethod = booking.payment_method || 'Cash';
                
                console.log(`📅 Booking: ${booking.customer_name}, amount: ₹${amount/100}`);
                
                if (paymentMethod === 'all' || paymentMethod === payMethod) {
                  incomeData.total += amount;
                  
                  if (payMethod in incomeData.byPaymentMethod) {
                    incomeData.byPaymentMethod[payMethod as keyof typeof incomeData.byPaymentMethod] += amount;
                  }
                  
                  incomeData.transactions.push({
                    id: booking.id,
                    source: 'booking',
                    description: `Booking - ${booking.customer_name}`,
                    amount: amount,
                    date: booking.booking_date,
                    customer: booking.customer_name || booking.customer_email || 'Customer',
                    paymentMethod: payMethod,
                    staff: booking.staff_id,
                  });
                  incomeData.transactionCount++;
                }
              }
            });
            console.log(`✅ Processed ${filteredBookings.length} bookings for income`);
          } else {
            console.log('ℹ️ No bookings found');
          }
        } catch (e) {
          console.error('❌ Error loading bookings:', e);
        }
      }

      // Sort transactions by date (newest first)
      incomeData.transactions.sort((a, b) => 
        new Date(b.date).getTime() - new Date(a.date).getTime()
      );

      console.log(`✅ Total income calculated: ₹${(incomeData.total / 100).toFixed(2)} (${incomeData.transactionCount} transactions)`);

      return res.json(incomeData);
    } catch (error) {
      console.error("❌ Error calculating income:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  // DEBUG: Get raw POS items to see what structure we're working with
  app.get("/api/income/debug/pos-items", async (req: any, res) => {
    try {
      const workspaceId = req.query.workspace_id as string;
      if (!workspaceId) return res.status(400).json({ error: "workspace_id required" });
      
      const { data, error } = await supabaseClient
        .from("pos_transactions")
        .select("*")
        .eq("workspace_id", workspaceId)
        .limit(10);
      
      if (error) return res.status(500).json({ error: error.message });
      
      if (!data || data.length === 0) {
        return res.json({ 
          message: "No POS transactions found",
          totalCount: 0,
          data: []
        });
      }
      
      // Show all transactions with their statuses
      const summary = {
        totalCount: data.length,
        byStatus: {} as any,
        transactions: data.map((tx: any) => ({
          id: tx.id,
          status: tx.status,
          amount: tx.amount,
          customer: tx.customer_name,
          date: tx.date,
          itemCount: tx.items ? tx.items.length : 0,
          items: tx.items
        }))
      };
      
      // Count by status
      data.forEach((tx: any) => {
        const status = tx.status || 'null';
        summary.byStatus[status] = (summary.byStatus[status] || 0) + 1;
      });
      
      return res.json(summary);
    } catch (e) {
      return res.status(500).json({ error: String(e) });
    }
  });

  // DEBUG: Get raw bookings to see column names
  app.get("/api/income/debug/bookings", async (req: any, res) => {
    try {
      const workspaceId = req.query.workspace_id as string;
      if (!workspaceId) return res.status(400).json({ error: "workspace_id required" });
      
      const { data, error } = await supabaseClient
        .from("bookings")
        .select("*")
        .eq("workspace_id", workspaceId)
        .limit(5);
      
      if (error) return res.status(500).json({ error: error.message });
      
      return res.json({
        count: data?.length || 0,
        sample: data?.[0] || null,
        allBookings: data || []
      });
    } catch (e) {
      return res.status(500).json({ error: String(e) });
    }
  });
}
