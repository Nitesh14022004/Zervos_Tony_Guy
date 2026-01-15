/**
 * Bot Engine - Core logic for processing bot flows
 * Handles message routing, flow execution, and state management
 */

import { supabaseClient as supabase } from '../supabase-service';
import { WABAService } from './waba-service';
import { logger } from '../logger';
import axios from 'axios';

interface BotFlow {
  id: string;
  workspace_id: string;
  name: string;
  trigger_type: string;
  trigger_value: string;
  is_active: boolean;
  flow_data: {
    nodes: BotNode[];
    connections: BotConnection[];
    variables: BotVariable[];
    triggers: BotTrigger[];
  };
}

interface BotNode {
  id: string;
  type: string;
  data: any;
  position?: { x: number; y: number };
}

interface BotConnection {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string;
  targetHandle?: string;
  label?: string;
}

interface BotVariable {
  id: string;
  name: string;
  scope: 'system' | 'session' | 'user' | 'global';
  type: string;
  defaultValue?: any;
}

interface BotTrigger {
  id: string;
  type: string;
  value: string;
}

interface Conversation {
  id: string;
  workspace_id: string;
  phone_number: string;
  customer_name?: string;
  status: string;
  current_flow_id?: string;
  current_node_id?: string;
  session_data: any;
  started_at: string;
}

export class BotEngine {
  private wabaService: WABAService;
  private workspaceId: string;

  constructor(wabaService: WABAService, workspaceId: string) {
    this.wabaService = wabaService;
    this.workspaceId = workspaceId;
  }

  /**
   * Main entry point - Process incoming message
   */
  async processIncomingMessage(
    phoneNumber: string,
    messageText: string,
    messageType: string,
    messageId: string,
    interactiveResponse?: any
  ): Promise<void> {
    try {
      logger.info('Processing incoming message', { phoneNumber, messageText, messageType });

      // Find or create conversation
      let conversation = await this.findOrCreateConversation(phoneNumber);

      // Save incoming message
      await this.saveMessage({
        conversation_id: conversation.id,
        workspace_id: this.workspaceId,
        direction: 'inbound',
        message_type: messageType,
        content: messageText,
        metadata: { waba_message_id: messageId, interactive: interactiveResponse },
        status: 'received'
      });

      // Mark as read
      await this.wabaService.markAsRead(messageId);

      // Determine which flow to trigger
      let flow: BotFlow | null = null;

      if (interactiveResponse) {
        // Handle button/list response
        flow = await this.handleInteractiveResponse(conversation, interactiveResponse);
      } else if (conversation.current_flow_id) {
        // Continue existing flow
        flow = await this.getFlow(conversation.current_flow_id);
      } else {
        // Match trigger
        flow = await this.matchTrigger(messageText);
      }

      if (!flow) {
        logger.info('No matching flow found', { phoneNumber, messageText });
        return;
      }

      // Execute the flow
      await this.executeFlow(conversation, flow, messageText, interactiveResponse);

    } catch (error: any) {
      logger.error('Error processing message', { error: error.message, stack: error.stack });
      
      // Send error message to user
      try {
        await this.wabaService.sendTextMessage(
          phoneNumber,
          "Sorry, I encountered an error. Please try again or contact support."
        );
      } catch (sendError) {
        logger.error('Failed to send error message', { error: sendError });
      }
    }
  }

