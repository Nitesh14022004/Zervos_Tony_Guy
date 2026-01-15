/**
 * WhatsApp Configuration Routes
 * Manage WABA credentials and test connections
 */

import type { Express, Request, Response } from "express";
import { supabaseClient as supabase } from "../supabase-service";
import { WABAService } from "../services/waba-service";
import { logger } from "../logger";
import axios from "axios";

export function registerWhatsAppConfigRoutes(app: Express) {
  /**
   * GET /api/whatsapp/config - Get WhatsApp configuration for workspace
   */
  app.get("/api/whatsapp/config", async (req: Request, res: Response) => {
    try {
      const { workspace_id } = req.query;

      if (!workspace_id) {
        return res.status(400).json({ error: 'workspace_id is required' });
      }

      const { data, error } = await supabase!
        .from('whatsapp_config')
        .select('*')
        .eq('workspace_id', workspace_id)
        .single();

      if (error && error.code !== 'PGRST116') {
        throw error;
      }

      if (!data) {
        return res.json({ configured: false });
      }

      // Don't send access token to frontend
      const { access_token, ...safeData } = data;

      res.json({
        configured: true,
        ...safeData,
        access_token_preview: access_token ? `${access_token.substring(0, 10)}...` : null
      });
    } catch (error: any) {
      logger.error('Error fetching WhatsApp config', { error: error.message });
      res.status(500).json({ error: error.message });
    }
  });

  /**
   * POST /api/whatsapp/config - Create or update WhatsApp configuration
   */
  app.post("/api/whatsapp/config", async (req: Request, res: Response) => {
    try {
      const {
        workspace_id,
        phone_number_id,
        business_account_id,
        access_token,
        webhook_verify_token,
        api_version
      } = req.body;

      if (!workspace_id || !phone_number_id || !business_account_id || !access_token) {
        return res.status(400).json({ 
          error: 'workspace_id, phone_number_id, business_account_id, and access_token are required' 
        });
      }

      // Check if config exists
      const { data: existing } = await supabase!
        .from('whatsapp_config')
        .select('id')
        .eq('workspace_id', workspace_id)
        .single();

      const configData = {
        workspace_id,
        phone_number_id,
        business_account_id,
        access_token,
        webhook_verify_token: webhook_verify_token || null,
        api_version: api_version || 'v18.0',
        updated_at: new Date().toISOString()
      };

      let result;
      if (existing) {
        // Update
        const { data, error } = await supabase!
          .from('whatsapp_config')
          .update(configData)
          .eq('workspace_id', workspace_id)
          .select()
          .single();

        if (error) throw error;
        result = data;
        logger.info('WhatsApp config updated', { workspace_id });
      } else {
        // Insert
        const { data, error } = await supabase!
          .from('whatsapp_config')
          .insert({
            ...configData,
            created_at: new Date().toISOString()
          })
          .select()
          .single();

        if (error) throw error;
        result = data;
        logger.info('WhatsApp config created', { workspace_id });
      }

      // Don't send access token back
      const { access_token: _, ...safeResult } = result;

      res.json({
        success: true,
        config: safeResult
      });
    } catch (error: any) {
      logger.error('Error saving WhatsApp config', { error: error.message });
      res.status(500).json({ error: error.message });
    }
  });

  /**
   * POST /api/whatsapp/config/test - Test WhatsApp connection
   */
  app.post("/api/whatsapp/config/test", async (req: Request, res: Response) => {
    try {
      const { workspace_id } = req.body;

      if (!workspace_id) {
        return res.status(400).json({ error: 'workspace_id is required' });
      }

      // Get config
      const { data: config, error: configError } = await supabase!
        .from('whatsapp_config')
        .select('*')
        .eq('workspace_id', workspace_id)
        .single();

      if (configError || !config) {
        return res.status(404).json({ error: 'WhatsApp configuration not found' });
      }

      // Test connection by fetching phone number details
      try {
        const version = config.api_version || 'v18.0';
        const response = await axios.get(
          `https://graph.facebook.com/${version}/${config.phone_number_id}`,
          {
            headers: {
              'Authorization': `Bearer ${config.access_token}`
            },
            params: {
              fields: 'verified_name,display_phone_number,quality_rating'
            }
          }
        );

        // Update connection status
        await supabase!
          .from('whatsapp_config')
          .update({
            is_connected: true,
            last_verified_at: new Date().toISOString()
          })
          .eq('workspace_id', workspace_id);

        logger.info('WhatsApp connection test successful', { workspace_id });

        res.json({
          success: true,
          message: 'Connection successful',
          details: {
            verified_name: response.data.verified_name,
            display_phone_number: response.data.display_phone_number,
            quality_rating: response.data.quality_rating
          }
        });
      } catch (apiError: any) {
        logger.error('WhatsApp API test failed', { 
          error: apiError.response?.data || apiError.message 
        });

        // Update connection status
        await supabase!
          .from('whatsapp_config')
          .update({ is_connected: false })
          .eq('workspace_id', workspace_id);

        res.status(400).json({
          success: false,
          error: 'Connection failed',
          details: apiError.response?.data || apiError.message
        });
      }
    } catch (error: any) {
      logger.error('Error testing WhatsApp config', { error: error.message });
      res.status(500).json({ error: error.message });
    }
  });

  /**
   * DELETE /api/whatsapp/config - Delete WhatsApp configuration
   */
  app.delete("/api/whatsapp/config", async (req: Request, res: Response) => {
    try {
      const { workspace_id } = req.query;

      if (!workspace_id) {
        return res.status(400).json({ error: 'workspace_id is required' });
      }

      const { error } = await supabase!
        .from('whatsapp_config')
        .delete()
        .eq('workspace_id', workspace_id);

      if (error) throw error;

      logger.info('WhatsApp config deleted', { workspace_id });
      res.json({ success: true });
    } catch (error: any) {
      logger.error('Error deleting WhatsApp config', { error: error.message });
      res.status(500).json({ error: error.message });
    }
  });

  /**
   * POST /api/whatsapp/send-message - Send a test message
   */
  app.post("/api/whatsapp/send-message", async (req: Request, res: Response) => {
    try {
      const { workspace_id, to, message } = req.body;

      if (!workspace_id || !to || !message) {
        return res.status(400).json({ 
          error: 'workspace_id, to, and message are required' 
        });
      }

      // Get config
      const { data: config, error: configError } = await supabase!
        .from('whatsapp_config')
        .select('*')
        .eq('workspace_id', workspace_id)
        .single();

      if (configError || !config) {
        return res.status(404).json({ error: 'WhatsApp configuration not found' });
      }

      // Initialize WABA service
      const wabaService = new WABAService({
        phoneNumberId: config.phone_number_id,
        businessAccountId: config.business_account_id,
        accessToken: config.access_token,
        apiVersion: config.api_version
      });

      // Send message
      const response = await wabaService.sendTextMessage(to, message);

      res.json({
        success: true,
        messageId: response.messages[0].id
      });
    } catch (error: any) {
      logger.error('Error sending test message', { error: error.message });
      res.status(500).json({ 
        error: error.response?.data?.error?.message || error.message 
      });
    }
  });
}
