import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

const supabaseUrl = 'https://wbctiotzkcuriysmwpfe.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndiY3Rpb3R6a2N1cml5c213cGZlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODExNjQwNzUsImV4cCI6MjA5Njc0MDA3NX0.nwjgK0Twnf79bG6ADgFAyBKTmY0Xx0eeoH5waOCN1WM';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    ...(Platform.OS !== 'web' ? { storage: AsyncStorage } : {}),
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
