import { useState } from 'react';
import { Alert, View } from 'react-native';

import { StarPicker, Stars } from '@/components/stars';
import { Button, Card, Field, T, useColors } from '@/components/ui';
import { toError } from '@/lib/errors';
import { formatDate } from '@/lib/format';
import { deleteReview, fetchMyReviewState, fetchReviews, saveReview } from '@/lib/reviews';
import type { Product, Review } from '@/lib/types';
import { useAsync } from '@/lib/use-async';
import { useAuth } from '@/providers/auth';

/** Rating summary, the newest reviews, and a form for verified buyers. */
export function ProductReviews({ product }: { product: Product }) {
  const c = useColors();
  const { session } = useAuth();
  const userId = session?.user.id;
  const [nonce, setNonce] = useState(0);
  const { data: reviews } = useAsync(`reviews:${product.id}:${nonce}`, () => fetchReviews(product.id));
  const { data: state } = useAsync(`my-review:${product.id}:${userId}:${nonce}`, () => fetchMyReviewState(product.id, userId));
  const [showAll, setShowAll] = useState(false);
  const [editing, setEditing] = useState(false);

  const list = reviews ?? [];
  const count = list.length;
  const avg = count ? list.reduce((s, r) => s + r.rating, 0) / count : 0;
  const dist = [5, 4, 3, 2, 1].map((star) => ({ star, n: list.filter((r) => r.rating === star).length }));
  const shown = showAll ? list : list.slice(0, 3);
  const mine = state?.mine ?? null;

  return (
    <View style={{ gap: 12 }}>
      <T style={{ fontWeight: '700' }}>Ratings & reviews</T>
      {count ? (
        <View style={{ flexDirection: 'row', gap: 16, alignItems: 'center' }}>
          <View style={{ alignItems: 'center', minWidth: 80 }}>
            <T style={{ fontSize: 32, fontWeight: '800' }}>{avg.toFixed(1)}</T>
            <Stars value={avg} />
            <T variant="small">
              {count} review{count === 1 ? '' : 's'}
            </T>
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            {dist.map((d) => (
              <View key={d.star} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <T variant="small" style={{ width: 22 }}>
                  {d.star}★
                </T>
                <View style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: c.backgroundElement }}>
                  <View style={{ width: `${(d.n / count) * 100}%`, height: 6, borderRadius: 3, backgroundColor: d.star >= 3 ? c.success : c.danger }} />
                </View>
                <T variant="small" style={{ width: 22, textAlign: 'right' }}>
                  {d.n}
                </T>
              </View>
            ))}
          </View>
        </View>
      ) : (
        <T variant="muted">No reviews yet.</T>
      )}

      {editing ? (
        <ReviewForm
          productId={product.id}
          existing={mine}
          onDone={() => {
            setEditing(false);
            setNonce((n) => n + 1);
          }}
        />
      ) : mine ? (
        <Button title="Edit your review" variant="secondary" onPress={() => setEditing(true)} />
      ) : state?.canReview ? (
        <Button title="Write a review" variant="secondary" onPress={() => setEditing(true)} />
      ) : !userId ? (
        <T variant="small">Customers who bought this item can review it.</T>
      ) : (
        <T variant="small">You can review this item once you have received it.</T>
      )}

      {shown.map((r) => (
        <ReviewItem key={r.id} review={r} mine={r.user_id === userId} />
      ))}
      {count > 3 && !showAll ? <Button title={`See all ${count} reviews`} variant="secondary" onPress={() => setShowAll(true)} /> : null}
    </View>
  );
}

function ReviewItem({ review: r, mine }: { review: Review; mine: boolean }) {
  return (
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Stars value={r.rating} size={12} />
        <T variant="small">
          {mine ? 'You' : r.author_name}
          {r.author_name === 'Verified buyer' && !mine ? '' : ' · Verified buyer'} · {formatDate(r.created_at)}
        </T>
      </View>
      {r.body ? <T>{r.body}</T> : null}
    </View>
  );
}

function ReviewForm({ productId, existing, onDone }: { productId: string; existing: Review | null; onDone: () => void }) {
  const c = useColors();
  const [rating, setRating] = useState(existing?.rating ?? 0);
  const [body, setBody] = useState(existing?.body ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setBusy(true);
    setError(null);
    try {
      await saveReview(productId, existing, rating, body);
      onDone();
    } catch (e) {
      setError(toError(e).message);
    } finally {
      setBusy(false);
    }
  }

  function remove() {
    if (!existing) return;
    Alert.alert('Delete your review?', undefined, [
      { text: 'Keep', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteReview(existing.id);
            onDone();
          } catch (e) {
            setError(toError(e).message);
          }
        },
      },
    ]);
  }

  return (
    <Card style={{ gap: 10 }}>
      <StarPicker value={rating} onChange={setRating} />
      <Field label="Your review (optional)" value={body} onChangeText={setBody} multiline maxLength={1000} placeholder="What did you like or dislike?" />
      {error ? <T style={{ color: c.danger }}>{error}</T> : null}
      <Button title={existing ? 'Update review' : 'Post review'} loading={busy} disabled={!rating} onPress={save} />
      {existing ? <Button title="Delete review" variant="danger" onPress={remove} /> : null}
      <Button title="Cancel" variant="secondary" onPress={onDone} />
    </Card>
  );
}
