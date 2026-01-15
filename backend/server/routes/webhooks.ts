/**
 * WhatsApp Webhook Routes
 * Handles incoming messages and status updates from Meta WhatsApp Business API
 */

import type { Express, Request, Response } from "express";
import { supabaseClient as supabase } from "../supabase-service";
import { WABAService } from "../services/waba-service";
import { BotEngine } from "../services/bot-engine";
import { logger } from "../logger";

export function registerWebhookRoutes(app: Express) {
  /**
   * GET / - Root webhook endpoint (Meta sometimes uses this for verification)
   */
  app.get("/", (req: Request, res: Response) => {
    try {
      const mode = req.query['hub.mode'];
      const token = req.query['hub.verify_token'];
      const challenge = req.query['hub.challenge'];

      // If this looks like a webhook verification, handle it
      if (mode && token && challenge) {
        const VERIFY_TOKEN = process.env.WHATSAPP_VERIFY_TOKEN;

        if (mode === 'subscribe' && token === VERIFY_TOKEN) {
          logger.info('Webhook verified successfully at root endpoint');
          res.status(200).send(challenge);
          return;
        } else {
          logger.warn('Webhook verification failed at root endpoint', { mode, token });
          res.status(403).send('Verification failed');
          return;
        }
      }

      // Otherwise, return a simple status
      res.status(200).json({ 
        status: 'ok', 
        message: 'WhatsApp Business API Webhook Server',
        timestamp: new Date().toISOString() 
      });
    } catch (error: any) {
      logger.error('Error in root webhook handler', { error: error.message });
      res.status(500).send('Error');
    }
  });

  /**
   * GET /api/webhooks/whatsapp - Webhook verification
   * Meta uses this to verify your webhook URL
   */
  app.get("/api/webhooks/whatsapp", (req: Request, res: Response) => {
    try {
      const mode = req.query['hub.mode'];
      const token = req.query['hub.verify_token'];
      const challenge = req.query['hub.challenge'];

      // TODO: Store verify token in config or env
      const VERIFY_TOKEN = process.env.WHATSAPP_VERIFY_TOKEN ;

      if (mode === 'subscribe' && token === VERIFY_TOKEN) {
        logger.info('Webhook verified successfully');
        res.status(200).send(challenge);
      } else {
        logger.warn('Webhook verification failed', { mode, token });
        res.status(403).send('Verification failed');
      }
    } catch (error: any) {
      logger.error('Error in webhook verification', { error: error.message });
      res.status(500).send('Error');
    }
  });

  /**
   * POST /api/webhooks/whatsapp - Receive incoming messages and status updates
   */
  app.post("/api/webhooks/whatsapp", async (req: Request, res: Response) => {
    try {
      // Immediately respond 200 OK to Meta
      res.status(200).send('OK');

      const body = req.body;

      // Log raw webhook for debugging
      logger.info('Received webhook');
      console.log('FULL WEBHOOK BODY:', JSON.stringify(body, null, 2));

      // Validate webhook structure
      if (body.object !== 'whatsapp_business_account') {
        logger.warn('Invalid webhook object', { object: body.object });
        return;
      }

      // Process each entry
      for (const entry of body.entry || []) {
        for (const change of entry.changes || []) {
          const value = change.value;

          // Handle incoming messages
          if (value.messages && value.messages.length > 0) {
            await handleIncomingMessages(value);
          }

          // Handle message status updates
          if (value.statuses && value.statuses.length > 0) {
            await handleStatusUpdates(value);
          }
        }
      }
    } catch (error: any) {
      logger.error('Error processing webhook', { 
        error: error.message, 
        stack: error.stack,
        body: req.body 
      });
    }
  });

  /**
   * POST /api/webhooks/whatsapp/test - Test endpoint for manual testing
   */
  app.post("/api/webhooks/whatsapp/test", async (req: Request, res: Response) => {
    try {
      const { workspace_id, phone_number, message } = req.body;

      if (!workspace_id || !phone_number || !message) {
        return res.status(400).json({ 
          error: 'workspace_id, phone_number, and message are required' 
        });
      }

      // Get WhatsApp config for workspace
      const { data: config, error: configError } = await supabase!
        .from('whatsapp_config')
        .select('*')
        .eq('workspace_id', workspace_id)
        .single();

      if (configError || !config) {
        return res.status(404).json({ error: 'WhatsApp configuration not found' });
      }

      // Initialize services
      const wabaService = new WABAService({
        phoneNumberId: config.phone_number_id,
        businessAccountId: config.business_account_id,
        accessToken: config.access_token,
        apiVersion: config.api_version
      });

      const botEngine = new BotEngine(wabaService, workspace_id);

      // Process the test message
      await botEngine.processIncomingMessage(
        phone_number,
        message,
        'text',
        `test_${Date.now()}`
      );

      res.json({ success: true, message: 'Test message processed' });
    } catch (error: any) {
      logger.error('Error in test webhook', { error: error.message });
      res.status(500).json({ error: error.message });
    }
  });
}

