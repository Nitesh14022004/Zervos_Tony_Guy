/**
 * Run migration 0018: Add billing details to subscriptions table
 * 
 * This migration adds email, phone, gst_number, and company_name columns
 * to the subscriptions table to store customer billing information.
 */

import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

// Get __dirname in ESM
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load environment variables
dotenv.config();

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Missing Supabase environment variables');
  console.error('   Please set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in your .env file');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function runMigration() {
  try {
    console.log('🚀 Running migration 0018: Add billing details to subscriptions...\n');

    // Read the migration file
    const migrationPath = join(__dirname, '../migrations/0018_add_billing_details_to_subscriptions.sql');
    const migrationSQL = readFileSync(migrationPath, 'utf-8');

    console.log('📄 Migration SQL:');
    console.log(migrationSQL);
    console.log('\n');

    // Execute the migration
    const { data, error } = await supabase.rpc('exec_sql', { sql: migrationSQL });

    if (error) {
      console.error('❌ Migration failed:', error);
      process.exit(1);
    }

    console.log('✅ Migration completed successfully!');
    console.log('\n📊 Changes applied:');
    console.log('   • Added email column to subscriptions');
    console.log('   • Added phone column to subscriptions');
    console.log('   • Added gst_number column to subscriptions');
    console.log('   • Added company_name column to subscriptions');
    console.log('   • Created index on email column');
    console.log('\n✨ Billing details will now be stored with subscriptions');

  } catch (err) {
    console.error('❌ Unexpected error:', err);
    process.exit(1);
  }
}

runMigration();
