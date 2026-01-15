import { createClient } from '@supabase/supabase-js';
import * as fs from 'fs';
import * as path from 'path';
import * as dotenv from 'dotenv';

// Load environment variables
dotenv.config({ path: path.join(__dirname, '../../.env') });

const supabaseUrl = process.env.SUPABASE_URL!;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY!;

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Missing SUPABASE_URL or SUPABASE_KEY in .env file');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function runMigration() {
  try {
    console.log('🚀 Running migration: 0023_create_pos_shifts_table.sql');
    
    const migrationPath = path.join(__dirname, '../migrations/0023_create_pos_shifts_table.sql');
    const sql = fs.readFileSync(migrationPath, 'utf-8');
    
    console.log('📝 Creating pos_shifts table with RLS policies...\n');

    // Split SQL into individual statements
    const statements = sql
      .split(';')
      .map(s => s.trim())
      .filter(s => s.length > 0 && !s.startsWith('--'));

    for (let i = 0; i < statements.length; i++) {
      const statement = statements[i];
      console.log(`\n[${i + 1}/${statements.length}] Executing statement...`);
      
      try {
        const { error } = await supabase.rpc('exec_sql', { 
          sql_query: statement + ';' 
        });
        
        if (error) {
          console.error('❌ Error:', error);
          throw error;
        }
        console.log('✅ Statement executed successfully');
      } catch (err) {
        console.error('❌ Failed to execute statement:', err);
        throw err;
      }
    }

    console.log('\n✅ Migration completed successfully!');
    console.log('\n📊 Next steps:');
    console.log('1. Refresh your POS page');
    console.log('2. Click "Start Shift" - team members should now appear');
    console.log('3. Start a shift and it will be saved to Supabase');
    console.log('4. Check "Shift History" to see all shifts\n');
    
  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  }
}

runMigration();
