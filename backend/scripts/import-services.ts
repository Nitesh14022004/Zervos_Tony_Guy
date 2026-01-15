import fs from 'fs';
import path from 'path';
import { createClient } from '@supabase/supabase-js';

/**
 * Script to bulk import services from CSV to Supabase
 * CSV format: Commodity Code, Commodity Name, ..., Sale price, Tax1, ...
 */

const supabaseUrl = process.env.SUPABASE_URL || '';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('❌ Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey);

// Hardcoded workspace ID - update this to match your workspace
const WORKSPACE_ID = 'c5a6bff9-ca6d-492c-88c9-ee3f9b03a85a'; // Update with your actual workspace ID

async function importServices() {
  try {
    console.log('📖 Reading CSV file...');
    
    // Read the CSV file
    const csvPath = path.join(__dirname, '../../csv_samples/sample-services.csv');
    const csvContent = fs.readFileSync(csvPath, 'utf-8');
    const lines = csvContent.split('\n').filter(line => line.trim());

    // Skip header row and parse CSV
    const services = [];
    
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i];
      const values = line.split(',').map(v => v.trim());

      if (values.length < 5) continue;

      const code = values[0];
      const name = values[1];
      const barcode = values[2] || null;
      const skuCode = values[3] || null;
      const skuName = values[4] || null;
      const tags = values[5] || null;
      const description = values[6] || null;
      const commodityType = values[7] || 'Services';
      const unit = values[8] || null;
      const commodityGroup = values[9] || 'Services';
      const subgroup = values[10] || null;
      const profitRate = values[11] ? parseInt(values[11]) : 0;
      const purchasePrice = values[12] ? parseInt(values[12]) : 0;
      const salePrice = values[13] ? parseInt(values[13]) : 0; // This is the price
      const tax1 = values[14] || 'GST 5%';

      // Extract price - convert from string like "486" to integer
      let price = salePrice;
      if (price === 0 || isNaN(price)) {
        // Try to get price from nearby values
        price = purchasePrice || 0;
      }

      if (!name) continue;

      services.push({
        workspace_id: WORKSPACE_ID,
        name: name,
        description: description || `${commodityType} - ${commodityGroup}`,
        price: price, // Store in paise (convert to rupees * 100 if needed)
        duration: null, // No duration in CSV
        category: commodityGroup || 'Services',
        status: 'active',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });
    }

    console.log(`✅ Parsed ${services.length} services from CSV`);

    // Batch insert services
    const batchSize = 100;
    let inserted = 0;
    let errors = 0;

    for (let i = 0; i < services.length; i += batchSize) {
      const batch = services.slice(i, i + batchSize);
      
      console.log(`📦 Inserting batch ${Math.floor(i / batchSize) + 1}/${Math.ceil(services.length / batchSize)}...`);

      const { data, error } = await supabase
        .from('services')
        .insert(batch)
        .select();

      if (error) {
        console.error(`❌ Error inserting batch:`, error);
        errors += batch.length;
      } else {
        inserted += data?.length || 0;
        console.log(`✅ Inserted ${data?.length || 0} services`);
      }
    }

    console.log(`\n✅ Import complete!`);
    console.log(`   Total inserted: ${inserted}`);
    console.log(`   Total errors: ${errors}`);
    console.log(`   Workspace ID: ${WORKSPACE_ID}`);

  } catch (error: any) {
    console.error('❌ Import failed:', error);
    process.exit(1);
  }
}

importServices();
