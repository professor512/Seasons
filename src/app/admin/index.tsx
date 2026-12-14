import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback, useState, type ComponentProps, type ReactNode } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { DailyBars } from '@/components/bar-chart';
import { Icon } from '@/components/icon';
import { T, useColors } from '@/components/ui';
import { Brand } from '@/constants/brand';
import { MaxContentWidth } from '@/constants/theme';
import { formatPaise, statusLabel } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import type { Order, OrderStatus } from '@/lib/types';
import { useAsync } from '@/lib/use-async';

type IconName = Pick<ComponentProps<typeof Icon>, 'ios' | 'android'>;
type Daily = { day: string; revenue_paise: number; orders: number };

async function loadDashboard() {
  const head = (table: string) => supabase.from(table).select('id', { count: 'exact', head: true });
  const n = async (q: PromiseLike<{ count: number | null }>) => (await q).count ?? 0;

  const [summary, toPack, review, packed, requests, questions, lowStock, recent] = await Promise.all([
    supabase.rpc('sales_summary', { p_days: 14 }),
    n(head('orders').eq('status', 'paid')),
    n(head('orders').eq('status', 'needs_review')),
    n(head('orders').eq('status', 'packed')),
    n(head('order_requests').eq('status', 'pending')),
    n(head('product_questions').is('answer', null)),
    supabase.rpc('low_stock_variants'),
    supabase
      .from('orders')
      .select('id, status, total_paise, created_at, shipping_address, order_items(quantity)')
      .neq('status', 'pending_payment')
      .order('created_at', { ascending: false })
      .limit(5),
  ]);
  if (summary.error) throw summary.error;
  return {
    daily: ((summary.data as { daily: Daily[] }).daily ?? []) as Daily[],
    toPack,
    review,
    packed,
    requests,
    questions,
    lowStock: lowStock.data?.length ?? 0,
    recent: (recent.data ?? []) as unknown as Order[],
  };
}

/** Whole rupees read faster on a dashboard. */
const rupees = (paise: number) => formatPaise(Math.round(paise / 100) * 100);
const dayLabel = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

