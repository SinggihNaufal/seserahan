export type UserRole = "customer" | "admin";

export type ProductType = "seserahan" | "undangan_digital";

export type OrderStatus =
  | "pending_payment"
  | "payment_submitted"
  | "confirmed"
  | "in_progress"
  | "ready"
  | "completed"
  | "cancelled";

export type ReturnStatus =
  | "not_applicable"
  | "scheduled"
  | "rented"
  | "returned"
  | "late"
  | "damaged";

export type PaymentStatus =
  | "unpaid"
  | "paid_demo"
  | "submitted_for_review"
  | "paid_manual"
  | "failed"
  | "expired"
  | "refunded";

export type InvitationRevisionStatus =
  | "requested"
  | "invoice_sent"
  | "paid"
  | "completed"
  | "cancelled";

export interface InvitationRevision {
  id: string;
  order_id: string;
  user_id: string;
  revision_number: number;
  is_paid_extra: boolean;
  fee_amount: number;
  invoice_number: string | null;
  request_note: string;
  admin_note: string | null;
  status: InvitationRevisionStatus;
  invoice_sent_at: string | null;
  paid_at: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Profile {
  id: string;
  full_name: string;
  phone: string;
  role: UserRole;
  created_at: string;
  updated_at: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  sort_order: number;
  is_active: boolean;
  created_at: string;
}

export interface ProductImage {
  id: string;
  product_id: string;
  image_url: string;
  alt_text: string;
  sort_order: number;
}

export interface ProductVariant {
  id: string;
  product_id: string;
  name: string;
  description: string;
  price: number;
  is_active: boolean;
}

export interface Product {
  id: string;
  category_id: string;
  name: string;
  slug: string;
  short_description: string;
  description: string;
  terms_conditions?: string;
  preview_url?: string;
  base_price: number;
  cover_image: string;
  is_active: boolean;
  is_featured: boolean;
  product_type: ProductType;
  created_at: string;
  updated_at: string;
}

export interface ProductWithRelations extends Product {
  category?: Category | null;
  images?: ProductImage[];
  variants?: ProductVariant[];
}

export interface CartItem {
  id: string;
  user_id: string;
  product_id: string;
  variant_id: string | null;
  quantity: number;
  created_at: string;
  updated_at: string;
}

export interface CartItemWithProduct extends CartItem {
  product: ProductWithRelations;
  variant: ProductVariant | null;
}

export interface Order {
  id: string;
  order_number: string;
  user_id: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  event_date: string | null;
  rental_start_date?: string | null;
  return_date?: string | null;
  return_status?: ReturnStatus;
  damage_fee?: number;
  return_notes?: string | null;
  shipping_address: string | null;
  customer_note: string | null;
  subtotal: number;
  total: number;
  order_status: OrderStatus;
  created_at: string;
  updated_at: string;
}

export interface OrderItem {
  id: string;
  order_id: string;
  product_id: string | null;
  variant_id: string | null;
  product_name_snapshot: string;
  variant_name_snapshot: string;
  product_type_snapshot?: ProductType;
  terms_snapshot?: string;
  unit_price: number;
  quantity: number;
  line_total: number;
  custom_details: Record<string, string | number | boolean | null>;
}

export interface Payment {
  id: string;
  order_id: string;
  method: string;
  amount: number;
  payment_status: PaymentStatus;
  is_demo: boolean;
  proof_url: string | null;
  paid_at: string | null;
  created_at: string;
}

export interface OrderWithDetails extends Order {
  items: OrderItem[];
  payments: Payment[];
}

export interface AdminLog {
  id: string;
  admin_id: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
  admin_profile?: Pick<Profile, "full_name"> | null;
}
