// ============================================================
// DATA SYNC — Supabase (Single Source of Truth)
// ============================================================
// All reads and writes go directly to Supabase for the signed-in user.
// No localStorage persistence is used for budget data.
// ============================================================

import { supabase, hasSupabase } from './supabaseClient';

export const safeJsonParse = (raw, fallback) => {
  if (!raw || typeof raw !== 'string') return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
};

// ── Supabase Auth Helper ─────────────────────────────────────
const getSupabaseUser = async () => {
  if (!hasSupabase() || !supabase) return null;
  try {
    const { data: { user } } = await supabase.auth.getUser();
    return user || null;
  } catch (err) {
    console.warn('[Supabase Auth]', err.message);
    return null;
  }
};

// Delete rows in a Supabase table whose IDs are no longer in `currentIds`
const pruneDeletedRows = async (tableName, userId, currentIds) => {
  const { data: existing, error } = await supabase
    .from(tableName)
    .select('id')
    .eq('user_id', userId);
  if (error || !existing) return;

  const keepSet = new Set(currentIds);
  const staleIds = existing.map(r => r.id).filter(id => !keepSet.has(id));
  if (staleIds.length > 0) {
    const { error: delError } = await supabase
      .from(tableName)
      .delete()
      .eq('user_id', userId)
      .in('id', staleIds);
    if (delError) throw delError;
  }
};

// ── Shared Transaction Table Helpers (expenses / incomes) ────
const syncTransactionTable = async (tableName, items) => {
  const user = await getSupabaseUser();
  if (!user) {
    throw new Error('Not signed in to Supabase');
  }
  const rows = (items || []).map(item => ({
    id: String(item.id),
    user_id: user.id,
    date: item.date || '',
    category: item.category || '',
    sub_category: item.subCategory || '',
    amount: Number(item.amount) || 0,
    account: item.account || 'Cash',
    notes: item.notes || '',
    updated_at: new Date().toISOString(),
  }));

  if (rows.length > 0) {
    const { error } = await supabase
      .from(tableName)
      .upsert(rows, { onConflict: 'user_id,id' });
    if (error) throw error;
  }
  await pruneDeletedRows(tableName, user.id, rows.map(r => r.id));
  return true;
};

const fetchTransactionTable = async (tableName) => {
  const user = await getSupabaseUser();
  if (!user) return [];
  const { data, error } = await supabase
    .from(tableName)
    .select('id, date, category, sub_category, amount, account, notes')
    .eq('user_id', user.id);
  if (error) throw error;
  return (data || []).map(row => ({
    id: row.id,
    date: row.date || '',
    category: row.category || '',
    subCategory: row.sub_category || '',
    amount: Number(row.amount) || 0,
    account: row.account || 'Cash',
    notes: row.notes || '',
  }));
};

// ── EXPENSES ─────────────────────────────────────────────────
export const syncExpenses = async (data) => {
  await syncTransactionTable('expenses', data);
};

export const fetchExpenses = async () => {
  try {
    return await fetchTransactionTable('expenses');
  } catch (err) {
    console.error('[Supabase GET:expenses]', err.message);
    throw err;
  }
};

// ── INCOMES ──────────────────────────────────────────────────
export const syncIncomes = async (data) => {
  await syncTransactionTable('incomes', data);
};

export const fetchIncomes = async () => {
  try {
    return await fetchTransactionTable('incomes');
  } catch (err) {
    console.error('[Supabase GET:incomes]', err.message);
    throw err;
  }
};

// ── BANK ACCOUNTS ────────────────────────────────────────────
export const syncBankAccounts = async (data) => {
  const user = await getSupabaseUser();
  if (!user) {
    throw new Error('Not signed in to Supabase');
  }
  const rows = (data || []).map(acc => ({
    id: String(acc.id),
    user_id: user.id,
    data: acc,
    updated_at: new Date().toISOString(),
  }));
  if (rows.length > 0) {
    const { error } = await supabase
      .from('bank_accounts')
      .upsert(rows, { onConflict: 'user_id,id' });
    if (error) throw error;
  }
  await pruneDeletedRows('bank_accounts', user.id, rows.map(r => r.id));
};

export const fetchBankAccounts = async () => {
  const user = await getSupabaseUser();
  if (!user) return [];
  const { data, error } = await supabase
    .from('bank_accounts')
    .select('data')
    .eq('user_id', user.id);
  if (error) throw error;
  return (data || []).map(r => r.data).filter(Boolean);
};

// ── CURRENCIES ───────────────────────────────────────────────
export const syncCurrencies = async (data) => {
  const user = await getSupabaseUser();
  if (!user) {
    throw new Error('Not signed in to Supabase');
  }
  const { error } = await supabase
    .from('user_settings')
    .upsert(
      { user_id: user.id, currencies: data, updated_at: new Date().toISOString() },
      { onConflict: 'user_id' }
    );
  if (error) throw error;
};

export const fetchCurrencies = async () => {
  const user = await getSupabaseUser();
  if (!user) return null;
  const { data, error } = await supabase
    .from('user_settings')
    .select('currencies')
    .eq('user_id', user.id)
    .maybeSingle();
  if (error) throw error;
  return Array.isArray(data?.currencies) && data.currencies.length > 0 ? data.currencies : null;
};

// ── APP SETTINGS (customBanks, customTypes, customBranches, plannedBudget, bills, recurringIncomes) ──
export const syncSettings = async (data) => {
  const user = await getSupabaseUser();
  if (!user) {
    throw new Error('Not signed in to Supabase');
  }
  const { error } = await supabase
    .from('user_settings')
    .upsert(
      { user_id: user.id, settings: data, updated_at: new Date().toISOString() },
      { onConflict: 'user_id' }
    );
  if (error) throw error;
};

export const fetchSettings = async () => {
  const user = await getSupabaseUser();
  if (!user) return {};
  const { data, error } = await supabase
    .from('user_settings')
    .select('settings')
    .eq('user_id', user.id)
    .maybeSingle();
  if (error) throw error;
  return data?.settings && typeof data.settings === 'object' ? data.settings : {};
};
