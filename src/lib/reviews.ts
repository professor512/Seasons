import { toError } from './errors';
import { supabase } from './supabase';
import type { Question, Review } from './types';

export async function fetchReviews(productId: string): Promise<Review[]> {
  const { data, error } = await supabase
    .from('product_reviews')
    .select('*')
    .eq('product_id', productId)
    .eq('is_hidden', false)
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) throw error;
  return data as Review[];
}

/** The signed-in user's own review (even if hidden) and whether they may write one. */
export async function fetchMyReviewState(productId: string, userId: string | undefined) {
  if (!userId) return { mine: null as Review | null, canReview: false };
  const [mine, can] = await Promise.all([
    supabase.from('product_reviews').select('*').eq('product_id', productId).eq('user_id', userId).maybeSingle(),
    supabase.rpc('has_received_product', { p_product_id: productId }),
  ]);
  return { mine: (mine.data as Review | null) ?? null, canReview: can.data === true };
}

export async function saveReview(productId: string, existing: Review | null, rating: number, body: string): Promise<void> {
  const values = { rating, body: body.trim() || null };
  const { error } = existing
    ? await supabase.from('product_reviews').update(values).eq('id', existing.id)
    : await supabase.from('product_reviews').insert({ product_id: productId, ...values });
  if (error) throw toError(error);
}

export async function deleteReview(id: string): Promise<void> {
  const { error } = await supabase.from('product_reviews').delete().eq('id', id);
  if (error) throw toError(error);
}

/** Answered questions, plus the user's own unanswered ones. */
export async function fetchQuestions(productId: string): Promise<Question[]> {
  const { data, error } = await supabase
    .from('product_questions')
    .select('*')
    .eq('product_id', productId)
    .eq('is_hidden', false)
    .order('created_at', { ascending: false })
    .limit(30);
  if (error) throw error;
  return data as Question[];
}

export async function askQuestion(productId: string, question: string): Promise<void> {
  const { error } = await supabase.from('product_questions').insert({ product_id: productId, question: question.trim() });
  if (error) throw toError(error);
}