function greeting(hour: number) {
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function timeAgo(iso: string, now: number) {
  const min = Math.round((now - Date.parse(iso)) / 60000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} h ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export default function AdminHome() {
  const c = useColors();
  const { width } = useWindowDimensions();
  const wide = width >= 760;
  const [visit, setVisit] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  useFocusEffect(
    useCallback(() => {
      setVisit((v) => v + 1);
      setNow(Date.now());
    }, []),
  );
  const { data, error, loading, reload } = useAsync(`admin-dashboard:${visit}`, loadDashboard);

  const daily = data?.daily ?? [];
  const today = daily[daily.length - 1];
  const yesterday = daily[daily.length - 2];
  const week = daily.slice(-7).reduce((s, d) => s + d.revenue_paise, 0);
  const lastWeek = daily.slice(-14, -7).reduce((s, d) => s + d.revenue_paise, 0);
  const weekOrders = daily.slice(-7).reduce((s, d) => s + d.orders, 0);

  const todos: Todo[] = data
    ? [
        { label: 'Orders to pack', count: data.toPack, icon: { ios: 'shippingbox', android: 'inventory_2' }, href: '/admin/orders', urgent: true },
        { label: 'Ready to ship', count: data.packed, icon: { ios: 'truck.box', android: 'local_shipping' }, href: '/admin/orders?status=packed' },
        { label: 'Payments to check', count: data.review, icon: { ios: 'exclamationmark.shield', android: 'gpp_maybe' }, href: '/admin/orders?status=needs_review', urgent: true },
        { label: 'Cancel & return requests', count: data.requests, icon: { ios: 'arrow.uturn.left', android: 'assignment_return' }, href: '/admin/requests', urgent: true },
        { label: 'Questions to answer', count: data.questions, icon: { ios: 'questionmark.bubble', android: 'contact_support' }, href: '/admin/feedback' },
        { label: 'Low on stock', count: data.lowStock, icon: { ios: 'chart.bar.xaxis', android: 'production_quantity_limits' }, href: '/admin/low-stock' },
      ]
    : [];
  const open = todos.filter((t) => t.count > 0);

  const left = (
    <View style={{ gap: 20 }}>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Kpi
          label="Today"
          value={today ? rupees(today.revenue_paise) : '–'}
          note={today ? `${today.orders} ${today.orders === 1 ? 'order' : 'orders'}` : ''}
          change={today && yesterday ? change(today.revenue_paise, yesterday.revenue_paise, 'yesterday') : null}
        />
        <Kpi
          label="Last 7 days"
          value={data ? rupees(week) : '–'}
          note={data ? `${weekOrders} ${weekOrders === 1 ? 'order' : 'orders'}` : ''}
          change={data ? change(week, lastWeek, 'last week') : null}
        />
      </View>

      <Section title="Needs attention">
        {data && open.length === 0 ? (
          <View style={[styles.card, { backgroundColor: c.backgroundElement, flexDirection: 'row', alignItems: 'center', gap: 12 }]}>
            <Icon ios="checkmark.circle.fill" android="check_circle" size={26} color={c.success} />
            <View style={{ flex: 1 }}>
              <T style={{ fontWeight: '700' }}>All caught up</T>
              <T variant="small">Nothing to pack, answer or restock right now.</T>
            </View>
          </View>
        ) : null}
        <View style={styles.todoGrid}>
          {open.map((t) => (
            <TodoCard key={t.label} todo={t} />
          ))}
        </View>
      </Section>

      <Section title="Revenue, last 14 days" action={{ label: 'Sales report', href: '/admin/sales' }}>
        <View style={[styles.card, { backgroundColor: c.backgroundElement }]}>
          {daily.length ? (
            <DailyBars
              data={daily.map((d) => ({ label: dayLabel(d.day), value: d.revenue_paise }))}
              format={rupees}
              color={c.tint}
              height={96}
            />
          ) : (
            <T variant="muted">{loading ? 'Loading…' : 'No sales yet.'}</T>
          )}
        </View>
      </Section>
    </View>
  );

  const right = (
    <View style={{ gap: 20 }}>
      <Section title="Recent orders" action={{ label: 'All orders', href: '/admin/orders' }}>
        <View style={[styles.card, { backgroundColor: c.backgroundElement, paddingVertical: 4 }]}>
          {data?.recent.length === 0 ? <T variant="muted" style={{ paddingVertical: 12 }}>No orders yet.</T> : null}
          {data?.recent.map((o, i) => (
            <Pressable
              key={o.id}
              onPress={() => router.push('/admin/orders')}
              style={({ pressed }) => [
                styles.orderRow,
                { opacity: pressed ? 0.6 : 1, borderTopWidth: i ? StyleSheet.hairlineWidth : 0, borderColor: c.border },
              ]}>
              <View style={{ flex: 1 }}>
                <T style={{ fontWeight: '600' }} numberOfLines={1}>
                  {o.shipping_address?.name ?? 'Customer'}
                </T>
                <T variant="small" numberOfLines={1}>
                  #{o.id.slice(0, 8).toUpperCase()} · {o.shipping_address?.city} · {timeAgo(o.created_at, now)}
                </T>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 4 }}>
                <T style={{ fontWeight: '700' }}>{rupees(o.total_paise)}</T>
                <StatusPill status={o.status} />
              </View>
            </Pressable>
          ))}
        </View>
      </Section>

      {GROUPS.map((g) => (
        <Section key={g.title} title={g.title}>
          <View style={styles.tileGrid}>
            {g.items.map((item) => (
              <Tile key={item.label} item={item} />
            ))}
          </View>
        </Section>
      ))}
    </View>
  );

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.background }}
      contentContainerStyle={{ paddingBottom: 48 }}
      refreshControl={<RefreshControl refreshing={loading && !!data} onRefresh={reload} />}>
      <View style={{ width: '100%', maxWidth: wide ? 1100 : MaxContentWidth, alignSelf: 'center', padding: 16, gap: 20 }}>
        <View>
          <T variant="small">{new Date(now).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</T>
          <T variant="title">{greeting(new Date(now).getHours())}</T>
          <T variant="muted">Here is how {Brand.name} is doing.</T>
        </View>
        {error ? (
          <Pressable onPress={reload}>
            <T style={{ color: c.danger }}>Could not load the dashboard: {error.message}. Tap to retry.</T>
          </Pressable>
        ) : null}
        {wide ? (
          <View style={{ flexDirection: 'row', gap: 24, alignItems: 'flex-start' }}>
            <View style={{ flex: 3 }}>{left}</View>
            <View style={{ flex: 2 }}>{right}</View>
          </View>
        ) : (
          <>
            {left}
            {right}
          </>
        )}
      </View>
    </ScrollView>
  );
}

