export type PaymentProvider = "STRIPE" | "PAYHERE" | "SANDBOX";
export type TransactionStatus = "PENDING" | "SUCCEEDED" | "FAILED";

export interface WalletTransaction {
  _id: string;
  id?: string;
  type: "WALLET_TOPUP" | "JOURNEY_DEDUCTION";
  paymentProvider?: PaymentProvider | null;
  status?: TransactionStatus;
  amount: { $numberDecimal?: string } | number | string;
  createdAt: string;
  stripePaymentIntentId?: string | null;
  orderId?: string | null;
  payherePaymentId?: string | null;
  journeyId?: string | null;
  routeId?: string | null;
}

export function getTransactionAmount(amount: WalletTransaction["amount"]): number {
  if (typeof amount === "number") return Number.isFinite(amount) ? amount : 0;
  if (typeof amount === "string") return parseFloat(amount) || 0;
  const dec = amount?.$numberDecimal ?? amount?.toString?.() ?? "0";
  return parseFloat(String(dec)) || 0;
}

export function getTransactionLabel(tx: WalletTransaction): string {
  if (tx.type !== "WALLET_TOPUP") {
    return "Ride Ticket Charge";
  }
  if (
    tx.paymentProvider === "SANDBOX" ||
    tx.stripePaymentIntentId?.startsWith("sandbox_")
  ) {
    return "Top-Up (Sandbox)";
  }
  if (
    tx.paymentProvider === "PAYHERE" ||
    tx.orderId?.startsWith("STPH-") ||
    Boolean(tx.payherePaymentId)
  ) {
    return "Top-Up (PayHere)";
  }
  return "Top-Up (Stripe)";
}

export function getApiErrorMessage(err: unknown, fallback: string): string {
  if (typeof err === "object" && err !== null && "response" in err) {
    const msg = (err as { response?: { data?: { message?: string } } }).response
      ?.data?.message;
    if (msg) return msg;
  }
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

export function getTransactionStatusMeta(tx: WalletTransaction): {
  status: TransactionStatus;
  isPending: boolean;
  isFailed: boolean;
  isSucceeded: boolean;
  badgeLabel: "Pending" | "Failed" | null;
} {
  const status: TransactionStatus = tx.status ?? "SUCCEEDED";
  const isPending = status === "PENDING";
  const isFailed = status === "FAILED";
  return {
    status,
    isPending,
    isFailed,
    isSucceeded: status === "SUCCEEDED",
    badgeLabel: isPending ? "Pending" : isFailed ? "Failed" : null,
  };
}
