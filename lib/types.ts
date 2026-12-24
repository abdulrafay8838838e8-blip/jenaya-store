export type Category = {
  id: string;
  name: string;
  slug: string;
  description: string;
  image_path: string | null;
  sort_order: number;
  is_visible: boolean;
};

export type ProductImage = {
  id: string;
  storage_path: string;
  alt: string;
  sort_order: number;
  is_primary: boolean;
  is_cutout: boolean;
};

export type Variant = {
  id: string;
  color_name: string | null;
  color_hex: string | null;
  size: string | null;
  price_paisa: number | null;
  stock: number;
  is_active: boolean;
  sort_order: number;
};

export type Product = {
  id: string;
  category_id: string | null;
  name: string;
  slug: string;
  short_description: string;
  description: string;
  price_paisa: number;
  sale_price_paisa: number | null;
  effective_price_paisa: number | null;
  stock: number;
  sku: string | null;
  tags: string[];
  allows_customization: boolean;
  customization_prompt: string;
  production_time: string;
  is_featured: boolean;
  is_published: boolean;
  is_sold_out: boolean;
  is_available: boolean;
  created_at: string;
  updated_at: string;
  product_images: ProductImage[];
  product_variants: Variant[];
  categories: { name: string; slug: string } | null;
};

export type Settings = {
  brand_name: string;
  logo_path: string | null;
  contact_email: string;
  whatsapp_number: string;
  instagram_url: string;
  currency_code: string;
  currency_symbol: string;
  shipping_paisa: number;
  free_shipping_threshold_paisa: number | null;
  shipping_confirmed: boolean;
  business_address: string;
  order_policy: string;
  low_stock_threshold: number;
};

export type SectionKey = "announcement" | "hero" | "categories" | "featured" | "story" | "instagram" | "newsletter";
export type Section = {
  key: SectionKey;
  heading: string;
  body: string;
  images: string[];
  primary_label: string;
  primary_href: string;
  secondary_label: string;
  secondary_href: string;
  is_visible: boolean;
  sort_order: number;
};

export type PaymentMethod = {
  id: string;
  name: string;
  description: string;
  instructions: string;
  account_title: string;
  account_number: string;
  is_manual: boolean;
  is_enabled: boolean;
  sort_order: number;
};

export type InstagramPost = { id: string; image_path: string; caption: string; link: string; sort_order: number };
export type ContentPage = { slug: string; title: string; body: string; is_approved: boolean; updated_at: string };

export const ORDER_STATUSES = {
  pending: "Pending",
  confirmed: "Confirmed",
  in_production: "In production",
  ready: "Ready for dispatch",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
} as const;
export type OrderStatus = keyof typeof ORDER_STATUSES;

export const PAYMENT_STATUSES = {
  pending: "Not paid yet",
  submitted: "Proof to check",
  verified: "Paid",
  rejected: "Proof rejected",
  refunded: "Refunded",
} as const;
export type PaymentStatus = keyof typeof PAYMENT_STATUSES;

export type QuoteLine = {
  product_id: string;
  variant_id: string | null;
  name: string | null;
  slug: string | null;
  variant_label: string | null;
  image_path: string | null;
  unit_price_paisa: number | null;
  quantity: number;
  available: number;
  state: "ok" | "unavailable" | "sold_out" | "insufficient_stock" | "choose_option";
  customization: string;
};
export type Quote = {
  lines: QuoteLine[];
  can_checkout: boolean;
  subtotal_paisa: number;
  discount_paisa: number;
  shipping_paisa: number;
  total_paisa: number;
  free_shipping_threshold_paisa: number | null;
  discount: null | {
    code: string;
    state: "applied" | "not_found" | "expired" | "used_up" | "min_order";
    min_order_paisa: number | null;
  };
};

export type CustomerOrder = {
  order_number: string;
  status: OrderStatus;
  created_at: string;
  subtotal_paisa: number;
  discount_paisa: number;
  shipping_paisa: number;
  total_paisa: number;
  discount_code: string | null;
  first_name: string;
  payment: {
    method: string;
    name: string;
    is_manual: boolean;
    status: PaymentStatus;
    instructions: string;
    account_title: string;
    account_number: string;
  };
  items: { name: string; variant_label: string | null; image_path: string | null; quantity: number; line_total_paisa: number; customization: string }[];
  history: { status: OrderStatus; at: string }[];
  delivery: null | { name: string; phone: string; email: string; address: string; city: string; postal_code: string | null };
  access_token?: string;
};

export type Result<T = undefined> = { ok: true; data: T } | { ok: false; message: string; fields?: Record<string, string> };
