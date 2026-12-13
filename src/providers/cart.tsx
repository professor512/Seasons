import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

import { useAuth } from '@/providers/auth';

/** A cart line. Prices here are for display only; the server re-prices at checkout. */
export type CartLine = {
  variantId: string;
  productId: string;
  productName: string;
  variantName: string;
  imageUrl: string | null;
  unitPricePaise: number;
  /** Price before discount, for showing savings. Optional: older carts don't have it. */
  mrpPaise?: number | null;
  quantity: number;
};

type CartState = {
  lines: CartLine[];
  count: number;
  subtotalPaise: number;
  /** Sum of MRPs (or prices where there is no MRP), for the "you save" line. */
  mrpTotalPaise: number;
  add: (line: Omit<CartLine, 'quantity'>, quantity?: number) => void;
  setQuantity: (variantId: string, quantity: number) => void;
  remove: (variantId: string) => void;
  clear: () => void;
};

const GUEST = 'guest';
const MAX_QTY = 20;
const LEGACY_KEY = 'seasons.cart.v1'; // one cart per device, before carts were per user
const storageKey = (owner: string) => `seasons.cart.v2:${owner}`;

async function loadLines(owner: string): Promise<CartLine[]> {
  try {
    const raw = await AsyncStorage.getItem(storageKey(owner));
    return raw ? (JSON.parse(raw) as CartLine[]) : [];
  } catch {
    return [];
  }
}

/** Adds guest items into the account's cart, summing quantities of the same item. */
export function mergeLines(base: CartLine[], extra: CartLine[]): CartLine[] {
  const out = base.map((l) => ({ ...l }));
  for (const e of extra) {
    const existing = out.find((l) => l.variantId === e.variantId);
    if (existing) existing.quantity = Math.min(MAX_QTY, existing.quantity + e.quantity);
    else out.push({ ...e });
  }
  return out;
}

const CartContext = createContext<CartState | null>(null);

/**
 * Each signed-in user has their own cart on the device; signed-out shoppers
 * use a guest cart. Signing in moves the guest cart into the user's cart, and
 * signing out shows the (empty) guest cart, so one person's cart is never
 * shown to someone else on the same phone.
 */
export function CartProvider({ children }: { children: ReactNode }) {
  const { session, loading } = useAuth();
  const owner = loading ? null : (session?.user.id ?? GUEST);

  const [state, setState] = useState<{ owner: string | null; lines: CartLine[] }>({ owner: null, lines: [] });
  const previousOwner = useRef<string | null>(null);

  // Load the right cart whenever the signed-in user changes.
  useEffect(() => {
    if (!owner) return;
    const from = previousOwner.current;
    previousOwner.current = owner;
    let active = true;

    (async () => {
      let lines = await loadLines(owner);
      if (owner !== GUEST && from === GUEST) {
        const guestLines = await loadLines(GUEST);
        if (guestLines.length) {
          lines = mergeLines(lines, guestLines);
          await AsyncStorage.removeItem(storageKey(GUEST));
        }
      }
      await AsyncStorage.removeItem(LEGACY_KEY);
      if (active) setState({ owner, lines });
    })();

    return () => {
      active = false;
    };
  }, [owner]);

  // Persist the current owner's cart.
  useEffect(() => {
    if (state.owner) AsyncStorage.setItem(storageKey(state.owner), JSON.stringify(state.lines));
  }, [state]);

  const ready = owner !== null && state.owner === owner;
  const lines = ready ? state.lines : [];

  // Only change the cart once it belongs to the current user.
  const update = (fn: (lines: CartLine[]) => CartLine[]) =>
    setState((s) => (s.owner === owner ? { ...s, lines: fn(s.lines) } : s));

  const value: CartState = {
    lines,
    count: lines.reduce((n, l) => n + l.quantity, 0),
    subtotalPaise: lines.reduce((n, l) => n + l.unitPricePaise * l.quantity, 0),
    mrpTotalPaise: lines.reduce((n, l) => n + Math.max(l.mrpPaise ?? 0, l.unitPricePaise) * l.quantity, 0),
    add(line, quantity = 1) {
      update((prev) => mergeLines(prev, [{ ...line, quantity: Math.min(MAX_QTY, quantity) }]));
    },
    setQuantity(variantId, quantity) {
      update((prev) =>
        quantity <= 0
          ? prev.filter((l) => l.variantId !== variantId)
          : prev.map((l) => (l.variantId === variantId ? { ...l, quantity: Math.min(MAX_QTY, quantity) } : l)),
      );
    },
    remove(variantId) {
      update((prev) => prev.filter((l) => l.variantId !== variantId));
    },
    clear() {
      update(() => []);
    },
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartState {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
