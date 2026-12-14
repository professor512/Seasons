import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable } from 'react-native';

import { Icon } from '@/components/icon';
import { T } from '@/components/ui';
import { toError } from '@/lib/errors';
import { registerForPush } from '@/lib/notifications';
import { supabase } from '@/lib/supabase';
import { useAsync } from '@/lib/use-async';
import { useAuth } from '@/providers/auth';

async function loadReminders(userId?: string): Promise<string[]> {
  if (!userId) return [];
  const { data, error } = await supabase.from('season_reminders').select('season_id');
  if (error) throw error;
  return data.map((r) => r.season_id as string);
}

/** "Remind me" pill for a season that hasn't started: we push when it goes live. */
export function RemindMeButton({ seasonId, color, inverted }: { seasonId: string; color: string; inverted?: boolean }) {
  const { session } = useAuth();
  const userId = session?.user.id;
  const { data: saved } = useAsync(`season-reminders:${userId ?? 'guest'}`, () => loadReminders(userId));
  const [override, setOverride] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const on = override ?? (saved ?? []).includes(seasonId);

  async function toggle() {
    if (!userId) {
      router.push('/sign-in');
      return;
    }
    setBusy(true);
    try {
      const { error } = on
        ? await supabase.from('season_reminders').delete().eq('season_id', seasonId)
        : await supabase.from('season_reminders').upsert({ user_id: userId, season_id: seasonId }, { onConflict: 'user_id,season_id', ignoreDuplicates: true });
      if (error) throw error;
      setOverride(!on);
      if (!on && !(await registerForPush({ ask: true }).catch(() => false))) {
        Alert.alert('Turn on notifications', 'Allow notifications for Seasons so we can tell you when it starts.');
      }
    } catch (e) {
      Alert.alert('Something went wrong', toError(e).message);
    } finally {
      setBusy(false);
    }
  }

  const fg = inverted ? (on ? color : '#fff') : on ? '#fff' : color;
  const bg = inverted ? (on ? '#fff' : 'transparent') : on ? color : 'transparent';
  return (
    <Pressable
      onPress={toggle}
      disabled={busy}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderRadius: 999,
        borderWidth: 1.5,
        borderColor: inverted ? '#fff' : color,
        backgroundColor: bg,
        alignSelf: 'flex-start',
      }}>
      {busy ? <ActivityIndicator size="small" color={fg} /> : <Icon ios={on ? 'bell.fill' : 'bell'} android="notifications" size={14} color={fg} />}
      <T style={{ fontSize: 13, fontWeight: '700', color: fg }}>{on ? 'Reminder set' : 'Remind me'}</T>
    </Pressable>
  );
}
