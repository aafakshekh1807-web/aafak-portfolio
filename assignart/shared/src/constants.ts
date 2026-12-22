export const AUDIENCES = ['school', 'college'] as const;
export type Audience = (typeof AUDIENCES)[number];

export const SCHOOL_CLASSES = [8, 9, 10, 11, 12] as const;

export const WORK_FORMATS = ['handwritten', 'printed', 'drawing', 'mixed'] as const;
export type WorkFormat = (typeof WORK_FORMATS)[number];
export const WORK_FORMAT_LABEL: Record<WorkFormat, string> = {
  handwritten: 'Handwritten',
  printed: 'Typed and printed',
  drawing: 'Drawings or diagrams',
  mixed: 'A mix of these',
};

export const ORDER_STATUSES = [
  'received', 'under_review', 'quotation_sent', 'payment_pending', 'confirmed', 'in_progress',
  'quality_check', 'ready', 'out_for_delivery', 'delivered', 'cancelled',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  received: 'Order received',
  under_review: 'Under review',
  quotation_sent: 'Quotation sent',
  payment_pending: 'Payment pending',
  confirmed: 'Confirmed',
  in_progress: 'Work in progress',
  quality_check: 'Quality check',
  ready: 'Ready for delivery',
  out_for_delivery: 'Out for delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

/** Which statuses an admin may move an order to, from each status. */
export const STATUS_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  received: ['under_review', 'payment_pending', 'confirmed', 'cancelled'],
  under_review: ['received', 'payment_pending', 'confirmed', 'cancelled'],
  quotation_sent: ['under_review', 'cancelled'],
  payment_pending: ['under_review', 'confirmed', 'cancelled'],
  confirmed: ['in_progress', 'payment_pending', 'cancelled'],
  in_progress: ['quality_check', 'confirmed', 'cancelled'],
  quality_check: ['ready', 'in_progress', 'cancelled'],
  ready: ['out_for_delivery', 'delivered', 'quality_check', 'cancelled'],
  out_for_delivery: ['delivered', 'ready', 'cancelled'],
  delivered: [],
  cancelled: ['under_review'],
};

export const PAYMENT_METHODS = ['razorpay', 'upi', 'cod'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];
export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  razorpay: 'Pay online (Razorpay)',
  upi: 'UPI transfer',
  cod: 'Cash on delivery',
};

/** Order-level payment state. Deliberately separate from the order status. */
export const PAYMENT_STATES = ['unpaid', 'pending_verification', 'partially_paid', 'paid'] as const;
export type PaymentState = (typeof PAYMENT_STATES)[number];
export const PAYMENT_STATE_LABEL: Record<PaymentState, string> = {
  unpaid: 'Not paid',
  pending_verification: 'Pending verification',
  partially_paid: 'Partly paid',
  paid: 'Paid',
};

/** State of one payment attempt. */
export const PAYMENT_RECORD_STATUSES = ['created', 'pending_verification', 'pending_collection', 'paid', 'failed', 'rejected'] as const;
export type PaymentRecordStatus = (typeof PAYMENT_RECORD_STATUSES)[number];

export const CHARGE_KINDS = ['additional', 'complexity', 'urgent', 'material', 'discount'] as const;
export type ChargeKind = (typeof CHARGE_KINDS)[number];
export const CHARGE_AMOUNT_TYPES = ['flat', 'percent', 'per_page'] as const;
export type ChargeAmountType = (typeof CHARGE_AMOUNT_TYPES)[number];

export const PRICING_MODES = ['per_page', 'quotation'] as const;
export type PricingMode = (typeof PRICING_MODES)[number];

export const UPLOAD_EXTENSIONS = ['pdf', 'jpg', 'jpeg', 'png', 'doc', 'docx'] as const;
export const UPLOAD_MAX_BYTES = 15 * 1024 * 1024;
export const UPLOAD_MAX_FILES = 10;

export const BUSINESS = {
  name: 'AssignArt',
  tagline: 'Smart Assignments for Smart Students.',
  city: 'Jodhpur',
  region: 'Rajasthan',
  whatsapp: '916367275051',
  phoneDisplay: '+91 63672 75051',
} as const;
