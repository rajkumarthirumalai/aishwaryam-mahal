import { supabase } from './supabase';

export async function login(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    throw new Error(error.message);
  }

  // Fetch the user's role from the profiles table
  const { data: profileData, error: profileError } = await supabase
    .from('profiles')
    .select('role, name')
    .eq('id', data.user.id)
    .single();

  if (profileError) {
    throw new Error('Failed to fetch user profile: ' + profileError.message);
  }

  return { user: data.user, profile: profileData };
}

export async function logout() {
  await supabase.auth.signOut();
}

export async function getCurrentUser() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return null;

  const { data: profileData } = await supabase
    .from('profiles')
    .select('role, name')
    .eq('id', session.user.id)
    .single();

  return { user: session.user, profile: profileData };
}
