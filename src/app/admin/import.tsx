import { router } from 'expo-router';
import { useState } from 'react';
import { TextInput, View } from 'react-native';

import { Button, Card, Row, Screen, T, useColors } from '@/components/ui';
import { toError } from '@/lib/errors';
import { pickTextFile } from '@/lib/pick-text-file';
import { IMPORT_TEMPLATE, importProducts, parseProductCsv, type ImportResult, type ParsedImport } from '@/lib/product-import';

const COLUMN_HELP: [string, string][] = [
  ['name', 'Product name. Rows with the same name become options of one product.'],
  ['price', 'Selling price in rupees, e.g. 299. Needed for a new product.'],
  ['mrp', 'Optional MRP in rupees, for the discount badge.'],
  ['option', 'Option name like Small or 1 kg. Empty means Standard.'],
  ['sku', 'Optional code. A row with a SKU that already exists just updates its stock and price.'],
  ['stock', 'How many you have.'],
  ['option_price', 'Optional price for this option, if it differs.'],
  ['season / category', 'Name or slug, e.g. diwali or Puja Essentials.'],
  ['images', 'https links, separated by | or spaces.'],
  ['gst_rate, hsn', 'Optional. GST defaults to 18.'],
  ['published', 'yes to put it live now. New products are drafts otherwise.'],
  ['low_stock_alert', 'Alert when stock drops to this. Default 5.'],
];

export default function AdminImport() {
  const c = useColors();
  const [text, setText] = useState('');
  const [fileName, setFileName] = useState<string | null>(null);
  const [parsed, setParsed] = useState<ParsedImport | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [showHelp, setShowHelp] = useState(false);

  function check(csv: string) {
    setResult(null);
    setErr(null);
    setParsed(csv.trim() ? parseProductCsv(csv) : null);
  }

  async function pick() {
    try {
      const file = await pickTextFile();
      if (!file) return;
      setFileName(file.name);
      setText(file.text);
      check(file.text);
    } catch (e) {
      setErr(toError(e).message);
    }
  }

  async function save() {
    if (!parsed || parsed.errors.length || !parsed.rows.length) return;
    setBusy(true);
    setErr(null);
    try {
      setResult(await importProducts(parsed.rows));
      setParsed(null);
      setText('');
      setFileName(null);
    } catch (e) {
      setErr(toError(e).message);
    } finally {
      setBusy(false);
    }
  }

  const ok = parsed && !parsed.errors.length && parsed.rows.length > 0;

  return (
    <Screen edges={[]}>
      <T variant="muted">
        Add many products at once, or restock by SKU, from a spreadsheet saved as CSV. Everything is checked first, and
        if any row fails nothing is saved.
      </T>

      <Button title={fileName ? `Pick another file (${fileName})` : 'Pick a CSV file'} onPress={pick} />
      <T variant="small">Or paste the rows here:</T>
      <TextInput
        value={text}
        onChangeText={(t) => {
          setText(t);
          setFileName(null);
          check(t);
        }}
        multiline
        placeholder={IMPORT_COLUMNS_HINT}
        placeholderTextColor={c.textSecondary}
        autoCapitalize="none"
        autoCorrect={false}
        style={{ minHeight: 120, maxHeight: 220, borderWidth: 1, borderColor: c.border, borderRadius: 12, padding: 12, color: c.text, fontFamily: 'monospace', fontSize: 12, textAlignVertical: 'top' }}
      />

      {parsed ? (
        <Card style={{ gap: 6 }}>
          <T style={{ fontWeight: '700' }}>
            {parsed.rows.length} {parsed.rows.length === 1 ? 'row' : 'rows'} · {parsed.products}{' '}
            {parsed.products === 1 ? 'product' : 'products'}
            {parsed.restocks ? ` · ${parsed.restocks} restock by SKU` : ''}
          </T>
          {parsed.unknownColumns.length ? (
            <T variant="small">Ignored columns: {parsed.unknownColumns.join(', ')}</T>
          ) : null}
          {parsed.errors.slice(0, 20).map((e) => (
            <T key={e} variant="small" style={{ color: c.danger }}>
              {e}
            </T>
          ))}
          {parsed.errors.length > 20 ? (
            <T variant="small" style={{ color: c.danger }}>
              …and {parsed.errors.length - 20} more
            </T>
          ) : null}
          {ok
            ? parsed.rows.slice(0, 8).map((r) => (
                <Row key={r.line} style={{ justifyContent: 'space-between' }}>
                  <T variant="small" style={{ flex: 1 }} numberOfLines={1}>
                    {r.name ?? `SKU ${r.sku}`}
                    {r.option ? ` · ${r.option}` : ''}
                  </T>
                  <T variant="small">
                    {r.price ? `₹${r.price}` : ''}
                    {r.stock ? ` · ${r.stock} in stock` : ''}
                  </T>
                </Row>
              ))
            : null}
          {ok && parsed.rows.length > 8 ? <T variant="small">…and {parsed.rows.length - 8} more</T> : null}
          {ok ? <Button title={`Import ${parsed.rows.length} rows`} loading={busy} onPress={save} /> : null}
        </Card>
      ) : null}

      {err ? <T style={{ color: c.danger }}>{err}</T> : null}
      {result ? (
        <Card style={{ gap: 6 }}>
          <T style={{ fontWeight: '700' }}>Imported</T>
          <T variant="muted">
            {result.created_products} new products, {result.created_options} new options, {result.updated_options} options
            restocked.
          </T>
          <T variant="small">New products are drafts unless the row said published = yes. Review them before going live.</T>
          <Button title="Go to products" variant="secondary" onPress={() => router.push('/admin/products')} />
        </Card>
      ) : null}

      <Button title={showHelp ? 'Hide columns' : 'Which columns can I use?'} variant="secondary" onPress={() => setShowHelp((s) => !s)} />
      {showHelp ? (
        <Card style={{ gap: 8 }}>
          {COLUMN_HELP.map(([col, help]) => (
            <View key={col}>
              <T style={{ fontWeight: '700', fontFamily: 'monospace' }}>{col}</T>
              <T variant="small">{help}</T>
            </View>
          ))}
          <T variant="small">Example (copy into a spreadsheet, or paste above):</T>
          <T selectable style={{ fontFamily: 'monospace', fontSize: 11 }}>
            {IMPORT_TEMPLATE}
          </T>
        </Card>
      ) : null}
    </Screen>
  );
}

const IMPORT_COLUMNS_HINT = 'name,price,mrp,option,sku,stock\nBrass Diya,299,399,Small,DIYA-S,20';
