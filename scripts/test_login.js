const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://wbctiotzkcuriysmwpfe.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndiY3Rpb3R6a2N1cml5c213cGZlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODExNjQwNzUsImV4cCI6MjA5Njc0MDA3NX0.nwjgK0Twnf79bG6ADgFAyBKTmY0Xx0eeoH5waOCN1WM';
const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function testLogin() {
  const { data, error } = await supabase.auth.signInWithPassword({
    email: 'admin@test.com',
    password: 'admin123'
  });
  if (error) {
    console.error("Login failed:", error.message);
  } else {
    console.log("Login successful! User ID:", data.user.id);
  }
}

testLogin();
