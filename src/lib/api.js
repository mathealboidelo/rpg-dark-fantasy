import { supabase } from './supabase.js';

// =====================
// AUTH
// =====================

export async function signUp({ email, password, username }) {
  // Vérifie d'abord que le username n'est pas déjà pris
  const { data: existing } = await supabase
    .from('profiles')
    .select('id')
    .eq('username', username)
    .maybeSingle();
  if (existing) throw new Error('Ce nom d\'utilisateur est déjà pris.');

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { username } }, // récupéré par le trigger handle_new_user
  });
  if (error) throw error;
  return data;
}

export async function signIn({ email, password }) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data;
}

export async function signOut() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

export async function getSession() {
  const { data } = await supabase.auth.getSession();
  return data.session;
}

export async function getProfile(userId) {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

// =====================
// SAVES (5 slots max par user)
// =====================

export async function listSaves(userId) {
  const { data, error } = await supabase
    .from('saves')
    .select('id, slot, name, updated_at, data')
    .eq('user_id', userId)
    .order('slot', { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function loadSave(userId, slot) {
  const { data, error } = await supabase
    .from('saves')
    .select('*')
    .eq('user_id', userId)
    .eq('slot', slot)
    .maybeSingle();
  if (error) throw error;
  return data;
}

// upsert sur (user_id, slot) : crée OU met à jour la save dans ce slot.
export async function saveGame(userId, slot, name, data) {
  const { data: result, error } = await supabase
    .from('saves')
    .upsert(
      { user_id: userId, slot, name, data, updated_at: new Date().toISOString() },
      { onConflict: 'user_id,slot' }
    )
    .select()
    .single();
  if (error) throw error;
  return result;
}

export async function deleteSave(userId, slot) {
  const { error } = await supabase
    .from('saves')
    .delete()
    .eq('user_id', userId)
    .eq('slot', slot);
  if (error) throw error;
}
