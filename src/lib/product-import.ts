import { parseCsv } from './csv';
import { supabase } from './supabase';

/** Columns, in template order. Only name and price are needed for a new product. */
export const IMPORT_COLUMNS = [
  'name',
  'price',
  'mrp',
  'option',
  'sku',
  'stock',
  'option_price',
  'season',
  'category',
  'description',
  'images',
  'gst_rate',
  'hsn',
  'published',
  'low_stock_alert',
] as const;
type Column = (typeof IMPORT_COLUMNS)[number];

export const IMPORT_TEMPLATE = [
  IMPORT_COLUMNS.join(','),
  'Brass Diya,299,399,Small,DIYA-S,20,,diwali,puja,Hand-made brass diya,https://example.com/diya.jpg,12,,yes,5',
  'Brass Diya,,,Large,DIYA-L,10,449,,,,,,,,',
  ',,,,LIGHT-WW,100,,,,,,,,,',
].join('\n');

// Friendlier header spellings people use in spreadsheets.
const ALIASES: Record<string, Column> = {
  product: 'name',
  'product name': 'name',
  title: 'name',
  'selling price': 'price',
  'price (rs)': 'price',
  'price (₹)': 'price',
  'max retail price': 'mrp',
  variant: 'option',
  size: 'option',
  quantity: 'stock',
  qty: 'stock',
  'option price': 'option_price',
  'variant price': 'option_price',
  collection: 'season',
  image: 'images',
  'image urls': 'images',
  photos: 'images',
  gst: 'gst_rate',
  'gst %': 'gst_rate',
  'hsn code': 'hsn',
  live: 'published',
  'low stock alert': 'low_stock_alert',
  'alert at': 'low_stock_alert',
};

export type ImportRow = { line: number } & Partial<Record<Exclude<Column, 'images' | 'published'>, string>> & {
    images?: string[];
    published?: boolean;
  };
export type ParsedImport = { rows: ImportRow[]; errors: string[]; unknownColumns: string[]; products: number; restocks: number };

const MONEY = /^\d+(\.\d{1,2})?$/;
const INT = /^\d+$/;
const YES = new Set(['yes', 'y', 'true', '1', 'published', 'live']);
const NO = new Set(['no', 'n', 'false', '0', 'draft', '']);

/** Reads the CSV and checks every row, so mistakes show before anything is saved. */
export function parseProductCsv(text: string): ParsedImport {
  const table = parseCsv(text);
  const errors: string[] = [];
  const blank = (cells: string[]) => cells.every((f) => f.trim() === '');
  while (table.length && blank(table[0])) table.shift();
  if (table.filter((r) => !blank(r)).length < 2) return { rows: [], errors: ['The file needs a header row and at least one product row.'], unknownColumns: [], products: 0, restocks: 0 };

  const header = table[0].map((h) => h.trim().toLowerCase());
  const columns = header.map((h) => (IMPORT_COLUMNS as readonly string[]).includes(h.replace(/ /g, '_')) ? (h.replace(/ /g, '_') as Column) : ALIASES[h] ?? null);
  const unknownColumns = header.filter((h, i) => h && !columns[i]);
  if (!columns.includes('name') && !columns.includes('sku')) errors.push('Add a "name" column (or "sku" to restock existing options).');

  const rows: ImportRow[] = [];
  const seenSkus = new Map<string, number>();
  const names = new Set<string>();
  let restocks = 0;

  table.slice(1).forEach((cells, k) => {
    if (blank(cells)) return;
    const line = k + 2;
    const row: ImportRow = { line };
    const bad = (msg: string) => errors.push(`Row ${line}: ${msg}`);
    columns.forEach((col, i) => {
      const value = (cells[i] ?? '').trim();
      if (!col || value === '') return;
      if (col === 'images') row.images = value.split(/[|\s]+/).filter(Boolean);
      else if (col === 'published') {
        if (YES.has(value.toLowerCase())) row.published = true;
        else if (NO.has(value.toLowerCase())) row.published = false;
        else bad(`published should be yes or no, not "${value}"`);
      } else row[col] = col === 'price' || col === 'mrp' || col === 'option_price' ? value.replace(/[₹,\s]|^rs\.?/gi, '') : value;
    });

    for (const col of ['price', 'mrp', 'option_price'] as const) {
      if (row[col] !== undefined && !MONEY.test(row[col]!)) bad(`${col} should be an amount in rupees like 299 or 299.50, not "${row[col]}"`);
    }
    for (const col of ['stock', 'low_stock_alert'] as const) {
      if (row[col] !== undefined && !INT.test(row[col]!)) bad(`${col} should be a whole number, not "${row[col]}"`);
    }
    if (row.gst_rate !== undefined && !['0', '3', '5', '12', '18', '28'].includes(row.gst_rate.replace(/%$/, ''))) {
      bad(`gst_rate should be 0, 3, 5, 12, 18 or 28, not "${row.gst_rate}"`);
    } else if (row.gst_rate) row.gst_rate = row.gst_rate.replace(/%$/, '');
    if (row.price && row.mrp && Number(row.mrp) < Number(row.price)) bad('mrp is lower than price');
    if (row.images?.some((u) => !/^https:\/\//i.test(u))) bad('image links must start with https://');
    if (row.sku) {
      const prev = seenSkus.get(row.sku.toLowerCase());
      if (prev) bad(`sku ${row.sku} is also on row ${prev}`);
      seenSkus.set(row.sku.toLowerCase(), line);
    }
    if (!row.name && !row.sku) bad('needs a name, or a sku to restock');
    if (!row.name && row.sku) restocks++;
    if (row.name) names.add(row.name.toLowerCase());
    rows.push(row);
  });

  return { rows, errors, unknownColumns, products: names.size, restocks };
}

export type ImportResult = { created_products: number; created_options: number; updated_options: number };

/** Saves all rows in one go: if any row fails, nothing is changed. */
export async function importProducts(rows: ImportRow[]): Promise<ImportResult> {
  const { data, error } = await supabase.rpc('admin_import_products', { p_rows: rows });
  if (error) throw error;
  return data as ImportResult;
}
