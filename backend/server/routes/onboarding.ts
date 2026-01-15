import { insertOnboardingSchema } from "@shared/schema";
import type { Express, Request } from "express";
import { fromZodError } from "zod-validation-error";
import { storage } from "../storage";
import { authMiddleware, supabaseAuthMiddleware } from "../auth";
import { supabaseClient as supabase } from "../supabase-service";

export function registerOnboardingRoutes(app: Express) {
  // POST /api/onboarding - Create new onboarding
  app.post("/api/onboarding", supabaseAuthMiddleware, async (req: Request, res) => {
    console.log("🚀 POST /api/onboarding - Starting");
    try {
      const userId = req.user?.userId;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized - User ID not found" });
      }

      console.log("👤 User ID:", userId);
      console.log("📝 Received onboarding data:", JSON.stringify(req.body, null, 2));

      // Ensure user exists in users table (create if not exists)
      const { data: existingUser } = await supabase
        .from("users")
        .select("id")
        .eq("id", userId)
        .single();

      if (!existingUser) {
        console.log("📝 User not found in users table, creating...");
        
        const { error: userError } = await supabase
          .from("users")
          .insert([{
            id: userId,
            username: req.user?.username || "",
            password: "[SUPABASE_AUTH]",
            email: req.user?.username || "",
            name: req.user?.username?.split('@')[0] || null,
          }]);

        if (userError) {
          console.error("❌ Failed to create user:", userError);
          return res.status(500).json({
            error: "Failed to create user record",
            details: userError.message,
          });
        }
        console.log("✅ User created in users table");
      }

      // Add user_id to the data
      const dataWithUserId = {
        ...req.body,
        user_id: userId,
      };

      console.log("🔍 Validating with schema...");
      const result = insertOnboardingSchema.safeParse(dataWithUserId);

      if (!result.success) {
        const validationError = fromZodError(result.error);
        console.error("❌ Validation failed:", validationError.message);
        return res.status(400).json({
          error: "Validation failed",
          details: validationError.message,
          errors: result.error.errors,
        });
      }

      console.log("✅ Validation passed");
      console.log("💾 Saving onboarding to Supabase...");

      // Transform camelCase to snake_case for Supabase
      const supabaseData = {
        user_id: result.data.user_id,
        business_name: result.data.businessName,
        website_url: result.data.websiteUrl,
        currency: result.data.currency,
        industries: result.data.industries,
        business_needs: result.data.businessNeeds,
        timezone: result.data.timezone,
        available_days: result.data.availableDays,
        available_time_start: result.data.availableTimeStart,
        available_time_end: result.data.availableTimeEnd,
        event_type_label: result.data.eventTypeLabel,
        team_member_label: result.data.teamMemberLabel,
      };

      console.log("📤 Transformed data for Supabase:", JSON.stringify(supabaseData, null, 2));

      // Save to Supabase
      const { data, error } = await supabase
        .from("onboarding")
        .insert([supabaseData])
        .select()
        .single();

      if (error) {
        console.error("❌ Supabase error:", error);
        return res.status(500).json({
          error: "Failed to save onboarding",
          details: error.message,
        });
      }

      console.log("✅ Onboarding saved successfully:", data?.id);

      // Create a workspace for the user
      console.log("🏢 Creating workspace...");
      const { data: workspaceData, error: workspaceError } = await supabase
        .from("workspaces")
        .insert([{
          user_id: userId,
          name: result.data.businessName,
          description: `${result.data.businessName} workspace`,
          is_active: true,
        }])
        .select()
        .single();

      if (workspaceError) {
        console.error("⚠️ Failed to create workspace:", workspaceError);
        // Don't fail the onboarding, workspace can be created later
      } else {
        console.log("✅ Workspace created:", workspaceData?.id);
      }

      return res.status(201).json(data);
    } catch (error: any) {
      console.error("❌ Unexpected error in POST /api/onboarding:", error);
      return res.status(500).json({
        error: "Internal server error",
        message: error.message,
      });
    }
  });

  // GET /api/onboarding/:id - Get onboarding by ID
  app.get("/api/onboarding/:id", supabaseAuthMiddleware, async (req: Request, res) => {
    console.log("📋 GET /api/onboarding/:id - Fetching onboarding:", req.params.id);
    try {
      const { data, error } = await supabase
        .from("onboarding")
        .select("*")
        .eq("id", req.params.id)
        .single();

      if (error) {
        if (error.code === 'PGRST116') {
          return res.status(404).json({ error: "Onboarding not found" });
        }
        console.error("❌ Error fetching onboarding:", error);
        return res.status(500).json({ error: "Failed to fetch onboarding", details: error.message });
      }

      console.log("✅ Found onboarding:", data);
      return res.json(data);
    } catch (error: any) {
      console.error("❌ Unexpected error fetching onboarding:", error);
      return res.status(500).json({ error: "Internal server error", message: error.message });
    }
  });

  // GET /api/onboardings - Get all onboardings
  app.get("/api/onboardings", supabaseAuthMiddleware, async (req: Request, res) => {
    console.log("📋 GET /api/onboardings - Fetching all onboardings");
    try {
      const { data, error } = await supabase
        .from("onboarding")
        .select("*");

      if (error) {
        console.error("❌ Error fetching onboardings:", error);
        return res.status(500).json({ error: "Failed to fetch onboardings", details: error.message });
      }

      console.log(`✅ Found ${data?.length || 0} onboardings`);
      return res.json(data || []);
    } catch (error: any) {
      console.error("❌ Unexpected error fetching onboardings:", error);
      return res.status(500).json({ error: "Internal server error", message: error.message });
    }
  });
}
