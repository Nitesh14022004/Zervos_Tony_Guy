import type { Express } from "express";
import { supabaseClient as supabase } from "../supabase-service";

export function registerBotRoutes(app: Express) {
  // GET /api/bot/conversations - Get all conversations
  app.get("/api/bot/conversations", async (req, res) => {
    try {
      const { workspace_id } = req.query;
      
      if (!workspace_id) {
        return res.status(400).json({ error: 'workspace_id is required' });
      }

      const { data, error } = await supabase!
        .from('bot_conversations')
        .select('*')
        .eq('workspace_id', workspace_id)
        .order('started_at', { ascending: false });

      if (error) throw error;

      res.json(data || []);
    } catch (error: any) {
      console.error('Error fetching conversations:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // GET /api/bot/conversations/:id - Get single conversation with messages
  app.get("/api/bot/conversations/:id", async (req, res) => {
    try {
      const { workspace_id } = req.query;

      const { data: conversation, error: convError } = await supabase!
        .from('bot_conversations')
        .select('*')
        .eq('id', req.params.id)
        .eq('workspace_id', workspace_id)
        .single();

      if (convError) throw convError;

      const { data: messages, error: msgError } = await supabase!
        .from('bot_messages')
        .select('*')
        .eq('conversation_id', req.params.id)
        .order('sent_at', { ascending: true });

      if (msgError) throw msgError;

      res.json({
        ...conversation,
        messages: messages || []
      });
    } catch (error: any) {
      console.error('Error fetching conversation:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // POST /api/bot/conversations/:id/close - Close conversation
  app.post("/api/bot/conversations/:id/close", async (req, res) => {
    try {
      res.json({ success: true });
    } catch (error: any) {
      console.error('Error closing conversation:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // GET /api/bot/analytics - Get bot analytics
  app.get("/api/bot/analytics", async (req, res) => {
    try {
      const { workspace_id } = req.query;

      if (!workspace_id) {
        return res.status(400).json({ error: 'workspace_id is required' });
      }

      // Get conversation counts
      const { data: conversations } = await supabase!
        .from('bot_conversations')
        .select('id, status')
        .eq('workspace_id', workspace_id);

      const totalConversations = conversations?.length || 0;
      const activeConversations = conversations?.filter(c => c.status === 'active').length || 0;
      const completedConversations = conversations?.filter(c => c.status === 'closed').length || 0;

      // Get message counts
      const { data: messages } = await supabase!
        .from('bot_messages')
        .select('id, direction')
        .eq('workspace_id', workspace_id);

      const totalMessages = messages?.length || 0;
      const inboundMessages = messages?.filter(m => m.direction === 'inbound').length || 0;
      const outboundMessages = messages?.filter(m => m.direction === 'outbound').length || 0;

      // Get flow stats
      const { data: flows } = await supabase!
        .from('bot_flows')
        .select('id, name')
        .eq('workspace_id', workspace_id);

      const { data: executions } = await supabase!
        .from('bot_flow_executions')
        .select('id, flow_id, status')
        .eq('workspace_id', workspace_id);

      const flowStats = (flows || []).map(f => {
        const flowExecs = executions?.filter(e => e.flow_id === f.id) || [];
        const started = flowExecs.length;
        const completed = flowExecs.filter(e => e.status === 'completed').length;
        const completionRate = started > 0 ? `${Math.round((completed / started) * 100)}%` : '0%';

        return {
          flowId: f.id,
          flowName: f.name,
          started,
          completed,
          completionRate
        };
      });

      res.json({
        totalConversations,
        activeConversations,
        completedConversations,
        totalMessages,
        inboundMessages,
        outboundMessages,
        flowStats,
        recentActivity: []
      });
    } catch (error: any) {
      console.error('Error fetching analytics:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // GET /api/bot/flows - Get all bot flows
  app.get("/api/bot/flows", async (req, res) => {
    try {
      const { workspace_id } = req.query;

      if (!workspace_id) {
        return res.status(400).json({ error: 'workspace_id is required' });
      }

      const { data, error } = await supabase!
        .from('bot_flows')
        .select('*')
        .eq('workspace_id', workspace_id)
        .order('created_at', { ascending: false });

      if (error) throw error;

      // Map to frontend format
      const mappedFlows = (data || []).map(flow => ({
        id: flow.id,
        name: flow.name,
        description: flow.description,
        triggerType: flow.trigger_type,
        triggerValue: flow.trigger_value,
        isActive: flow.is_active,
        flowData: flow.flow_data,
        createdAt: flow.created_at,
        updatedAt: flow.updated_at
      }));

      res.json(mappedFlows);
    } catch (error: any) {
      console.error('Error fetching flows:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // POST /api/bot/flows - Create new bot flow
  app.post("/api/bot/flows", async (req, res) => {
    try {
      const { workspace_id } = req.body;

      if (!workspace_id) {
        return res.status(400).json({ error: 'workspace_id is required' });
      }

      const flow = {
        id: `flow_${Date.now()}`,
        workspace_id,
        name: req.body.name || 'Untitled Flow',
        description: req.body.description || '',
        trigger_type: req.body.triggerType || '',
        trigger_value: req.body.triggerValue || '',
        is_active: req.body.isActive === 'true' || req.body.isActive === true,
        flow_data: req.body.flowData || { nodes: [], connections: [], variables: [], triggers: [] },
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };

      const { data, error } = await supabase!
        .from('bot_flows')
        .insert(flow)
        .select()
        .single();

      if (error) throw error;

      console.log('✅ Flow created:', data.name, 'ID:', data.id);
      
      // Map to frontend format
      const responseFlow = {
        id: data.id,
        name: data.name,
        description: data.description,
        triggerType: data.trigger_type,
        triggerValue: data.trigger_value,
        isActive: data.is_active,
        flowData: data.flow_data,
        createdAt: data.created_at,
        updatedAt: data.updated_at
      };

      res.json(responseFlow);
    } catch (error: any) {
      console.error('Error creating flow:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // GET /api/bot/flows/:id - Get single flow
  app.get("/api/bot/flows/:id", async (req, res) => {
    try {
      const { workspace_id } = req.query;

      const { data, error } = await supabase!
        .from('bot_flows')
        .select('*')
        .eq('id', req.params.id)
        .eq('workspace_id', workspace_id)
        .single();

      if (error) {
        if (error.code === 'PGRST116') {
          return res.status(404).json({ error: 'Flow not found' });
        }
        throw error;
      }

      // Map to frontend format
      const responseFlow = {
        id: data.id,
        name: data.name,
        description: data.description,
        triggerType: data.trigger_type,
        triggerValue: data.trigger_value,
        isActive: data.is_active,
        flowData: data.flow_data,
        createdAt: data.created_at,
        updatedAt: data.updated_at
      };

      res.json(responseFlow);
    } catch (error: any) {
      console.error('Error fetching flow:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // PUT /api/bot/flows/:id - Update flow
  app.put("/api/bot/flows/:id", async (req, res) => {
    try {
      const { workspace_id } = req.body;

      const updateData = {
        name: req.body.name,
        description: req.body.description,
        trigger_type: req.body.triggerType,
        trigger_value: req.body.triggerValue,
        is_active: req.body.isActive !== undefined ? req.body.isActive : undefined,
        flow_data: req.body.flowData,
        updated_at: new Date().toISOString()
      } as any;

      // Remove undefined values
      Object.keys(updateData).forEach(key => 
        updateData[key] === undefined && delete updateData[key]
      );

      const { data, error } = await supabase!
        .from('bot_flows')
        .update(updateData)
        .eq('id', req.params.id)
        .eq('workspace_id', workspace_id)
        .select()
        .single();

      if (error) {
        if (error.code === 'PGRST116') {
          return res.status(404).json({ error: 'Flow not found' });
        }
        throw error;
      }

      console.log('✅ Flow updated:', data.name, 'ID:', req.params.id);

      // Map to frontend format
      const responseFlow = {
        id: data.id,
        name: data.name,
        description: data.description,
        triggerType: data.trigger_type,
        triggerValue: data.trigger_value,
        isActive: data.is_active,
        flowData: data.flow_data,
        createdAt: data.created_at,
        updatedAt: data.updated_at
      };

      res.json(responseFlow);
    } catch (error: any) {
      console.error('Error updating flow:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // PATCH /api/bot/flows/:id - Partial update flow
  app.patch("/api/bot/flows/:id", async (req, res) => {
    try {
      const { workspace_id } = req.body;

      console.log('📝 PATCH request received:', {
        flowId: req.params.id,
        workspace_id,
        isActive: req.body.isActive,
        isActiveType: typeof req.body.isActive
      });

      const updateData: any = {
        updated_at: new Date().toISOString()
      };

      if (req.body.name !== undefined) updateData.name = req.body.name;
      if (req.body.description !== undefined) updateData.description = req.body.description;
      if (req.body.triggerType !== undefined) updateData.trigger_type = req.body.triggerType;
      if (req.body.triggerValue !== undefined) updateData.trigger_value = req.body.triggerValue;
      if (req.body.isActive !== undefined) updateData.is_active = req.body.isActive;
      if (req.body.flowData !== undefined) updateData.flow_data = req.body.flowData;

      console.log('💾 Updating database with:', updateData);

      const { data, error } = await supabase!
        .from('bot_flows')
        .update(updateData)
        .eq('id', req.params.id)
        .eq('workspace_id', workspace_id)
        .select()
        .single();

      if (error) {
        if (error.code === 'PGRST116') {
          return res.status(404).json({ error: 'Flow not found' });
        }
        throw error;
      }

      console.log('✅ Flow patched:', data.name, 'ID:', req.params.id);

      // Map to frontend format
      const responseFlow = {
        id: data.id,
        name: data.name,
        description: data.description,
        triggerType: data.trigger_type,
        triggerValue: data.trigger_value,
        isActive: data.is_active,
        flowData: data.flow_data,
        createdAt: data.created_at,
        updatedAt: data.updated_at
      };

      res.json(responseFlow);
    } catch (error: any) {
      console.error('Error updating flow:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // DELETE /api/bot/flows/:id - Delete flow
  app.delete("/api/bot/flows/:id", async (req, res) => {
    try {
      const { workspace_id } = req.query;

      const { error } = await supabase!
        .from('bot_flows')
        .delete()
        .eq('id', req.params.id)
        .eq('workspace_id', workspace_id);

      if (error) throw error;

      console.log('✅ Flow deleted, ID:', req.params.id);
      res.json({ success: true });
    } catch (error: any) {
      console.error('Error deleting flow:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // POST /api/bot/conversations/:id/close - Close conversation
  app.post("/api/bot/conversations/:id/close", async (req, res) => {
    try {
      const { workspace_id } = req.body;

      const { data, error } = await supabase!
        .from('bot_conversations')
        .update({
          status: 'closed',
          closed_at: new Date().toISOString(),
          closed_by: req.body.closed_by || 'manual'
        })
        .eq('id', req.params.id)
        .eq('workspace_id', workspace_id)
        .select()
        .single();

      if (error) throw error;

      res.json({ success: true, conversation: data });
    } catch (error: any) {
      console.error('Error closing conversation:', error);
      res.status(500).json({ error: error.message });
    }
  });
}