  /**
   * Find or create conversation for phone number
   */
  private async findOrCreateConversation(phoneNumber: string): Promise<Conversation> {
    // Look for active conversation
    const { data: existing, error: findError } = await supabase!
      .from('bot_conversations')
      .select('*')
      .eq('workspace_id', this.workspaceId)
      .eq('phone_number', phoneNumber)
      .eq('status', 'active')
      .order('started_at', { ascending: false })
      .limit(1)
      .single();

    if (existing && !findError) {
      return existing;
    }

    // Create new conversation
    const newConversation = {
      id: `conv_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      workspace_id: this.workspaceId,
      phone_number: phoneNumber,
      status: 'active',
      session_data: {},
      started_at: new Date().toISOString()
    };

    const { data, error } = await supabase!
      .from('bot_conversations')
      .insert(newConversation)
      .select()
      .single();

    if (error) throw error;

    logger.info('Created new conversation', { conversationId: data.id, phoneNumber });
    return data;
  }

  /**
   * Match message text to trigger
   */
  private async matchTrigger(messageText: string): Promise<BotFlow | null> {
    const { data: flows, error } = await supabase!
      .from('bot_flows')
      .select('*')
      .eq('workspace_id', this.workspaceId)
      .eq('is_active', true)
      .order('created_at', { ascending: false });

    if (error || !flows) {
      logger.error('Error fetching flows', { error });
      return null;
    }

    const normalizedText = messageText.toLowerCase().trim();

    // Check triggers in flow_data
    for (const flow of flows) {
      const triggers = flow.flow_data?.triggers || [];
      
      for (const trigger of triggers) {
        if (trigger.type === 'keyword') {
          const keywords = trigger.value.toLowerCase().split(',').map((k: string) => k.trim());
          if (keywords.some((keyword: string) => normalizedText.includes(keyword))) {
            logger.info('Matched keyword trigger', { flowId: flow.id, keyword: trigger.value });
            return flow;
          }
        } else if (trigger.type === 'welcome') {
          const welcomeWords = ['hi', 'hello', 'hey', 'start', 'begin'];
          if (welcomeWords.some(word => normalizedText === word)) {
            logger.info('Matched welcome trigger', { flowId: flow.id });
            return flow;
          }
        }
      }

      // Fallback to legacy trigger_type/trigger_value
      if (flow.trigger_type === 'keyword' && flow.trigger_value) {
        const keywords = flow.trigger_value.toLowerCase().split(',').map((k: string) => k.trim());
        if (keywords.some((keyword: string) => normalizedText.includes(keyword))) {
          return flow;
        }
      } else if (flow.trigger_type === 'welcome') {
        const welcomeWords = ['hi', 'hello', 'hey', 'start', 'begin'];
        if (welcomeWords.some(word => normalizedText === word)) {
          return flow;
        }
      }
    }

    return null;
  }

  /**
   * Handle button or list interactive response
   */
  private async handleInteractiveResponse(
    conversation: Conversation,
    interactiveResponse: any
  ): Promise<BotFlow | null> {
    const buttonId = interactiveResponse.button_reply?.id || interactiveResponse.list_reply?.id;

    if (!buttonId || !conversation.current_flow_id) {
      return null;
    }

    const flow = await this.getFlow(conversation.current_flow_id);
    return flow;
  }

  /**
   * Get flow by ID
   */
  private async getFlow(flowId: string): Promise<BotFlow | null> {
    const { data, error } = await supabase!
      .from('bot_flows')
      .select('*')
      .eq('id', flowId)
      .eq('workspace_id', this.workspaceId)
      .single();

    if (error) {
      logger.error('Error fetching flow', { flowId, error });
      return null;
    }

    return data;
  }

  /**
   * Execute a bot flow
   */
  private async executeFlow(
    conversation: Conversation,
    flow: BotFlow,
    userInput: string,
    interactiveResponse?: any
  ): Promise<void> {
    try {
      // Start flow execution tracking
      const executionId = `exec_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      await supabase!.from('bot_flow_executions').insert({
        id: executionId,
        workspace_id: this.workspaceId,
        flow_id: flow.id,
        conversation_id: conversation.id,
        status: 'running',
        started_at: new Date().toISOString(),
        nodes_visited: []
      });

      // Determine starting node
      let currentNodeId: string | null = null;

      if (interactiveResponse) {
        // Find next node based on button/list selection
        const buttonId = interactiveResponse.button_reply?.id || interactiveResponse.list_reply?.id;
        currentNodeId = await this.findNextNodeFromButton(flow, conversation.current_node_id!, buttonId);
      } else {
        // Start from START node
        currentNodeId = this.findStartNode(flow);
      }

      if (!currentNodeId) {
        logger.warn('No starting node found', { flowId: flow.id });
        return;
      }

      // Update conversation
      await supabase!
        .from('bot_conversations')
        .update({
          current_flow_id: flow.id,
          current_node_id: currentNodeId
        })
        .eq('id', conversation.id);

      // Execute nodes
      const nodesVisited: string[] = [];
      let maxIterations = 50; // Prevent infinite loops

      while (currentNodeId && maxIterations > 0) {
        const node = flow.flow_data.nodes.find(n => n.id === currentNodeId);
        
        if (!node) {
          logger.warn('Node not found', { nodeId: currentNodeId });
          break;
        }

        nodesVisited.push(currentNodeId);
        logger.info('Executing node', { nodeId: currentNodeId, type: node.type });

        // Execute node and get next node ID
        const nextNodeId = await this.executeNode(
          conversation,
          flow,
          node,
          userInput,
          interactiveResponse
        );

        currentNodeId = nextNodeId;
        maxIterations--;

        // Update conversation state
        await supabase!
          .from('bot_conversations')
          .update({ current_node_id: currentNodeId })
          .eq('id', conversation.id);

        // If we reach an END node or no next node, complete the flow
        if (!currentNodeId || node.type === 'END') {
          await supabase!
            .from('bot_conversations')
            .update({
              status: 'closed',
              closed_at: new Date().toISOString(),
              closed_by: 'bot'
            })
            .eq('id', conversation.id);

          await supabase!
            .from('bot_flow_executions')
            .update({
              status: 'completed',
              completed_at: new Date().toISOString(),
              nodes_visited: nodesVisited
            })
            .eq('id', executionId);

          break;
        }
      }

      if (maxIterations === 0) {
        logger.error('Flow execution exceeded max iterations', { flowId: flow.id });
      }

    } catch (error: any) {
      logger.error('Error executing flow', { error: error.message, stack: error.stack });
      throw error;
    }
  }

