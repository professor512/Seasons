// Tells everyone who tapped "Remind me" that a season is now live.
// Called by send_season_reminders() (pg_cron, every 10 minutes).
import { json } from '../_shared/cors.ts';
import { fromTrigger, pushToUsers } from '../_shared/push.ts';
import { serviceClient } from '../_shared/supabase.ts';

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  if (!fromTrigger(req)) return json({ error: 'Unauthorized' }, 401);

  const { season_id } = await req.json().catch(() => ({}));
  if (!season_id) return json({ error: 'season_id required' }, 400);

  const db = serviceClient();
  const { data: season } = await db.from('seasons').select('id, slug, name, tagline').eq('id', season_id).single();
  if (!season) return json({ error: 'Season not found' }, 404);

  const { data: rows } = await db.from('season_reminders').delete().eq('season_id', season_id).select('user_id');
  const userIds = [...new Set((rows ?? []).map((r) => r.user_id as string))];

  try {
    const sent = await pushToUsers(db, userIds, {
      title: `${season.name} is live!`,
      body: season.tagline ? `${season.tagline}. Shop now before stock runs out.` : 'The new collection is here. Shop now before stock runs out.',
      data: { seasonSlug: season.slug },
    });
    return json({ waiting: userIds.length, sent });
  } catch (e) {
    console.error(e);
    return json({ error: 'Push service error' }, 502);
  }
});