function change(now: number, before: number, vs: string): { text: string; up: boolean } | null {
  if (before === 0) return now > 0 ? { text: `New vs ${vs}`, up: true } : null;
  const pct = Math.round(((now - before) / before) * 100);
  return { text: `${pct >= 0 ? '▲' : '▼'} ${Math.abs(pct)}% vs ${vs}`, up: pct >= 0 };
}

function Kpi({ label, value, note, change: ch }: { label: string; value: string; note: string; change: { text: string; up: boolean } | null }) {
  const c = useColors();
  return (
    <Pressable
      onPress={() => router.push('/admin/sales')}
      style={({ pressed }) => [styles.card, { flex: 1, backgroundColor: c.backgroundElement, gap: 2, opacity: pressed ? 0.7 : 1 }]}>
      <T variant="small">{label}</T>
      <T style={{ fontSize: 24, fontWeight: '800' }} numberOfLines={1}>
        {value}
      </T>
      <T variant="small">{note}</T>
      {ch ? (
        <T variant="small" style={{ color: ch.up ? c.success : c.danger, fontWeight: '600' }}>
          {ch.text}
        </T>
      ) : null}
    </Pressable>
  );
}

function Section({ title, action, children }: { title: string; action?: { label: string; href: Href }; children: ReactNode }) {
  const c = useColors();
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <T variant="heading">{title}</T>
        {action ? (
          <Pressable onPress={() => router.push(action.href)} hitSlop={8}>
            <T style={{ color: c.tint, fontWeight: '600' }}>{action.label} ›</T>
          </Pressable>
        ) : null}
      </View>
      {children}
    </View>
  );
}

type Todo = { label: string; count: number; icon: IconName; href: Href; urgent?: boolean };

function TodoCard({ todo }: { todo: Todo }) {
  const c = useColors();
  const accent = todo.urgent ? c.tint : c.text;
  return (
    <Pressable
      onPress={() => router.push(todo.href)}
      accessibilityLabel={`${todo.count} ${todo.label}`}
      style={({ pressed }) => [
        styles.card,
        styles.todo,
        { backgroundColor: c.backgroundElement, borderColor: todo.urgent ? c.tint : 'transparent', opacity: pressed ? 0.7 : 1 },
      ]}>
      <Icon ios={todo.icon.ios} android={todo.icon.android} size={22} color={accent} />
      <T style={{ fontSize: 26, fontWeight: '800', color: accent }}>{todo.count}</T>
      <T variant="small" numberOfLines={2}>
        {todo.label}
      </T>
    </Pressable>
  );
}

const STATUS_TONE: Record<OrderStatus, 'action' | 'progress' | 'done' | 'bad'> = {
  pending_payment: 'progress',
  paid: 'action',
  needs_review: 'action',
  packed: 'progress',
  shipped: 'progress',
  delivered: 'done',
  cancelled: 'bad',
  refunded: 'bad',
};

