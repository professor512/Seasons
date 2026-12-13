import { useState } from 'react';
import { Alert, Switch, View } from 'react-native';

import { PickPills } from '@/components/pick-pills';
import { Stars } from '@/components/stars';
import { Button, Card, ErrorView, Field, Loading, Row, Screen, T, useColors } from '@/components/ui';
import { toError } from '@/lib/errors';
import { formatDate } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import type { Question, Review } from '@/lib/types';
import { useAsync } from '@/lib/use-async';

type WithProduct<T> = T & { products: { name: string } | null };

const TABS = [
  { id: 'open', name: 'Unanswered' },
  { id: 'answered', name: 'Answered' },
  { id: 'reviews', name: 'Reviews' },
];

export default function AdminFeedback() {
  const [tab, setTab] = useState('open');
  const { data, error, loading, reload } = useAsync(`admin-feedback:${tab}`, async () => {
    if (tab === 'reviews') {
      const { data: rows, error: err } = await supabase
        .from('product_reviews')
        .select('*, products(name)')
        .order('created_at', { ascending: false })
        .limit(50);
      if (err) throw err;
      return { reviews: rows as WithProduct<Review>[], questions: [] };
    }
    let q = supabase.from('product_questions').select('*, products(name)');
    q = tab === 'open' ? q.is('answer', null).order('created_at') : q.not('answer', 'is', null).order('answered_at', { ascending: false }).limit(50);
    const { data: rows, error: err } = await q;
    if (err) throw err;
    return { reviews: [], questions: rows as WithProduct<Question>[] };
  });

  return (
    <Screen edges={[]}>
      <PickPills label="Show" options={TABS} value={tab} onChange={(v) => setTab(v ?? 'open')} />
      {loading && !data ? <Loading /> : null}
      {error ? <ErrorView error={error} onRetry={reload} /> : null}
      {data && tab !== 'reviews' && data.questions.length === 0 ? <T variant="muted">Nothing here.</T> : null}
      {data && tab === 'reviews' && data.reviews.length === 0 ? <T variant="muted">No reviews yet.</T> : null}
      {data?.questions.map((q) => <QuestionCard key={q.id} q={q} onChanged={reload} />)}
      {data?.reviews.map((r) => <ReviewCard key={r.id} r={r} onChanged={reload} />)}
    </Screen>
  );
}

function QuestionCard({ q, onChanged }: { q: WithProduct<Question>; onChanged: () => void }) {
  const c = useColors();
  const [answer, setAnswer] = useState(q.answer ?? '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function save() {
    setBusy(true);
    setErr(null);
    const { error } = await supabase.from('product_questions').update({ answer: answer.trim() || null }).eq('id', q.id);
    setBusy(false);
    if (error) setErr(toError(error).message);
    else onChanged();
  }

  function remove() {
    Alert.alert('Delete this question?', 'Use this for spam or questions that are not about the product.', [
      { text: 'Keep', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await supabase.from('product_questions').delete().eq('id', q.id);
          onChanged();
        },
      },
    ]);
  }

  return (
    <Card style={{ gap: 8 }}>
      <T variant="small">
        {q.products?.name ?? 'Product'} · {q.author_name} · {formatDate(q.created_at)}
      </T>
      <T style={{ fontWeight: '600' }}>{q.question}</T>
      <Field label="Answer (shown publicly)" value={answer} onChangeText={setAnswer} multiline maxLength={1000} />
      {err ? <T style={{ color: c.danger }}>{err}</T> : null}
      <Row>
        <Button title={q.answer ? 'Update answer' : 'Publish answer'} loading={busy} disabled={!answer.trim()} onPress={save} style={{ flex: 1 }} />
        <Button title="Delete" variant="danger" onPress={remove} />
      </Row>
    </Card>
  );
}

function ReviewCard({ r, onChanged }: { r: WithProduct<Review>; onChanged: () => void }) {
  async function toggleHidden() {
    await supabase.from('product_reviews').update({ is_hidden: !r.is_hidden }).eq('id', r.id);
    onChanged();
  }
  return (
    <Card style={{ gap: 6, opacity: r.is_hidden ? 0.6 : 1 }}>
      <T variant="small">
        {r.products?.name ?? 'Product'} · {r.author_name} · {formatDate(r.created_at)}
      </T>
      <Stars value={r.rating} />
      {r.body ? <T>{r.body}</T> : null}
      <Row style={{ justifyContent: 'space-between' }}>
        <View style={{ flex: 1 }}>
          <T variant="small">{r.is_hidden ? 'Hidden from shoppers' : 'Visible to shoppers'}</T>
        </View>
        <Switch value={!r.is_hidden} onValueChange={toggleHidden} />
      </Row>
    </Card>
  );
}