  /**
   * Find START node in flow
   */
  private findStartNode(flow: BotFlow): string | null {
    const startNode = flow.flow_data.nodes.find(n => n.type === 'START');
    return startNode?.id || null;
  }

  /**
   * Find next node from button selection
   */
  private async findNextNodeFromButton(
    flow: BotFlow,
    currentNodeId: string,
    buttonId: string
  ): Promise<string | null> {
    const currentNode = flow.flow_data.nodes.find(n => n.id === currentNodeId);
    
    if (!currentNode) return null;

    // For BUTTON_MENU nodes, find the button and its target
    if (currentNode.type === 'BUTTON_MENU' && currentNode.data.buttons) {
      const button = currentNode.data.buttons.find((b: any) => b.id === buttonId);
      if (button?.nextNodeId) {
        return button.nextNodeId;
      }
    }

    // For LIST_MENU nodes, find the row and its target
    if (currentNode.type === 'LIST_MENU' && currentNode.data.sections) {
      for (const section of currentNode.data.sections) {
        const row = section.rows?.find((r: any) => r.id === buttonId);
        if (row?.nextNodeId) {
          return row.nextNodeId;
        }
      }
    }

    // Fallback: find connection from current node
    const connection = flow.flow_data.connections.find(c => c.source === currentNodeId);
    return connection?.target || null;
  }

