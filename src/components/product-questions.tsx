import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button, Field, T, useColors } from '@/components/ui';
import { toError } from '@/lib/errors';
import { formatDate } from '@/lib/format';
import { askQuestion, fetchQuestions } from '@/lib/reviews';
import { useAsync } from '@/lib/use-async';
import { useAuth } from '@/providers/auth';

/** Answered questions about the product, and a box to ask a new one. */
export function ProductQuestions({ productId }: { productId: string }) {
  const c = useColors();
  const { session } = useAuth();
  const userId = session?.user.id;
  const [nonce, setNonce] = useState(0);
  const { data } = useAsync(`questions:${productId}:${userId}:${nonce}`, () => fetchQuestions(productId));
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  // Answered ones for everybody, plus your own that are still waiting.
  const list = (data ?? []).filter((q) => q.answer || q.user_id === userId);

  async function ask() {
    if (!userId) {
      router.push('/sign-in');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await askQuestion(productId, text);
      setText('');
      setSent(true);
      setNonce((n) => n + 1);
    } catch (e) {
      setError(toError(e).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{ gap: 12 }}>
      <T style={{ fontWeight: '700' }}>Questions & answers</T>
      {list.length === 0 ? <T variant="muted">No questions yet. Ask the store below.</T> : null}
      {list.map((q) => (
        <View key={q.id} style={{ gap: 4 }}>
          <T style={{ fontWeight: '600' }}>Q: {q.question}</T>
          {q.answer ? (
            <>
              <T>A: {q.answer}</T>
              <T variant="small">Answered by the store · {formatDate(q.answered_at ?? q.created_at)}</T>
            </>
          ) : (
            <T variant="small">Waiting for the store to answer. Only you can see this for now.</T>
          )}
        </View>
      ))}
      <Field label="Ask a question" value={text} onChangeText={setText} placeholder="Is this eggless? What size is it?" multiline maxLength={500} />
      {error ? <T style={{ color: c.danger }}>{error}</T> : null}
      {sent ? <T variant="small" style={{ color: c.success }}>Thanks! We will answer soon.</T> : null}
      <Button title={userId ? 'Ask' : 'Sign in to ask'} variant="secondary" loading={busy} disabled={!!userId && text.trim().length < 5} onPress={ask} />
    </View>
  );
}
