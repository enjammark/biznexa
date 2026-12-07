export async function sendSupportEmail(recipient: string, subject: string, body: string) {
  const url = process.env.GOOGLE_APPS_SCRIPT_WEBHOOK_URL?.trim();
  const token = process.env.GOOGLE_APPS_SCRIPT_WEBHOOK_TOKEN?.trim();
  if (!url || !token) throw new Error("Google Apps Script email integration is not configured.");
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(10000),
    body: JSON.stringify({ token, type: "support_reply", recipient, subject: subject.slice(0, 180), body: body.slice(0, 5000) }),
  });
  const payload = await response.json().catch(() => null) as { result?: { ok?: boolean } } | null;
  if (!response.ok || payload?.result?.ok !== true) throw new Error("Support email could not be delivered.");
}