  /**
   * Execute a single node
   */
  private async executeNode(
    conversation: Conversation,
    flow: BotFlow,
    node: BotNode,
    userInput: string,
    interactiveResponse?: any
  ): Promise<string | null> {
    const phoneNumber = conversation.phone_number;

    console.log('EXECUTING NODE:', { 
      id: node.id, 
      type: node.type, 
      data: JSON.stringify(node.data) 
    });

    try {
      switch (node.type) {
        case 'START':
          // Just pass through to next node
          return this.findNextNode(flow, node.id);

        case 'SEND_MESSAGE':
        case 'MESSAGE': // Support frontend naming
          await this.executeSendMessage(phoneNumber, conversation, node);
          return this.findNextNode(flow, node.id);

        case 'MEDIA_MESSAGE':
          await this.executeMediaMessage(phoneNumber, conversation, node);
          return this.findNextNode(flow, node.id);

        case 'BUTTON_MENU':
        case 'BUTTONS': // Support frontend naming
          await this.executeButtonMenu(phoneNumber, conversation, node);
          // Don't auto-advance - wait for user to click button
          return null;

        case 'QUICK_REPLY':
          await this.executeQuickReply(phoneNumber, conversation, node);
          return null;

        case 'LIST_MENU':
          await this.executeListMenu(phoneNumber, conversation, node);
          // Don't auto-advance - wait for user to select from list
          return null;

        case 'CONDITION_BRANCH':
          return await this.executeConditionBranch(conversation, flow, node);

        case 'API_CALL':
          return await this.executeApiCall(conversation, flow, node);

        case 'CAPTURE_INPUT':
          return await this.executeCaptureInput(conversation, flow, node, userInput);

        case 'DELAY':
          await this.executeDelay(node);
          return this.findNextNode(flow, node.id);

        case 'ASSIGN_AGENT':
          await this.executeAssignAgent(conversation, node);
          return null; // Stop bot flow

        case 'ADD_TAG':
        case 'REMOVE_TAG':
          await this.executeTagAction(conversation, node);
          return this.findNextNode(flow, node.id);

        case 'END':
          await this.executeEnd(phoneNumber, conversation, node);
          return null; // End flow

        default:
          logger.warn('Unknown node type', { type: node.type });
          return this.findNextNode(flow, node.id);
      }
    } catch (error: any) {
      logger.error('Error executing node', { nodeId: node.id, error: error.message, stack: error.stack });
      console.error('NODE EXECUTION ERROR:', error);
      
      // Check for error path
      const errorConnection = flow.flow_data.connections.find(
        c => c.source === node.id && c.sourceHandle === 'error'
      );
      
      if (errorConnection) {
        return errorConnection.target;
      }
      
      throw error;
    }
  }

  /**
   * Find next node from connections
   */
  private findNextNode(flow: BotFlow, currentNodeId: string, handle?: string): string | null {
    const connection = flow.flow_data.connections.find(c => {
      if (handle) {
        return c.source === currentNodeId && c.sourceHandle === handle;
      }
      return c.source === currentNodeId;
    });

    console.log('FINDING NEXT NODE:', { 
      currentNodeId, 
      handle,
      foundConnection: !!connection,
      connectionTarget: connection?.target,
      allConnections: flow.flow_data.connections.map(c => ({ from: c.source, to: c.target }))
    });

    return connection?.target || null;
  }

  /**
   * Execute SEND_MESSAGE node
   */
  private async executeSendMessage(
    phoneNumber: string,
    conversation: Conversation,
    node: BotNode
  ): Promise<void> {
    const message = this.interpolateVariables(node.data.message || '', conversation.session_data);
    
    const response = await this.wabaService.sendTextMessage(phoneNumber, message);
    
    await this.saveMessage({
      conversation_id: conversation.id,
      workspace_id: this.workspaceId,
      direction: 'outbound',
      message_type: 'text',
      content: message,
      metadata: { node_id: node.id, waba_message_id: response.messages[0].id },
      status: 'sent'
    });
  }

  /**
   * Execute MEDIA_MESSAGE node
   */
  private async executeMediaMessage(
    phoneNumber: string,
    conversation: Conversation,
    node: BotNode
  ): Promise<void> {
    const { mediaType, mediaUrl, caption } = node.data;
    
    const interpolatedCaption = caption 
      ? this.interpolateVariables(caption, conversation.session_data)
      : undefined;

    const response = await this.wabaService.sendMediaMessage(
      phoneNumber,
      mediaType,
      mediaUrl,
      interpolatedCaption
    );

    await this.saveMessage({
      conversation_id: conversation.id,
      workspace_id: this.workspaceId,
      direction: 'outbound',
      message_type: mediaType,
      content: interpolatedCaption || '',
      media_url: mediaUrl,
      metadata: { node_id: node.id, waba_message_id: response.messages[0].id },
      status: 'sent'
    });
  }

  /**
   * Execute BUTTON_MENU node
   */
  private async executeButtonMenu(
    phoneNumber: string,
    conversation: Conversation,
    node: BotNode
  ): Promise<void> {
    const message = this.interpolateVariables(node.data.message || '', conversation.session_data);
    const buttons = node.data.buttons || [];

    if (buttons.length === 0 || buttons.length > 3) {
      throw new Error('Button menu must have 1-3 buttons');
    }

    const response = await this.wabaService.sendButtonMessage(
      phoneNumber,
      message,
      buttons.map((b: any) => ({ id: b.id, title: b.text })),
      node.data.header,
      node.data.footer
    );

    await this.saveMessage({
      conversation_id: conversation.id,
      workspace_id: this.workspaceId,
      direction: 'outbound',
      message_type: 'interactive',
      content: message,
      metadata: { 
        node_id: node.id, 
        buttons,
        waba_message_id: response.messages[0].id 
      },
      status: 'sent'
    });
  }

