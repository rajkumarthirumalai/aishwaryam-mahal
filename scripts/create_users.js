const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://wbctiotzkcuriysmwpfe.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndiY3Rpb3R6a2N1cml5c213cGZlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODExNjQwNzUsImV4cCI6MjA5Njc0MDA3NX0.nwjgK0Twnf79bG6ADgFAyBKTmY0Xx0eeoH5waOCN1WM';
const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function createUsers() {
  // Create admin
  const { data: admin, error: err1 } = await supabase.auth.signUp({
    email: 'admin2@aishwaryammahal.in',
    password: 'admin123',
    options: {
      data: { name: 'Super Admin' }
    }
  });

  if (err1) console.error("Admin error:", err1.message);
  else {
    // Insert profile
    await supabase.from('profiles').insert({ id: admin.user.id, role: 'ADMIN', name: 'Super Admin' });
    console.log("Admin created:", admin.user.email);
  }

  // Create staff
  const { data: staff, error: err2 } = await supabase.auth.signUp({
    email: 'staff2@aishwaryammahal.in',
    password: 'staff123',
    options: {
      data: { name: 'Staff User' }
    }
  });

  if (err2) console.error("Staff error:", err2.message);
  else {
    await supabase.from('profiles').insert({ id: staff.user.id, role: 'STAFF', name: 'Staff User' });
    console.log("Staff created:", staff.user.email);
  }
}

createUsers();
