export type Season = {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  banner_url: string | null;
  accent_color: string;
  starts_at: string;
  ends_at: string;
  sort_order: number;
  is_published: boolean;
};

export type Category = {
  id: string;
  slug: string;
  name: string;
  icon: string;
  color: string;
  sort_order: number;
  is_published: boolean;
};

export type Variant = {
  id: string;
  product_id: string;
  name: string;
  sku: string | null;
  price_paise: number | null;
  stock: number;
  /** Alert admins when stock drops to this or below. */
  low_stock_threshold?: number;
  sort_order: number;
};

export type Product = {
  id: string;
  season_id: string | null;
  category_id: string | null;
  name: string;
  description: string | null;
  price_paise: number;
  mrp_paise: number | null;
  gst_rate: number;
  image_urls: string[];
  available_from: string | null;
  available_until: string | null;
  is_published: boolean;
  rating_avg: number | null;
  rating_count: number;
  product_variants?: Variant[];
};

export type OrderStatus =
  | 'pending_payment'
  | 'paid'
  | 'packed'
  | 'shipped'
  | 'delivered'
  | 'cancelled'
  | 'refunded'
  | 'needs_review';

export type Address = {
  name: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  pincode: string;
};

export type OrderItem = {
  id: string;
  product_id: string | null;
  variant_id: string | null;
  product_name: string;
  variant_name: string;
  image_url: string | null;
  unit_price_paise: number;
  quantity: number;
  line_total_paise: number;
};

export type Order = {
  id: string;
  user_id: string;
  status: OrderStatus;
  subtotal_paise: number;
  shipping_paise: number;
  total_paise: number;
  shipping_address: Address;
  razorpay_order_id: string | null;
  created_at: string;
  paid_at: string | null;
  courier: string | null;
  tracking_number: string | null;
  tracking_url: string | null;
  invoice_number: string | null;
  coupon_code: string | null;
  discount_paise: number;
  order_items?: OrderItem[];
  order_events?: OrderEvent[];
  order_requests?: OrderRequest[];
};

export type OrderEvent = { id: number; status: OrderStatus; created_at: string };

export type Coupon = {
  code: string;
  description: string | null;
  kind: 'percent' | 'flat';
  value: number;
  max_discount_paise: number | null;
  min_order_paise: number;
  starts_at: string;
  ends_at: string | null;
  usage_limit: number | null;
  per_user_limit: number;
  is_active: boolean;
};

export type OrderRequest = {
  id: string;
  order_id: string;
  kind: 'cancel' | 'return';
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  admin_note: string | null;
  refund_paise: number | null;
  restocked: boolean;
  created_at: string;
  resolved_at: string | null;
};

export type Review = {
  id: string;
  product_id: string;
  user_id: string;
  rating: number;
  body: string | null;
  author_name: string;
  is_hidden: boolean;
  created_at: string;
  updated_at: string;
};

export type Question = {
  id: string;
  product_id: string;
  user_id: string;
  question: string;
  answer: string | null;
  author_name: string;
  is_hidden: boolean;
  answered_at: string | null;
  created_at: string;
};