  /**
   * Execute QUICK_REPLY node (using buttons for WhatsApp)
   */
  private async executeQuickReply(
    phoneNumber: string,
    conversation: Conversation,
    node: BotNode
  ): Promise<void> {
    // Quick replies are implemented as buttons in WhatsApp
    await this.executeButtonMenu(phoneNumber, conversation, node);
  }

  /**
   * Execute LIST_MENU node
   */
  private async executeListMenu(
    phoneNumber: string,
    conversation: Conversation,
    node: BotNode
  ): Promise<void> {
    const message = this.interpolateVariables(node.data.message || '', conversation.session_data);
    const sections = node.data.sections || [];
    const buttonText = node.data.buttonText || 'View Options';

    const response = await this.wabaService.sendListMessage(
      phoneNumber,
      message,
      buttonText,
      sections,
      node.data.header,
      node.data.footer
    );

    await this.saveMessage({
      conversation_id: conversation.id,
      workspace_id: this.workspaceId,
      direction: 'outbound',
      message_type: 'interactive',
      content: message,
      metadata: { 
        node_id: node.id, 
        sections,
        waba_message_id: response.messages[0].id 
      },
      status: 'sent'
    });
  }

  /**
   * Execute CONDITION_BRANCH node
   */
  private async executeConditionBranch(
    conversation: Conversation,
    flow: BotFlow,
    node: BotNode
  ): Promise<string | null> {
    const conditions = node.data.conditions || [];

    for (const condition of conditions) {
      const variableValue = conversation.session_data[condition.variable];
      const compareValue = condition.value;

      let result = false;

      switch (condition.operator) {
        case '==':
        case '=':
          result = variableValue == compareValue;
          break;
        case '!=':
          result = variableValue != compareValue;
          break;
        case '>':
          result = Number(variableValue) > Number(compareValue);
          break;
        case '<':
          result = Number(variableValue) < Number(compareValue);
          break;
        case '>=':
          result = Number(variableValue) >= Number(compareValue);
          break;
        case '<=':
          result = Number(variableValue) <= Number(compareValue);
          break;
        case 'contains':
          result = String(variableValue).includes(String(compareValue));
          break;
      }

      if (result) {
        // Find 'true' or condition-specific path
        return this.findNextNode(flow, node.id, 'true') || 
               this.findNextNode(flow, node.id, condition.id);
      }
    }

    // No conditions met - take 'false' path
    return this.findNextNode(flow, node.id, 'false');
  }

  /**
   * Execute API_CALL node
   */
  private async executeApiCall(
    conversation: Conversation,
    flow: BotFlow,
    node: BotNode
  ): Promise<string | null> {
    try {
      const { url, method, headers, body } = node.data;

      const interpolatedUrl = this.interpolateVariables(url, conversation.session_data);
      const interpolatedBody = body ? JSON.parse(
        this.interpolateVariables(JSON.stringify(body), conversation.session_data)
      ) : undefined;

      const response = await axios({
        method: method || 'GET',
        url: interpolatedUrl,
        headers: headers || {},
        data: interpolatedBody
      });

      // Store response in session data
      conversation.session_data[`api_response_${node.id}`] = response.data;
      
      await supabase!
        .from('bot_conversations')
        .update({ session_data: conversation.session_data })
        .eq('id', conversation.id);

      // Take success path
      return this.findNextNode(flow, node.id, 'success');

    } catch (error: any) {
      logger.error('API call failed', { nodeId: node.id, error: error.message });
      
      // Store error in session data
      conversation.session_data[`api_error_${node.id}`] = error.message;
      
      await supabase!
        .from('bot_conversations')
        .update({ session_data: conversation.session_data })
        .eq('id', conversation.id);

      // Take error path
      return this.findNextNode(flow, node.id, 'error');
    }
  }

