type SaleAlert = {
  receiptNumber: string;
  total: string;
  currency: string;
  paymentMethod: string;
  itemCount: number;
  occurredAt: string;
};

type LowStockAlert = {
  sku: string;
  productName: string;
  remaining: number;
  reorderAt: number;
  occurredAt: string;
};

type AlertEvent =
  | { type: "sale_completed"; sale: SaleAlert }
  | { type: "low_stock"; product: LowStockAlert };

export async function sendBusinessAlert(event: AlertEvent): Promise<void> {
  const url = process.env.GOOGLE_APPS_SCRIPT_WEBHOOK_URL?.trim();
  const token = process.env.GOOGLE_APPS_SCRIPT_WEBHOOK_TOKEN?.trim();
  if (!url || !token) return;

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, ...event }),
      signal: AbortSignal.timeout(5000),
    });
    const payload = await response.json().catch(() => null) as { result?: { ok?: boolean } } | null;
    if (!response.ok || payload?.result?.ok !== true) {
      // Alert delivery is best-effort and must never roll back a completed sale or stock update.
      process.stderr.write(`BizNexa alert delivery failed (HTTP ${response.status}).\n`);
    }
  } catch {
    process.stderr.write("BizNexa alert delivery failed; the business transaction remains saved.\n");
  }
}
