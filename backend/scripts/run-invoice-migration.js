import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '../../.env') });

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('❌ Missing SUPABASE_URL or SUPABASE_KEY in .env file');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey);

async function runMigration() {
  console.log('🚀 Running Invoice Migration (0019_invoices_pos_integration.sql)');
  console.log('📍 Supabase URL:', supabaseUrl);
  
  const migrationPath = path.join(__dirname, '../migrations/0019_invoices_pos_integration.sql');
  const sql = fs.readFileSync(migrationPath, 'utf-8');

  console.log('\n📄 Migration SQL preview:');
  console.log(sql.substring(0, 300) + '...\n');

  console.log('⚠️  IMPORTANT: This migration will DROP the existing invoices table!');
  console.log('⚠️  Make sure you have backed up any important data.\n');

  try {
    // Execute the SQL directly via REST API
    const response = await fetch(`${supabaseUrl}/rest/v1/rpc/exec_sql`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${supabaseServiceKey}`,
        'apikey': supabaseServiceKey,
      },
      body: JSON.stringify({ query: sql }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Migration failed: ${response.status} - ${error}`);
    }

    console.log('✅ Migration completed successfully!');
    console.log('\n📋 Next steps:');
    console.log('  1. Restart your backend server');
    console.log('  2. Complete a POS transaction');
    console.log('  3. Check that an invoice was created');
    console.log('  4. View invoices page to see all invoices\n');

  } catch (error) {
    console.error('\n❌ Migration failed:', error.message);
    console.log('\n💡 Alternative: Run migration manually via Supabase Dashboard SQL Editor');
    console.log('   1. Go to: https://supabase.com/dashboard/project/[your-project]/sql');
    console.log('   2. Copy the SQL from: backend/migrations/0019_invoices_pos_integration.sql');
    console.log('   3. Paste and click "Run"\n');
    process.exit(1);
  }
}

runMigration();
