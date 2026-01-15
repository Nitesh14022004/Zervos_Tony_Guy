import { createClient } from "@supabase/supabase-js";
import { logger } from "./logger";

/**
 * Supabase client for database operations
 * Uses Supabase as the primary database for the application
 */

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  logger.warn("Supabase credentials not configured. Set SUPABASE_URL and SUPABASE_ANON_KEY");
}

/**
 * Supabase client for authenticated requests
 */
export const supabaseClient = supabaseUrl && supabaseAnonKey
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;

/**
 * Supabase service role client for admin operations
 * Use this only on the backend with proper authentication
 */
export const supabaseAdmin = supabaseUrl && supabaseServiceRoleKey
  ? createClient(supabaseUrl, supabaseServiceRoleKey)
  : null;

/**
 * Creates a Supabase client with the user's auth token for RLS
 * Use this in routes to respect Row Level Security policies
 */
export function createAuthenticatedClient(accessToken: string) {
  if (!supabaseUrl || !supabaseAnonKey) {
    return null;
  }
  
  const client = createClient(supabaseUrl, supabaseAnonKey, {
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  });
  
  return client;
}

/**
 * Test Supabase connection
 */
export async function testSupabaseConnection(): Promise<boolean> {
  try {
    if (!supabaseClient) {
      logger.error("Supabase client not initialized");
      return false;
    }

    const { data, error } = await supabaseClient
      .from("users")
      .select("id")
      .limit(1);

    if (error) {
      logger.error("Supabase connection test failed", {
        error: error.message,
      });
      return false;
    }

    logger.info("Supabase connection successful");
    return true;
  } catch (error) {
    logger.error("Supabase connection error", {
      error: error instanceof Error ? error.message : String(error),
    });
    return false;
  }
}

/**
 * Upload file to Supabase storage
 */
export async function uploadFileToSupabase(
  bucket: string,
  filePath: string,
  fileData: Buffer | Uint8Array | string,
  contentType?: string
) {
  try {
    if (!supabaseAdmin) {
      throw new Error("Supabase admin client not initialized");
    }

    const { data, error } = await supabaseAdmin.storage
      .from(bucket)
      .upload(filePath, fileData, {
        contentType: contentType || "application/octet-stream",
        upsert: true,
      });

    if (error) {
      logger.error("Failed to upload file to Supabase", {
        bucket,
        filePath,
        error: error.message,
      });
      throw error;
    }

    logger.info("File uploaded to Supabase", {
      bucket,
      filePath,
    });

    return data;
  } catch (error) {
    logger.error("Error uploading file", {
      error: error instanceof Error ? error.message : String(error),
    });
    throw error;
  }
}

/**
 * Download file from Supabase storage
 */
export async function downloadFileFromSupabase(
  bucket: string,
  filePath: string
) {
  try {
    if (!supabaseAdmin) {
      throw new Error("Supabase admin client not initialized");
    }

    const { data, error } = await supabaseAdmin.storage
      .from(bucket)
      .download(filePath);

    if (error) {
      logger.error("Failed to download file from Supabase", {
        bucket,
        filePath,
        error: error.message,
      });
      throw error;
    }

    return data;
  } catch (error) {
    logger.error("Error downloading file", {
      error: error instanceof Error ? error.message : String(error),
    });
    throw error;
  }
}

/**
 * Delete file from Supabase storage
 */
export async function deleteFileFromSupabase(
  bucket: string,
  filePath: string
) {
  try {
    if (!supabaseAdmin) {
      throw new Error("Supabase admin client not initialized");
    }

    const { data, error } = await supabaseAdmin.storage
      .from(bucket)
      .remove([filePath]);

    if (error) {
      logger.error("Failed to delete file from Supabase", {
        bucket,
        filePath,
        error: error.message,
      });
      throw error;
    }

    logger.info("File deleted from Supabase", {
      bucket,
      filePath,
    });

    return data;
  } catch (error) {
    logger.error("Error deleting file", {
      error: error instanceof Error ? error.message : String(error),
    });
    throw error;
  }
}

/**
 * Get public URL for file in Supabase storage
 */
export function getSupabaseFileUrl(bucket: string, filePath: string): string {
  if (!supabaseUrl) {
    return "";
  }

  return `${supabaseUrl}/storage/v1/object/public/${bucket}/${filePath}`;
}

/**
 * Create signed URL for private file access
 */
export async function getSupabaseSignedUrl(
  bucket: string,
  filePath: string,
  expiresIn: number = 3600 // 1 hour
) {
  try {
    if (!supabaseAdmin) {
      throw new Error("Supabase admin client not initialized");
    }

    const { data, error } = await supabaseAdmin.storage
      .from(bucket)
      .createSignedUrl(filePath, expiresIn);

    if (error) {
      logger.error("Failed to create signed URL", {
        bucket,
        filePath,
        error: error.message,
      });
      throw error;
    }

    return data.signedUrl;
  } catch (error) {
    logger.error("Error creating signed URL", {
      error: error instanceof Error ? error.message : String(error),
    });
    throw error;
  }
}

/**
 * List files in Supabase storage bucket
 */
export async function listFilesInSupabase(
  bucket: string,
  path?: string,
  limit?: number
) {
  try {
    if (!supabaseAdmin) {
      throw new Error("Supabase admin client not initialized");
    }

    const { data, error } = await supabaseAdmin.storage
      .from(bucket)
      .list(path, {
        limit: limit || 100,
      });

    if (error) {
      logger.error("Failed to list files from Supabase", {
        bucket,
        path,
        error: error.message,
      });
      throw error;
    }

    return data;
  } catch (error) {
    logger.error("Error listing files", {
      error: error instanceof Error ? error.message : String(error),
    });
    throw error;
  }
}