/**
 * Handle incoming messages
 */
async function handleIncomingMessages(value: any): Promise<void> {
  try {
    const metadata = value.metadata;
    const phoneNumberId = metadata.phone_number_id;

    logger.info('Processing message for phone_number_id:', { 
      phoneNumberId, 
      type: typeof phoneNumberId,
      raw: JSON.stringify(metadata)
    });

    // Find workspace by phone number ID
    const { data: config, error: configError } = await supabase!
      .from('whatsapp_config')
      .select('*')
      .eq('phone_number_id', phoneNumberId)
      .single();

    logger.info('Database query result:', { 
      found: !!config, 
      error: configError?.message,
      phoneNumberIdSearched: phoneNumberId 
    });

    if (configError || !config) {
      logger.warn('WhatsApp config not found for phone number', { phoneNumberId, error: configError });
      return;
    }

    // Initialize services
    const wabaService = new WABAService({
      phoneNumberId: config.phone_number_id,
      businessAccountId: config.business_account_id,
      accessToken: config.access_token,
      apiVersion: config.api_version
    });

    const botEngine = new BotEngine(wabaService, config.workspace_id);

    // Process each message
    for (const message of value.messages) {
      const from = message.from; // User's phone number
      const messageId = message.id;
      const timestamp = message.timestamp;

      logger.info('Processing message', { from, messageId, type: message.type });

      // Handle different message types
      if (message.type === 'text') {
        const text = message.text.body;
        await botEngine.processIncomingMessage(from, text, 'text', messageId);
      } 
      else if (message.type === 'interactive') {
        // Handle button or list reply
        const interactive = message.interactive;
        const responseText = interactive.button_reply?.title || 
                            interactive.list_reply?.title || 
                            'Interactive response';

        await botEngine.processIncomingMessage(
          from,
          responseText,
          'interactive',
          messageId,
          interactive
        );
      }
      else if (message.type === 'image' || message.type === 'video' || 
               message.type === 'document' || message.type === 'audio') {
        // Handle media messages
        const caption = message[message.type].caption || `[${message.type}]`;
        await botEngine.processIncomingMessage(from, caption, message.type, messageId);
      }
      else if (message.type === 'location') {
        const location = message.location;
        const locationText = `Location: ${location.latitude}, ${location.longitude}`;
        await botEngine.processIncomingMessage(from, locationText, 'location', messageId);
      }
      else {
        logger.info('Unsupported message type', { type: message.type });
      }
    }
  } catch (error: any) {
    logger.error('Error handling incoming messages', { error: error.message });
  }
}

/**
 * Handle message status updates (sent, delivered, read)
 */
async function handleStatusUpdates(value: any): Promise<void> {
  try {
    const metadata = value.metadata;
    const phoneNumberId = metadata.phone_number_id;

    // Find workspace by phone number ID
    const { data: config } = await supabase!
      .from('whatsapp_config')
      .select('workspace_id')
      .eq('phone_number_id', phoneNumberId)
      .single();

    if (!config) {
      return;
    }

    // Update message statuses
    for (const status of value.statuses) {
      const messageId = status.id;
      const statusValue = status.status; // sent, delivered, read, failed
      const timestamp = status.timestamp;

      logger.info('Updating message status', { messageId, status: statusValue });

      // Find message by WABA message ID
      const { data: messages } = await supabase!
        .from('bot_messages')
        .select('id')
        .eq('workspace_id', config.workspace_id)
        .contains('metadata', { waba_message_id: messageId });

      if (messages && messages.length > 0) {
        const updateData: any = { status: statusValue };

        if (statusValue === 'delivered') {
          updateData.delivered_at = new Date(parseInt(timestamp) * 1000).toISOString();
        } else if (statusValue === 'read') {
          updateData.read_at = new Date(parseInt(timestamp) * 1000).toISOString();
        }

        await supabase!
          .from('bot_messages')
          .update(updateData)
          .eq('id', messages[0].id);

        logger.info('Message status updated', { messageId, status: statusValue });
      }
    }
  } catch (error: any) {
    logger.error('Error handling status updates', { error: error.message });
  }
}
