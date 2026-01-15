import type { Express } from "express";
import { createServer, type Server } from "http";
import { registerAnalyticsRoutes } from "./routes/analytics";
import { registerAppointmentRoutes } from "./routes/appointments";
import { registerAuthRoutes } from "./routes/auth";
import { registerOnboardingRoutes } from "./routes/onboarding";
import { registerPaymentRoutes } from "./routes/payments";
import { registerResourceRoutes } from "./routes/resources";
import { registerSubscriptionRoutes } from "./routes/subscriptions";
import { registerRazorpayRoutes } from "./routes/razorpay";
import { registerUserRoutes } from "./routes/user";
import { registerTeamMembersRoutes } from "./routes/team-members";
import { registerWorkspacesRoutes } from "./routes/workspaces";
import { registerBookingSessionsRoutes } from "./routes/booking-sessions";
import { registerBookingStaffRoutes } from "./routes/booking-staff";
import { registerBookingsRoutes } from "./routes/bookings";
import { registerServicesRoutes } from "./routes/services";
import { registerProductsRoutes } from "./routes/products";
import { registerCustomersRoutes } from "./routes/customers";
import { registerLeadsRoutes } from "./routes/leads";
import { registerVendorRoutes } from "./routes/vendors";
import { registerPOSTransactionsRoutes } from "./routes/pos-transactions";
import { registerPOSShiftsRoutes } from "./routes/pos-shifts";
import { registerStaffSalariesRoutes } from "./routes/staff-salaries";
import { registerStaffIncentivesRoutes } from "./routes/staff-incentives";
import { registerExpensesRoutes } from "./routes/expenses";
import { registerIncomeRoutes } from "./routes/income";
import { registerFixAppointmentsRoutes } from "./routes/fix-appointments";
import { registerTeamAttendanceRoutes } from "./routes/team-attendance";
import { registerMembershipsRoutes } from "./routes/memberships";
import { registerTimeSlotsRoutes } from "./routes/time-slots";
import { registerPublicApiRoutes } from "./routes/public-api";
import { registerInvoicesRoutes } from "./routes/invoices";
import { registerBotRoutes } from "./routes/bot";
import { registerWebhookRoutes } from "./routes/webhooks";
import { registerWhatsAppConfigRoutes } from "./routes/whatsapp-config";
import campaignsRouter from "./routes/campaigns";

export async function registerRoutes(app: Express): Promise<Server> {
  // Register webhook routes first (no auth required for Meta webhooks)
  registerWebhookRoutes(app);
  
  // Register public API routes (no auth required)
  registerPublicApiRoutes(app);
  
  // Register protected routes
  registerAuthRoutes(app);
  registerUserRoutes(app);
  registerOnboardingRoutes(app);
  registerResourceRoutes(app);
  registerAppointmentRoutes(app);
  registerPaymentRoutes(app);
  registerAnalyticsRoutes(app);
  registerSubscriptionRoutes(app);
  registerRazorpayRoutes(app);
  registerTeamMembersRoutes(app);
  registerWorkspacesRoutes(app);
  registerBotRoutes(app);
  registerWhatsAppConfigRoutes(app);
  registerBookingSessionsRoutes(app);
  registerBookingStaffRoutes(app);
  registerBookingsRoutes(app);
  registerServicesRoutes(app);
  registerProductsRoutes(app);
  registerCustomersRoutes(app);
  registerLeadsRoutes(app);
  registerVendorRoutes(app);
  registerPOSTransactionsRoutes(app);
  registerPOSShiftsRoutes(app);
  registerStaffSalariesRoutes(app);
  registerStaffIncentivesRoutes(app);
  registerExpensesRoutes(app);
  registerIncomeRoutes(app);
  registerFixAppointmentsRoutes(app);
  registerTeamAttendanceRoutes(app);
  registerMembershipsRoutes(app);
  registerTimeSlotsRoutes(app);
  registerInvoicesRoutes(app);
  app.use('/api/campaigns', campaignsRouter);

  const httpServer = createServer(app);
  return httpServer;
}
