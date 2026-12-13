import { useState } from 'react';
import { View } from 'react-native';

import { DailyBars, RankedBars } from '@/components/bar-chart';
import { PickPills } from '@/components/pick-pills';
import { Card, ErrorView, Loading, Row, Screen, T, useColors } from '@/components/ui';
import { formatPaise } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import { useAsync } from '@/lib/use-async';

type Summary = {
  from: string;
  totals: { revenue_paise: number; orders: number; discount_paise: number; items: number };
  daily: { day: string; revenue_paise: number; orders: number }[];
  by_category: { name: string; revenue_paise: number }[];
  by_season: { name: string; revenue_paise: number }[];
  top_products: { name: string; quantity: number; revenue_paise: number }[];
};

const RANGES = [
  { id: '7', name: '7 days' },
  { id: '30', name: '30 days' },
  { id: '90', name: '90 days' },
];
const dayLabel = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
// Whole rupees read faster on a dashboard.
const rupees = (paise: number) => formatPaise(Math.round(paise / 100) * 100);

export default function SalesDashboard() {
  const c = useColors();
  const [range, setRange] = useState('30');
  const { data, error, loading, reload } = useAsync(`sales:${range}`, async () => {
    const { data: d, error: err } = await supabase.rpc('sales_summary', { p_days: Number(range) });
    if (err) throw err;
    return d as Summary;
  });

  const t = data?.totals;
  return (
    <Screen edges={[]}>
      <PickPills label="Period" options={RANGES} value={range} onChange={(v) => setRange(v ?? '30')} />
      {loading && !data ? <Loading /> : null}
      {error ? <ErrorView error={error} onRetry={reload} /> : null}
      {data && t ? (
        <>
          <Row style={{ flexWrap: 'wrap' }}>
            <Stat label="Revenue" value={rupees(t.revenue_paise)} />
            <Stat label="Orders" value={String(t.orders)} />
            <Stat label="Avg order" value={t.orders ? rupees(t.revenue_paise / t.orders) : '–'} />
            <Stat label="Items sold" value={String(t.items)} />
          </Row>
          {t.discount_paise > 0 ? <T variant="small">Coupons gave away {rupees(t.discount_paise)} in this period.</T> : null}

          <Card style={{ gap: 12 }}>
            <T variant="heading">Revenue per day</T>
            <DailyBars
              data={data.daily.map((d) => ({ label: dayLabel(d.day), value: d.revenue_paise }))}
              format={rupees}
              color={c.tint}
            />
          </Card>

          <Card style={{ gap: 12 }}>
            <T variant="heading">By category</T>
            <RankedBars rows={data.by_category.map((r) => ({ name: r.name, value: r.revenue_paise }))} format={rupees} color={c.tint} />
          </Card>

          <Card style={{ gap: 12 }}>
            <T variant="heading">By season</T>
            <RankedBars rows={data.by_season.map((r) => ({ name: r.name, value: r.revenue_paise }))} format={rupees} color={c.tint} />
          </Card>

          <Card style={{ gap: 12 }}>
            <T variant="heading">Top products</T>
            <RankedBars
              rows={data.top_products.map((r) => ({ name: r.name, value: r.revenue_paise, note: `${r.quantity} sold` }))}
              format={rupees}
              color={c.tint}
            />
          </Card>
          <T variant="small">Paid orders only, by payment date (India time). Cancelled and refunded orders are left out.</T>
        </>
      ) : null}
    </Screen>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Card style={{ flexGrow: 1, flexBasis: '45%' }}>
      <View>
        <T variant="small">{label}</T>
        <T style={{ fontSize: 20, fontWeight: '700' }}>{value}</T>
      </View>
    </Card>
  );
}
