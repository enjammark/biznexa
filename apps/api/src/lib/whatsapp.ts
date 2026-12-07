export function normalizeE164(value: string) {
  const normalized = value.replace(/[\s().-]/g, "");
  if (!/^\+[1-9]\d{7,14}$/.test(normalized)) {
    throw new Error("Enter a phone number in international E.164 format, for example +973XXXXXXXX.");
  }
  return normalized;
}

export async function sendWhatsAppOtp(phone: string, code: string) {
  const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const version = (process.env.WHATSAPP_GRAPH_API_VERSION || "v27.0").trim();
  const template = (process.env.WHATSAPP_OTP_TEMPLATE_NAME || "biznexa_otp").trim();
  const language = (process.env.WHATSAPP_OTP_TEMPLATE_LANGUAGE || "en_US").trim();
  if (!token || !phoneNumberId || !/^v\d+\.\d+$/.test(version) || !/^[a-z0-9_]+$/i.test(template)) {
    throw new Error("Meta WhatsApp Cloud API is not configured.");
  }
  const response = await fetch("https://graph.facebook.com/" + version + "/" + encodeURIComponent(phoneNumberId) + "/messages", {
    method: "POST",
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    signal: AbortSignal.timeout(10000),
    body: JSON.stringify({
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: phone.replace(/^\+/, ""),
      type: "template",
      template: {
        name: template,
        language: { code: language },
        components: [{ type: "body", parameters: [{ type: "text", text: code }] }],
      },
    }),
  });
  const result = await response.json().catch(() => ({})) as { error?: { message?: string } };
  if (!response.ok) {
    throw new Error(result.error?.message || "Meta WhatsApp message delivery failed.");
  }
}

export async function sendWhatsAppText(phone: string, body: string) {
  const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const version = (process.env.WHATSAPP_GRAPH_API_VERSION || "v27.0").trim();
  if (!token || !phoneNumberId || !/^v\\d+\\.\\d+$/.test(version)) {
    throw new Error("Meta WhatsApp Cloud API is not configured.");
  }
  const response = await fetch("https://graph.facebook.com/" + version + "/" + encodeURIComponent(phoneNumberId) + "/messages", {
    method: "POST",
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    signal: AbortSignal.timeout(10000),
    body: JSON.stringify({
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: phone.replace(/^\\+/, ""),
      type: "text",
      text: { preview_url: false, body: body.slice(0, 4096) },
    }),
  });
  const result = await response.json().catch(() => ({})) as { error?: { message?: string } };
  if (!response.ok) throw new Error(result.error?.message || "WhatsApp message delivery failed.");
}