function StatusPill({ status }: { status: OrderStatus }) {
  const c = useColors();
  const tone = STATUS_TONE[status];
  const color = tone === 'action' ? c.tint : tone === 'done' ? c.success : tone === 'bad' ? c.danger : c.textSecondary;
  return (
    <View style={{ borderRadius: 999, borderWidth: 1, borderColor: color, paddingHorizontal: 8, paddingVertical: 1 }}>
      <T style={{ fontSize: 11, fontWeight: '700', color }}>{statusLabel[status]}</T>
    </View>
  );
}

type TileItem = { label: string; sub: string; icon: IconName; href: Href };

const GROUPS: { title: string; items: TileItem[] }[] = [
  {
    title: 'Catalogue',
    items: [
      { label: 'Products', sub: 'Edit, publish, stock', icon: { ios: 'tag', android: 'sell' }, href: '/admin/products' },
      { label: 'Add product', sub: 'One at a time', icon: { ios: 'plus.square', android: 'add_box' }, href: '/admin/product-new' },
      { label: 'Bulk upload', sub: 'From a CSV file', icon: { ios: 'square.and.arrow.up', android: 'upload_file' }, href: '/admin/import' },
      { label: 'Low stock', sub: 'Restock and alerts', icon: { ios: 'exclamationmark.triangle', android: 'warning' }, href: '/admin/low-stock' },
      { label: 'Seasons', sub: 'Collections and dates', icon: { ios: 'calendar', android: 'calendar_month' }, href: '/admin/seasons' },
      { label: 'Categories', sub: 'Shop by type', icon: { ios: 'square.grid.2x2', android: 'grid_view' }, href: '/admin/categories' },
    ],
  },
  {
    title: 'Sales and customers',
    items: [
      { label: 'Orders', sub: 'Pack and ship', icon: { ios: 'shippingbox', android: 'inventory_2' }, href: '/admin/orders' },
      { label: 'Sales report', sub: 'Revenue and top items', icon: { ios: 'chart.bar', android: 'bar_chart' }, href: '/admin/sales' },
      { label: 'Customers', sub: 'Who buys, how much', icon: { ios: 'person.2', android: 'group' }, href: '/admin/customers' },
      { label: 'Coupons', sub: 'Discount codes', icon: { ios: 'ticket', android: 'confirmation_number' }, href: '/admin/coupons' },
    ],
  },
  {
    title: 'Service',
    items: [
      { label: 'Requests', sub: 'Cancels and returns', icon: { ios: 'arrow.uturn.left', android: 'assignment_return' }, href: '/admin/requests' },
      { label: 'Reviews & Q&A', sub: 'Answer and moderate', icon: { ios: 'star.bubble', android: 'reviews' }, href: '/admin/feedback' },
      { label: 'Delivery areas', sub: 'PIN codes and days', icon: { ios: 'map', android: 'map' }, href: '/admin/delivery' },
    ],
  },
];

function Tile({ item }: { item: TileItem }) {
  const c = useColors();
  return (
    <Pressable
      onPress={() => router.push(item.href)}
      accessibilityRole="button"
      accessibilityLabel={item.label}
      style={({ pressed }) => [styles.card, styles.tile, { backgroundColor: c.backgroundElement, opacity: pressed ? 0.7 : 1 }]}>
      <View style={[styles.tileIcon, { backgroundColor: `${Brand.primary}1A` }]}>
        <Icon ios={item.icon.ios} android={item.icon.android} size={22} color={c.tint} />
      </View>
      <T style={{ fontWeight: '700' }} numberOfLines={1}>
        {item.label}
      </T>
      <T variant="small" numberOfLines={1}>
        {item.sub}
      </T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, padding: 14 },
  todoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  todo: { flexGrow: 1, flexBasis: '30%', minWidth: 100, gap: 2, borderWidth: 1.5 },
  orderRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  tileGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { flexBasis: '47%', flexGrow: 1, gap: 4 },
  tileIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
});