  /**
   * Execute CAPTURE_INPUT node
   */
  private async executeCaptureInput(
    conversation: Conversation,
    flow: BotFlow,
    node: BotNode,
    userInput: string
  ): Promise<string | null> {
    const { variableName, validationType, validationPattern } = node.data;

    let isValid = true;
    let errorMessage = '';

    // Validate input
    if (validationType === 'email') {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      isValid = emailRegex.test(userInput);
      errorMessage = 'Please provide a valid email address.';
    } else if (validationType === 'phone') {
      const phoneRegex = /^\+?[\d\s-()]+$/;
      isValid = phoneRegex.test(userInput) && userInput.replace(/\D/g, '').length >= 10;
      errorMessage = 'Please provide a valid phone number.';
    } else if (validationType === 'number') {
      isValid = !isNaN(Number(userInput));
      errorMessage = 'Please provide a valid number.';
    } else if (validationType === 'regex' && validationPattern) {
      const regex = new RegExp(validationPattern);
      isValid = regex.test(userInput);
      errorMessage = 'Input does not match the required format.';
    }

    if (isValid) {
      // Store in session data
      conversation.session_data[variableName] = userInput;
      
      await supabase!
        .from('bot_conversations')
        .update({ session_data: conversation.session_data })
        .eq('id', conversation.id);

      // Take valid path
      return this.findNextNode(flow, node.id, 'valid');
    } else {
      // Send error message and take invalid path
      if (node.data.errorMessage || errorMessage) {
        await this.wabaService.sendTextMessage(
          conversation.phone_number,
          node.data.errorMessage || errorMessage
        );
      }

      return this.findNextNode(flow, node.id, 'invalid');
    }
  }

  /**
   * Execute DELAY node
   */
  private async executeDelay(node: BotNode): Promise<void> {
    const delaySeconds = node.data.delay || 0;
    if (delaySeconds > 0) {
      await new Promise(resolve => setTimeout(resolve, delaySeconds * 1000));
    }
  }

  /**
   * Execute ASSIGN_AGENT node
   */
  private async executeAssignAgent(
    conversation: Conversation,
    node: BotNode
  ): Promise<void> {
    await supabase!
      .from('bot_conversations')
      .update({
        status: 'transferred',
        session_data: {
          ...conversation.session_data,
          assigned_agent: node.data.agentId || 'any',
          transfer_reason: node.data.reason || 'User requested human agent'
        }
      })
      .eq('id', conversation.id);

    // Send transfer message
    if (node.data.message) {
      await this.wabaService.sendTextMessage(
        conversation.phone_number,
        this.interpolateVariables(node.data.message, conversation.session_data)
      );
    }
  }

  /**
   * Execute ADD_TAG or REMOVE_TAG node
   */
  private async executeTagAction(
    conversation: Conversation,
    node: BotNode
  ): Promise<void> {
    const tags = conversation.session_data.tags || [];
    const tag = node.data.tag;

    if (node.type === 'ADD_TAG' && !tags.includes(tag)) {
      tags.push(tag);
    } else if (node.type === 'REMOVE_TAG') {
      const index = tags.indexOf(tag);
      if (index > -1) tags.splice(index, 1);
    }

    conversation.session_data.tags = tags;

    await supabase!
      .from('bot_conversations')
      .update({ session_data: conversation.session_data })
      .eq('id', conversation.id);
  }

  /**
   * Execute END node
   */
  private async executeEnd(
    phoneNumber: string,
    conversation: Conversation,
    node: BotNode
  ): Promise<void> {
    if (node.data.message) {
      const message = this.interpolateVariables(node.data.message, conversation.session_data);
      await this.wabaService.sendTextMessage(phoneNumber, message);
    }
  }

  /**
   * Interpolate variables in text
   */
  private interpolateVariables(text: string, sessionData: any): string {
    return text.replace(/\{\{(\w+)\}\}/g, (match, varName) => {
      return sessionData[varName] !== undefined ? String(sessionData[varName]) : match;
    });
  }

  /**
   * Save message to database
   */
  private async saveMessage(message: any): Promise<void> {
    const messageId = `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    await supabase!.from('bot_messages').insert({
      id: messageId,
      sent_at: new Date().toISOString(),
      ...message
    });
  }
}
