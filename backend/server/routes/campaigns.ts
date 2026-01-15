import express from 'express';
import { supabaseClient as supabase } from '../supabase-service';

const router = express.Router();

// Get all campaigns for a workspace
router.get('/', async (req, res) => {
  try {
    const { workspace_id } = req.query;

    if (!workspace_id) {
      return res.status(400).json({ error: 'workspace_id is required' });
    }

    const { data, error } = await supabase!
      .from('campaigns')
      .select('*')
      .eq('workspace_id', workspace_id)
      .order('created_at', { ascending: false });

    if (error) throw error;

    res.json(data || []);
  } catch (error: any) {
    console.error('Error fetching campaigns:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get single campaign
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { workspace_id } = req.query;

    const { data, error } = await supabase!
      .from('campaigns')
      .select('*')
      .eq('id', id)
      .eq('workspace_id', workspace_id)
      .single();

    if (error) throw error;

    res.json(data);
  } catch (error: any) {
    console.error('Error fetching campaign:', error);
    res.status(500).json({ error: error.message });
  }
});

// Create campaign
router.post('/', async (req, res) => {
  try {
    const campaignData = req.body;

    const { data, error} = await supabase!
      .from('campaigns')
      .insert(campaignData)
      .select()
      .single();

    if (error) throw error;

    res.status(201).json(data);
  } catch (error: any) {
    console.error('Error creating campaign:', error);
    res.status(500).json({ error: error.message });
  }
});

// Update campaign
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    const { data, error } = await supabase!
      .from('campaigns')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;

    res.json(data);
  } catch (error: any) {
    console.error('Error updating campaign:', error);
    res.status(500).json({ error: error.message });
  }
});

// Delete campaign
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const { error } = await supabase!
      .from('campaigns')
      .delete()
      .eq('id', id);

    if (error) throw error;

    res.json({ success: true });
  } catch (error: any) {
    console.error('Error deleting campaign:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get campaign recipients
router.get('/:id/recipients', async (req, res) => {
  try {
    const { id } = req.params;

    const { data, error } = await supabase!
      .from('campaign_recipients')
      .select('*')
      .eq('campaign_id', id)
      .order('created_at', { ascending: false });

    if (error) throw error;

    res.json(data || []);
  } catch (error: any) {
    console.error('Error fetching recipients:', error);
    res.status(500).json({ error: error.message });
  }
});

// Create campaign recipient
router.post('/:id/recipients', async (req, res) => {
  try {
    const { id } = req.params;
    const recipientData = {
      ...req.body,
      campaign_id: id,
    };

    const { data, error } = await supabase!
      .from('campaign_recipients')
      .insert(recipientData)
      .select()
      .single();

    if (error) throw error;

    res.status(201).json(data);
  } catch (error: any) {
    console.error('Error creating recipient:', error);
    res.status(500).json({ error: error.message });
  }
});

// Update recipient status
router.patch('/:campaign_id/recipients/:recipient_id', async (req, res) => {
  try {
    const { recipient_id } = req.params;
    const updateData = req.body;

    const { data, error } = await supabase!
      .from('campaign_recipients')
      .update(updateData)
      .eq('id', recipient_id)
      .select()
      .single();

    if (error) throw error;

    res.json(data);
  } catch (error: any) {
    console.error('Error updating recipient:', error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
