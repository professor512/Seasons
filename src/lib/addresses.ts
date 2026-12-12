import { supabase } from './supabase';
import type { Address } from './types';

export type SavedAddress = Address & { id: string; is_default: boolean };

export async function fetchMyAddresses(): Promise<SavedAddress[]> {
  const { data, error } = await supabase
    .from('addresses')
    .select('id, name, phone, line1, line2, city, state, pincode, is_default')
    .order('is_default', { ascending: false })
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as SavedAddress[];
}

/** Saves a new address for the signed-in user, unless an identical one exists. */
export async function saveAddress(userId: string, a: Address, existing: SavedAddress[]): Promise<void> {
  const same = existing.some(
    (s) => s.line1.trim() === a.line1.trim() && s.pincode === a.pincode && s.phone === a.phone,
  );
  if (same) return;
  const { error } = await supabase.from('addresses').insert({
    user_id: userId,
    name: a.name.trim(),
    phone: a.phone,
    line1: a.line1.trim(),
    line2: a.line2?.trim() || null,
    city: a.city.trim(),
    state: a.state.trim(),
    pincode: a.pincode,
    is_default: existing.length === 0,
  });
  if (error) throw error;
}

export function addressSummary(a: Address): string {
  return [a.line1, a.line2, `${a.city}, ${a.state} ${a.pincode}`].filter(Boolean).join(', ');
}
