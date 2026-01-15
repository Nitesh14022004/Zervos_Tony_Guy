import { sql } from "drizzle-orm";
import { pgTable, text, varchar, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  name: text("name"),
  email: text("email"),
  phone: text("phone"),
  timezone: text("timezone").default("America/New_York"),
  avatar: text("avatar"),
  emailVerified: text("email_verified").default("false"),
  twoFactorEnabled: text("two_factor_enabled").default("false"),
  twoFactorSecret: text("two_factor_secret"),
  notificationPreferences: jsonb("notification_preferences").default(sql`'{"email": true, "sms": true, "push": false}'`),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const onboarding = pgTable("onboarding", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  businessName: text("business_name").notNull(),
  websiteUrl: text("website_url").notNull(),
  currency: text("currency").notNull(),
  industries: text("industries").array().notNull(),
  businessNeeds: text("business_needs").array().notNull(),
  timezone: text("timezone").notNull(),
  availableDays: text("available_days").array().notNull(),
  availableTimeStart: text("available_time_start").notNull(),
  availableTimeEnd: text("available_time_end").notNull(),
  eventTypeLabel: text("event_type_label").notNull(),
  teamMemberLabel: text("team_member_label").notNull(),
});

export const resources = pgTable("resources", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  type: text("type").notNull(), // Room, Equipment, Zoom Account, Vehicle, Other
  description: text("description"),
  status: text("status").notNull().default("available"), // available, under_maintenance, booked
  capacity: text("capacity"), // Optional number field stored as text
  assignedUsers: text("assigned_users").array().default(sql`'{}'`), // Array of user IDs
  availabilitySchedule: jsonb("availability_schedule"), // [{day: string, startTime: string, endTime: string}]
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const resourceBookings = pgTable("resource_bookings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  resourceId: varchar("resource_id").notNull().references(() => resources.id, { onDelete: "cascade" }),
  bookedBy: varchar("booked_by").notNull(), // User ID or name
  startTime: text("start_time").notNull(),
  endTime: text("end_time").notNull(),
  status: text("status").notNull().default("confirmed"), // confirmed, cancelled
  notes: text("notes"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const userSessions = pgTable("user_sessions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  deviceInfo: text("device_info"),
  ipAddress: text("ip_address"),
  location: text("location"),
  lastActive: text("last_active").notNull().default(sql`CURRENT_TIMESTAMP`),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const auditLogs = pgTable("audit_logs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  eventType: text("event_type").notNull(),
  userId: varchar("user_id").references(() => users.id, { onDelete: "set null" }),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  details: jsonb("details"), // Store full event details as JSON
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const subscriptions = pgTable("subscriptions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  planName: text("plan_name").notNull(), // Basic, Professional, Enterprise
  planPrice: text("plan_price").notNull(), // Price in paise
  billingCycle: text("billing_cycle").notNull().default("monthly"), // monthly, yearly
  status: text("status").notNull().default("active"), // active, inactive, cancelled, past_due
  startDate: text("start_date").notNull().default(sql`CURRENT_TIMESTAMP`),
  renewalDate: text("renewal_date"),
  cancellationDate: text("cancellation_date"),
  features: jsonb("features").default(sql`'[]'`), // Array of features
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const payments = pgTable("payments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  subscriptionId: varchar("subscription_id").references(() => subscriptions.id, { onDelete: "set null" }),
  razorpayOrderId: text("razorpay_order_id"),
  razorpayPaymentId: text("razorpay_payment_id"),
  razorpaySignature: text("razorpay_signature"),
  amount: text("amount").notNull(), // Amount in paise
  currency: text("currency").notNull().default("INR"),
  status: text("status").notNull().default("pending"), // pending, completed, failed, refunded
  paymentMethod: text("payment_method"), // card, netbanking, upi, wallet, etc
  description: text("description"),
  receiptUrl: text("receipt_url"),
  errorDetails: jsonb("error_details"), // Store error details if payment fails
  metadata: jsonb("metadata"), // Store additional data
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const invoices = pgTable("invoices", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  workspaceId: varchar("workspace_id").notNull(),
  transactionId: varchar("transaction_id"), // Reference to POS transaction
  invoiceNumber: text("invoice_number").notNull(),
  customerName: text("customer_name"),
  customerEmail: text("customer_email"),
  customerPhone: text("customer_phone"),
  items: jsonb("items").default(sql`'[]'`), // [{name, qty, price, assignedPerson}]
  amount: text("amount").notNull(), // Total amount in paise
  subtotal: text("subtotal"), // Subtotal in paise
  taxAmount: text("tax_amount").default("0"), // Tax amount in paise
  paymentMethod: text("payment_method").default("cash"),
  currency: text("currency").notNull().default("INR"),
  status: text("status").notNull().default("paid"), // paid, pending, cancelled
  showTax: text("show_tax").default("false"), // Whether tax was included
  billDate: text("bill_date"),
  notes: text("notes"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});

// Custom explicit schema for onboarding to ensure proper validation
export const insertOnboardingSchema = z.object({
  businessName: z.string().min(1, "Business name is required"),
  websiteUrl: z.string().min(1, "Website URL is required"),
  currency: z.string().min(1, "Currency is required"),
  industries: z.array(z.string()).min(1, "At least one industry is required"),
  businessNeeds: z.array(z.string()).min(1, "At least one business need is required"),
  timezone: z.string().min(1, "Timezone is required"),
  availableDays: z.array(z.string()).min(1, "At least one available day is required"),
  availableTimeStart: z.string().min(1, "Start time is required"),
  availableTimeEnd: z.string().min(1, "End time is required"),
  eventTypeLabel: z.string().min(1, "Event type label is required"),
  teamMemberLabel: z.string().min(1, "Team member label is required"),
}).passthrough(); // Allow extra fields without failing

export const insertSubscriptionSchema = createInsertSchema(subscriptions).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertPaymentSchema = z.object({
  userId: z.string().uuid(),
  subscriptionId: z.string().uuid().optional(),
  amount: z.string().min(1),
  currency: z.string().default("INR"),
  description: z.string().optional(),
  metadata: z.record(z.any()).optional(),
});

export const verifyPaymentSchema = z.object({
  razorpayOrderId: z.string().min(1),
  razorpayPaymentId: z.string().min(1),
  razorpaySignature: z.string().min(1),
});

export const insertInvoiceSchema = createInsertSchema(invoices).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertResourceSchema = createInsertSchema(resources).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertResourceBookingSchema = createInsertSchema(resourceBookings).omit({
  id: true,
  createdAt: true,
});

export const insertUserSessionSchema = createInsertSchema(userSessions).omit({
  id: true,
  createdAt: true,
  lastActive: true,
});

export const updateUserProfileSchema = createInsertSchema(users).pick({
  name: true,
  email: true,
  phone: true,
  timezone: true,
  avatar: true,
  notificationPreferences: true,
}).partial();

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
export type InsertOnboarding = z.infer<typeof insertOnboardingSchema>;
export type Onboarding = typeof onboarding.$inferSelect;
export type InsertResource = z.infer<typeof insertResourceSchema>;
export type Resource = typeof resources.$inferSelect;
export type InsertResourceBooking = z.infer<typeof insertResourceBookingSchema>;
export type ResourceBooking = typeof resourceBookings.$inferSelect;
export type InsertUserSession = z.infer<typeof insertUserSessionSchema>;
export type UserSession = typeof userSessions.$inferSelect;
export type UpdateUserProfile = z.infer<typeof updateUserProfileSchema>;
export type AuditLog = typeof auditLogs.$inferSelect;
export type Subscription = typeof subscriptions.$inferSelect;
export type InsertSubscription = z.infer<typeof insertSubscriptionSchema>;
export type Payment = typeof payments.$inferSelect;
export type InsertPayment = z.infer<typeof insertPaymentSchema>;
export type VerifyPayment = z.infer<typeof verifyPaymentSchema>;
export type Invoice = typeof invoices.$inferSelect;
export type InsertInvoice = z.infer<typeof insertInvoiceSchema>;
