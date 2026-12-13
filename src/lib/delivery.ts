import AsyncStorage from '@react-native-async-storage/async-storage';

import { supabase } from './supabase';

export type PincodeCheck =
  | { valid: false }
  | { valid: true; serviceable: false; label?: string }
  | { valid: true; serviceable: true; label: string; days_min: number; days_max: number };

const KEY = 'seasons.pincode';

export async function checkPincode(pincode: string): Promise<PincodeCheck> {
  const { data, error } = await supabase.rpc('check_pincode', { p_pincode: pincode });
  if (error) throw error;
  return data as PincodeCheck;
}

export const isPincode = (s: string) => /^[1-9]\d{5}$/.test(s);

export async function loadSavedPincode(): Promise<string> {
  return (await AsyncStorage.getItem(KEY)) ?? '';
}

export async function savePincode(pincode: string): Promise<void> {
  await AsyncStorage.setItem(KEY, pincode);
}

const day = (d: Date) => d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });

/** "Delivery by Tue, 17 Dec" or "Delivery between Tue, 17 Dec and Thu, 19 Dec". */
export function etaText(check: PincodeCheck, from: number): string {
  if (!check.valid) return 'Enter a valid 6-digit PIN code';
  if (!check.serviceable) return 'Sorry, we do not deliver here yet';
  const a = new Date(from + check.days_min * 86_400_000);
  const b = new Date(from + check.days_max * 86_400_000);
  return check.days_min === check.days_max ? `Delivery by ${day(b)}` : `Delivery between ${day(a)} and ${day(b)}`;
}
