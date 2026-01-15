import { apiRequest } from './queryClient';

export interface LocalStorageService {
  id: string;
  name: string;
  duration: string;
  price: string;
  actualPrice?: string;
  offerPrice?: string;
  barcode?: string;
  currency: string;
  description: string;
  category: string;
  isEnabled: boolean;
  createdAt: string;
}

export interface LocalStorageProduct {
  id: string;
  name: string;
  price: string;
  actualPrice?: string;
  offerPrice?: string;
  barcode?: string;
  currency: string;
  description: string;
  category: string;
  sku: string;
  stock: string;
  isEnabled: boolean;
  createdAt: string;
}

/**
 * Migrates services from localStorage to Supabase
 */
export async function migrateServicesToSupabase(workspaceId: string): Promise<boolean> {
  try {
    console.log('🔄 Starting services migration to Supabase for workspace:', workspaceId);

    // Get all localStorage keys for services
    const allKeys = Object.keys(localStorage);
    const serviceKeys = allKeys.filter(key => key.startsWith('zervos_services_'));

    if (serviceKeys.length === 0) {
      console.log('ℹ️ No services found in localStorage');
      return true;
    }

    let totalMigrated = 0;
    let totalFailed = 0;

    // Iterate through all service keys and migrate data
    for (const key of serviceKeys) {
      try {
        const storedData = localStorage.getItem(key);
        if (!storedData) continue;

        const services: LocalStorageService[] = JSON.parse(storedData);
        if (!Array.isArray(services)) continue;

        console.log(`📝 Found ${services.length} services in ${key}`);

        // Migrate each service to Supabase
        for (const service of services) {
          try {
            const priceInCents = Math.round(parseFloat(service.price || '0') * 100);
            const durationInMinutes = parseInt(service.duration) || 30;

            console.log(`📤 Migrating service: ${service.name}`);

            const response = await apiRequest('POST', '/api/services', {
              workspace_id: workspaceId,
              name: service.name,
              description: service.description || '',
              price: priceInCents,
              duration: durationInMinutes,
              category: service.category || 'General',
              status: service.isEnabled ? 'active' : 'inactive',
            });

            const result = await response.json();
            if (response.ok) {
              console.log(`✅ Service migrated: ${service.name}`);
              totalMigrated++;
            } else {
              console.error(`❌ Failed to migrate service ${service.name}:`, result);
              totalFailed++;
            }
          } catch (err) {
            console.error(`❌ Error migrating service ${service.name}:`, err);
            totalFailed++;
          }
        }

        // After successful migration, remove the localStorage entry
        localStorage.removeItem(key);
        console.log(`🗑️ Removed localStorage key: ${key}`);
      } catch (err) {
        console.error(`❌ Error processing localStorage key ${key}:`, err);
      }
    }

    console.log(`📊 Services migration complete: ${totalMigrated} migrated, ${totalFailed} failed`);
    return totalFailed === 0;
  } catch (err) {
    console.error('❌ Error during services migration:', err);
    return false;
  }
}

/**
 * Migrates products from localStorage to Supabase
 */
export async function migrateProductsToSupabase(workspaceId: string): Promise<boolean> {
  try {
    console.log('🔄 Starting products migration to Supabase for workspace:', workspaceId);

    // Get all localStorage keys for products
    const allKeys = Object.keys(localStorage);
    const productKeys = allKeys.filter(key => key.startsWith('zervos_products_'));

    if (productKeys.length === 0) {
      console.log('ℹ️ No products found in localStorage');
      return true;
    }

    let totalMigrated = 0;
    let totalFailed = 0;

    // Iterate through all product keys and migrate data
    for (const key of productKeys) {
      try {
        const storedData = localStorage.getItem(key);
        if (!storedData) continue;

        const products: LocalStorageProduct[] = JSON.parse(storedData);
        if (!Array.isArray(products)) continue;

        console.log(`📝 Found ${products.length} products in ${key}`);

        // Migrate each product to Supabase
        for (const product of products) {
          try {
            const priceInCents = Math.round(parseFloat(product.price || '0') * 100);
            const quantity = parseInt(product.stock) || 0;

            console.log(`📤 Migrating product: ${product.name}`);

            const response = await apiRequest('POST', '/api/products', {
              workspace_id: workspaceId,
              name: product.name,
              description: product.description || '',
              price: priceInCents,
              quantity: quantity,
              category: product.category || 'General',
              sku: product.sku || '',
              status: product.isEnabled ? 'active' : 'inactive',
            });

            const result = await response.json();
            if (response.ok) {
              console.log(`✅ Product migrated: ${product.name}`);
              totalMigrated++;
            } else {
              console.error(`❌ Failed to migrate product ${product.name}:`, result);
              totalFailed++;
            }
          } catch (err) {
            console.error(`❌ Error migrating product ${product.name}:`, err);
            totalFailed++;
          }
        }

        // After successful migration, remove the localStorage entry
        localStorage.removeItem(key);
        console.log(`🗑️ Removed localStorage key: ${key}`);
      } catch (err) {
        console.error(`❌ Error processing localStorage key ${key}:`, err);
      }
    }

    console.log(`📊 Products migration complete: ${totalMigrated} migrated, ${totalFailed} failed`);
    return totalFailed === 0;
  } catch (err) {
    console.error('❌ Error during products migration:', err);
    return false;
  }
}

/**
 * Checks if there's any localStorage data for services or products that needs migration
 */
export function hasDataToMigrate(): boolean {
  const allKeys = Object.keys(localStorage);
  const hasServices = allKeys.some(key => key.startsWith('zervos_services_'));
  const hasProducts = allKeys.some(key => key.startsWith('zervos_products_'));
  return hasServices || hasProducts;
}

/**
 * Gets migration statistics for UI display
 */
export function getMigrationStats(): { services: number; products: number } {
  const allKeys = Object.keys(localStorage);
  let serviceCount = 0;
  let productCount = 0;

  for (const key of allKeys) {
    try {
      if (key.startsWith('zervos_services_')) {
        const data = localStorage.getItem(key);
        if (data) {
          const parsed = JSON.parse(data);
          serviceCount += Array.isArray(parsed) ? parsed.length : 0;
        }
      } else if (key.startsWith('zervos_products_')) {
        const data = localStorage.getItem(key);
        if (data) {
          const parsed = JSON.parse(data);
          productCount += Array.isArray(parsed) ? parsed.length : 0;
        }
      }
    } catch (err) {
      console.error(`Error parsing ${key}:`, err);
    }
  }

  return { services: serviceCount, products: productCount };
}
