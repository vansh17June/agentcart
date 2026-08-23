export interface ClientProductAttributes {
  batteryLifeHours?: number;
  hasANC?: boolean;
  useCase?: string[];
  [key: string]: unknown;
}

export interface ClientProduct {
  id: string;
  name: string;
  description: string;
  category: string;
  price: number; // paise
  rating: number;
  ratingCount: number;
  image: string;
  attributes: ClientProductAttributes;
  tags: string[];
  stock: number;
  compatibleProductIds: string[];
}

export interface ScoredProductClient {
  product: ClientProduct;
  matchScore: number;
  reasons: string[];
}

export interface BundleSuggestionClient {
  mainProduct: { id: string; name: string; price: number };
  addon: { id: string; name: string; price: number };
  bundleDiscountPaise: number;
  combinedPriceBeforeDiscount: number;
  bundlePrice: number;
  savings: number;
}

export interface BuyerTurnResultClient {
  summary: string;
  aiSource: "gemini" | "offline-heuristic";
  results: ScoredProductClient[];
  topPick: ScoredProductClient | null;
  bundle: BundleSuggestionClient | null;
  sessionId?: string;
}

export interface CartLineClient {
  productId: string;
  name: string;
  quantity: number;
  currentUnitPrice: number;
  snapshotUnitPrice: number;
  priceChanged: boolean;
  inStock: boolean;
  availableStock: number;
  isBundleAddon: boolean;
}

export interface CartTotalsClient {
  cartId: string;
  subtotal: number;
  discount: number;
  total: number;
  lineItems: CartLineClient[];
  priceChanged: boolean;
  outOfStock: boolean;
}

export interface GuardResultClient {
  passed: boolean;
  amount?: number;
  code?: string;
  reason?: string;
  details?: unknown;
}

export interface PaymentRequestResponse {
  demoMode: boolean;
  orderId: string;
  paymentId: string;
  razorpayOrderId: string;
  amount: number;
  currency: string;
  keyId: string | null;
}

export interface PaymentBlockedResponse {
  blocked: true;
  code: string;
  reason: string;
  details?: unknown;
}

export function formatPaise(paise: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(paise / 100);
}
