/**
 * BizNexa email alerts.
 *
 * Deploy this Apps Script as a Web App (execute as you; access: anyone).
 * Set BIZNEXA_WEBHOOK_TOKEN and BIZNEXA_ALERT_RECIPIENTS in Project Settings
 * > Script Properties before deployment. Keep the token private.
 */
function doPost(e) {
  try {
    var properties = PropertiesService.getScriptProperties();
    var expectedToken = properties.getProperty("BIZNEXA_WEBHOOK_TOKEN");
    if (!expectedToken) {
      return json_({ ok: false, error: "Email alert configuration is incomplete." }, 503);
    }

    var payload = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    if (!payload.token || payload.token !== expectedToken) {
      return json_({ ok: false, error: "Unauthorized." }, 401);
    }

    if (payload.type === "health_check") {
      return json_({ ok: true, service: "BizNexa Google Apps Script" }, 200);
    }

    if (payload.type === "support_reply") {
      var supportRecipient = safe_(payload.recipient, 254);
      var supportSubject = safe_(payload.subject, 180);
      var supportBody = safeBody_(payload.body, 5000);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(supportRecipient) || !supportSubject || !supportBody) {
        return json_({ ok: false, error: "Invalid support email." }, 400);
      }
      MailApp.sendEmail({ to: supportRecipient, subject: supportSubject, body: supportBody, name: "BizNexa Support" });
      return json_({ ok: true }, 200);
    }

    if (payload.type === "email_otp") {
      var recipient = safe_(payload.recipient, 254);
      var code = safe_(payload.code, 6);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient) || !/^\d{6}$/.test(code)) {
        return json_({ ok: false, error: "Invalid OTP message." }, 400);
      }
      MailApp.sendEmail({
        to: recipient,
        subject: "Your BizNexa verification code",
        body: "Your BizNexa verification code is " + code + ". It expires in " + safe_(payload.expiresInMinutes, 2) + " minutes. If you did not request this code, you can ignore this email.",
        name: "BizNexa"
      });
      return json_({ ok: true }, 200);
    }

    var recipients = properties.getProperty("BIZNEXA_ALERT_RECIPIENTS");
    if (!recipients) return json_({ ok: false, error: "Alert recipients are not configured." }, 503);
    var to = recipients.split(",").map(function (value) { return value.trim(); })
      .filter(function (value) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value); });
    if (!to.length) {
      return json_({ ok: false, error: "No valid alert recipient is configured." }, 400);
    }

    var subject;
    var body;
    if (payload.type === "sale_completed") {
      var sale = payload.sale || {};
      subject = "BizNexa: Sale completed " + safe_(sale.receiptNumber, 80);
      body = [
        "A sale has been completed in BizNexa.",
        "",
        "Receipt: " + safe_(sale.receiptNumber, 80),
        "Total: " + safe_(sale.currency, 8) + " " + safe_(sale.total, 32),
        "Payment: " + safe_(sale.paymentMethod, 32),
        "Items: " + safe_(sale.itemCount, 12),
        "Time: " + safe_(sale.occurredAt, 40),
        "",
        "This is an automated business alert. Do not reply to this email."
      ].join("\n");
    } else if (payload.type === "low_stock") {
      var product = payload.product || {};
      subject = "BizNexa: Low stock - " + safe_(product.productName, 100);
      body = [
        "A product has reached or fallen below its reorder level.",
        "",
        "Product: " + safe_(product.productName, 100),
        "SKU: " + safe_(product.sku, 64),
        "Remaining stock: " + safe_(product.remaining, 12),
        "Reorder level: " + safe_(product.reorderAt, 12),
        "Time: " + safe_(product.occurredAt, 40),
        "",
        "Review purchasing and inventory in BizNexa."
      ].join("\n");
    } else {
      return json_({ ok: false, error: "Unsupported event type." }, 400);
    }

    MailApp.sendEmail({ to: to.join(","), subject: subject, body: body, name: "BizNexa Alerts" });
    return json_({ ok: true }, 200);
  } catch (error) {
    return json_({ ok: false, error: "Unable to process alert." }, 500);
  }
}

function safe_(value, maxLength) {
  return String(value == null ? "" : value).replace(/[\r\n\t]/g, " ").slice(0, maxLength);
}

function json_(value, statusCode) {
  // Apps Script ContentService does not expose a configurable HTTP status code.
  // The statusCode is retained for diagnostics in the response body.
  return ContentService.createTextOutput(JSON.stringify({
    status: statusCode,
    result: value
  })).setMimeType(ContentService.MimeType.JSON);
}


/**
 * Polls a dedicated support mailbox and forwards unread messages to BizNexa.
 * Configure BIZNEXA_SUPPORT_GMAIL_QUERY and BIZNEXA_SUPPORT_API_URL.
 * Add a time-driven trigger (for example, every 5 minutes) after authorization.
 */
function forwardSupportEmails() {
  var properties = PropertiesService.getScriptProperties();
  var query = properties.getProperty("BIZNEXA_SUPPORT_GMAIL_QUERY");
  var endpoint = properties.getProperty("BIZNEXA_SUPPORT_API_URL");
  var token = properties.getProperty("BIZNEXA_WEBHOOK_TOKEN");
  if (!query || !endpoint || !token) throw new Error("Support email forwarding is not configured.");
  var threads = GmailApp.search(query, 0, 20);
  var forwarded = 0;
  threads.forEach(function (thread) {
    thread.getMessages().forEach(function (message) {
      if (!message.isUnread()) return;
      var parsed = parseSender_(message.getFrom());
      var payload = {
        token: token,
        type: "support_email_received",
        senderEmail: parsed.email,
        senderName: parsed.name,
        subject: safe_(message.getSubject(), 180),
        body: safeBody_(message.getPlainBody(), 5000),
        messageId: safe_(message.getId(), 180),
        receivedAt: message.getDate().toISOString()
      };
      var response = UrlFetchApp.fetch(endpoint, {
        method: "post",
        contentType: "application/json",
        payload: JSON.stringify(payload),
        muteHttpExceptions: true
      });
      var result = JSON.parse(response.getContentText() || "{}");
      if (response.getResponseCode() >= 200 && response.getResponseCode() < 300 && result.result && result.result.ok === true) {
        message.markRead();
        forwarded++;
      }
    });
  });
  return { forwarded: forwarded, scannedThreads: threads.length };
}

function parseSender_(value) {
  var text = String(value || "");
  var match = text.match(/^(.*?)<([^<>]+)>$/);
  var email = (match ? match[2] : text).trim().toLowerCase();
  var name = (match ? match[1] : "").replace(/^["']|["']$/g, "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Invalid sender address.");
  return { email: email, name: name.slice(0, 120) || email };
}

function safeBody_(value, maxLength) {
  return String(value == null ? "" : value).replace(/\r/g, "").slice(0, maxLength);
}
