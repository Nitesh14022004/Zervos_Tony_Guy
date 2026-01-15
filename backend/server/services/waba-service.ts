/**
 * WhatsApp Business API Service
 * Handles all communication with Meta WhatsApp Business API
 */

import axios from 'axios';
import { logger } from '../logger';
import http from 'http';
import https from 'https';

// Create HTTP agents that force IPv4
const httpAgent = new http.Agent({ family: 4 });
const httpsAgent = new https.Agent({ family: 4 });

// Create axios instance with IPv4-only agents
const axiosInstance = axios.create({
  httpAgent,
  httpsAgent,
  timeout: 30000, // 30 second timeout
});

interface WhatsAppConfig {
  phoneNumberId: string;
  businessAccountId: string;
  accessToken: string;
  apiVersion?: string;
}

interface MessageButton {
  id: string;
  title: string;
}

interface ListSection {
  title: string;
  rows: Array<{
    id: string;
    title: string;
    description?: string;
  }>;
}

export class WABAService {
  private config: WhatsAppConfig;
  private baseUrl: string;

  constructor(config: WhatsAppConfig) {
    this.config = config;
    const version = config.apiVersion || 'v18.0';
    this.baseUrl = `https://graph.facebook.com/${version}/${config.phoneNumberId}`;
  }

  /**
   * Send a text message
   */
  async sendTextMessage(to: string, text: string): Promise<any> {
    try {
      const response = await axiosInstance.post(
        `${this.baseUrl}/messages`,
        {
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: to,
          type: 'text',
          text: { body: text }
        },
        {
          headers: {
            'Authorization': `Bearer ${this.config.accessToken}`,
            'Content-Type': 'application/json'
          }
        }
      );

      logger.info('Text message sent', { to, messageId: response.data.messages[0].id });
      return response.data;
    } catch (error: any) {
      logger.error('Error sending text message', { error: error.response?.data || error.message });
      throw error;
    }
  }

  /**
   * Send a button message (max 3 buttons)
   */
  async sendButtonMessage(
    to: string,
    bodyText: string,
    buttons: MessageButton[],
    headerText?: string,
    footerText?: string
  ): Promise<any> {
    try {
      if (buttons.length > 3) {
        throw new Error('WhatsApp allows maximum 3 buttons');
      }

      const interactive: any = {
        type: 'button',
        body: { text: bodyText },
        action: {
          buttons: buttons.map(btn => ({
            type: 'reply',
            reply: {
              id: btn.id,
              title: btn.title.substring(0, 20) // Max 20 chars
            }
          }))
        }
      };

      if (headerText) {
        interactive.header = { type: 'text', text: headerText };
      }

      if (footerText) {
        interactive.footer = { text: footerText };
      }

      const response = await axiosInstance.post(
        `${this.baseUrl}/messages`,
        {
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: to,
          type: 'interactive',
          interactive
        },
        {
          headers: {
            'Authorization': `Bearer ${this.config.accessToken}`,
            'Content-Type': 'application/json'
          }
        }
      );

      logger.info('Button message sent', { to, buttons: buttons.length });
      return response.data;
    } catch (error: any) {
      logger.error('Error sending button message', { error: error.response?.data || error.message });
      throw error;
    }
  }

  /**
   * Send a list message (menu)
   */
  async sendListMessage(
    to: string,
    bodyText: string,
    buttonText: string,
    sections: ListSection[],
    headerText?: string,
    footerText?: string
  ): Promise<any> {
    try {
      const interactive: any = {
        type: 'list',
        body: { text: bodyText },
        action: {
          button: buttonText.substring(0, 20), // Max 20 chars
          sections: sections.map(section => ({
            title: section.title.substring(0, 24), // Max 24 chars
            rows: section.rows.map(row => ({
              id: row.id,
              title: row.title.substring(0, 24), // Max 24 chars
              description: row.description?.substring(0, 72) // Max 72 chars
            }))
          }))
        }
      };

      if (headerText) {
        interactive.header = { type: 'text', text: headerText };
      }

      if (footerText) {
        interactive.footer = { text: footerText };
      }

      const response = await axiosInstance.post(
        `${this.baseUrl}/messages`,
        {
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: to,
          type: 'interactive',
          interactive
        },
        {
          headers: {
            'Authorization': `Bearer ${this.config.accessToken}`,
            'Content-Type': 'application/json'
          }
        }
      );

      logger.info('List message sent', { to, sections: sections.length });
      return response.data;
    } catch (error: any) {
      logger.error('Error sending list message', { error: error.response?.data || error.message });
      throw error;
    }
  }

  /**
   * Send media message (image, video, document)
   */
  async sendMediaMessage(
    to: string,
    mediaType: 'image' | 'video' | 'document' | 'audio',
    mediaUrl: string,
    caption?: string
  ): Promise<any> {
    try {
      const mediaObject: any = { link: mediaUrl };
      if (caption && (mediaType === 'image' || mediaType === 'video')) {
        mediaObject.caption = caption;
      }

      const response = await axiosInstance.post(
        `${this.baseUrl}/messages`,
        {
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: to,
          type: mediaType,
          [mediaType]: mediaObject
        },
        {
          headers: {
            'Authorization': `Bearer ${this.config.accessToken}`,
            'Content-Type': 'application/json'
          }
        }
      );

      logger.info('Media message sent', { to, mediaType });
      return response.data;
    } catch (error: any) {
      logger.error('Error sending media message', { error: error.response?.data || error.message });
      throw error;
    }
  }

  /**
   * Send template message
   */
  async sendTemplateMessage(
    to: string,
    templateName: string,
    languageCode: string,
    components?: any[]
  ): Promise<any> {
    try {
      const response = await axiosInstance.post(
        `${this.baseUrl}/messages`,
        {
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: to,
          type: 'template',
          template: {
            name: templateName,
            language: { code: languageCode },
            components: components || []
          }
        },
        {
          headers: {
            'Authorization': `Bearer ${this.config.accessToken}`,
            'Content-Type': 'application/json'
          }
        }
      );

      logger.info('Template message sent', { to, templateName });
      return response.data;
    } catch (error: any) {
      logger.error('Error sending template message', { error: error.response?.data || error.message });
      throw error;
    }
  }

  /**
   * Mark message as read
   */
  async markAsRead(messageId: string): Promise<any> {
    try {
      const response = await axiosInstance.post(
        `${this.baseUrl}/messages`,
        {
          messaging_product: 'whatsapp',
          status: 'read',
          message_id: messageId
        },
        {
          headers: {
            'Authorization': `Bearer ${this.config.accessToken}`,
            'Content-Type': 'application/json'
          }
        }
      );

      return response.data;
    } catch (error: any) {
      logger.error('Error marking message as read', { error: error.response?.data || error.message });
      throw error;
    }
  }

  /**
   * Send reaction to a message
   */
  async sendReaction(to: string, messageId: string, emoji: string): Promise<any> {
    try {
      const response = await axiosInstance.post(
        `${this.baseUrl}/messages`,
        {
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: to,
          type: 'reaction',
          reaction: {
            message_id: messageId,
            emoji: emoji
          }
        },
        {
          headers: {
            'Authorization': `Bearer ${this.config.accessToken}`,
            'Content-Type': 'application/json'
          }
        }
      );

      return response.data;
    } catch (error: any) {
      logger.error('Error sending reaction', { error: error.response?.data || error.message });
      throw error;
    }
  }
}
