import { supabase } from './superbase';

interface SessionData {
  id: string;
  user_id: string;
  session_token: string;
  expires_at: string;
  created_at?: string;
  updated_at?: string;
}

class DatabaseSessionStorage {
  private sessionCache: { [key: string]: string } = {};

  async getItem(key: string): Promise<string | null> {
    try {
      // Check cache first
      if (this.sessionCache[key]) {
        return this.sessionCache[key];
      }

      const { data: session } = await supabase.auth.getSession();
      if (!session?.session?.user?.id) {
        return null;
      }

      const { data, error } = await supabase
        .from('user_session')
        .select('session_token, expires_at')
        .eq('user_id', session.session.user.id)
        .single();

      if (error || !data) {
        console.log('No session found in database');
        return null;
      }

      // Check if session expired
      if (new Date(data.expires_at) < new Date()) {
        console.log('Session expired, removing from database');
        await this.removeItem(key);
        return null;
      }

      // Cache it
      this.sessionCache[key] = data.session_token;
      return data.session_token;
    } catch (error) {
      console.error('Error getting session from database:', error);
      return null;
    }
  }

  async setItem(key: string, value: string): Promise<void> {
    try {
      const { data: session } = await supabase.auth.getSession();
      if (!session?.session?.user?.id) {
        console.error('No user session, cannot store in database');
        return;
      }

      const userId = session.session.user.id;
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 7); // 7 days expiry

      // Check if session already exists
      const { data: existingSession } = await supabase
        .from('user_session')
        .select('id')
        .eq('user_id', userId)
        .single();

      if (existingSession) {
        // Update existing session
        const { error } = await supabase
          .from('user_session')
          .update({
            session_token: value,
            expires_at: expiresAt.toISOString(),
            updated_at: new Date().toISOString(),
          })
          .eq('user_id', userId);

        if (error) {
          console.error('Error updating session in database:', error);
        } else {
          console.log('✅ Session updated in database');
          this.sessionCache[key] = value;
        }
      } else {
        // Create new session
        const { error } = await supabase
          .from('user_session')
          .insert([{
            user_id: userId,
            session_token: value,
            expires_at: expiresAt.toISOString(),
          }]);

        if (error) {
          console.error('Error creating session in database:', error);
        } else {
          console.log('✅ Session created in database');
          this.sessionCache[key] = value;
        }
      }
    } catch (error) {
      console.error('Error setting session in database:', error);
    }
  }

  async removeItem(key: string): Promise<void> {
    try {
      const { data: session } = await supabase.auth.getSession();
      if (!session?.session?.user?.id) {
        return;
      }

      const { error } = await supabase
        .from('user_session')
        .delete()
        .eq('user_id', session.session.user.id);

      if (error) {
        console.error('Error removing session from database:', error);
      } else {
        console.log('✅ Session removed from database');
        delete this.sessionCache[key];
      }
    } catch (error) {
      console.error('Error removing session from database:', error);
    }
  }
}

// Hybrid storage: Use cookies for immediate access, sync to database
export const sessionStorageAdapter = {
  getItem: (key: string) => {
    // Get from cookie for immediate access
    try {
      const name = key + "=";
      const decodedCookie = decodeURIComponent(document.cookie);
      const ca = decodedCookie.split(';');
      for (let i = 0; i < ca.length; i++) {
        let c = ca[i];
        while (c.charAt(0) === ' ') {
          c = c.substring(1);
        }
        if (c.indexOf(name) === 0) {
          return c.substring(name.length, c.length);
        }
      }
      return null;
    } catch (error) {
      console.error('Cookie getItem error:', error);
      return null;
    }
  },
  setItem: (key: string, value: string) => {
    try {
      // Store in cookie immediately
      const d = new Date();
      d.setTime(d.getTime() + (7 * 24 * 60 * 60 * 1000));
      const expires = "expires=" + d.toUTCString();
      document.cookie = key + "=" + value + ";" + expires + ";path=/;SameSite=Strict";

      // Sync to database in background
      const dbStorage = new DatabaseSessionStorage();
      dbStorage.setItem(key, value).catch(err => {
        console.warn('Failed to sync session to database:', err);
      });
    } catch (error) {
      console.error('Cookie setItem error:', error);
    }
  },
  removeItem: (key: string) => {
    try {
      // Remove from cookie
      document.cookie = key + "=;expires=Thu, 01 Jan 1970 00:00:00 UTC;path=/;";

      // Remove from database in background
      const dbStorage = new DatabaseSessionStorage();
      dbStorage.removeItem(key).catch(err => {
        console.warn('Failed to remove session from database:', err);
      });
    } catch (error) {
      console.error('Cookie removeItem error:', error);
    }
  },
};

export const databaseSessionStorage = new DatabaseSessionStorage();
