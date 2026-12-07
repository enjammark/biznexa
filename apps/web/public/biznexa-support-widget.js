(function () {
  "use strict";
  var script = document.currentScript;
  var base = (script && script.dataset.apiBase) || (script ? new URL(script.src).origin : window.location.origin);
  var api = base.replace(/\/+$/, "") + "/api/support";
  var storageKey = "biznexa-support-session:" + window.location.origin;
  var session = null;
  try { session = JSON.parse(sessionStorage.getItem(storageKey) || "null"); } catch (_) {}
  var style = document.createElement("style");
  style.textContent = ".bnx-support-button{position:fixed;right:22px;bottom:22px;z-index:2147483000;border:0;border-radius:999px;background:#6658cf;color:#fff;padding:14px 18px;font:600 14px system-ui;box-shadow:0 8px 28px #28205b44;cursor:pointer}.bnx-support-panel{position:fixed;right:22px;bottom:82px;z-index:2147483000;width:min(360px,calc(100vw - 28px));height:min(540px,calc(100vh - 115px));background:#fff;border:1px solid #e5e7eb;border-radius:16px;box-shadow:0 16px 55px #18233a33;display:none;flex-direction:column;overflow:hidden;font:13px system-ui;color:#263247}.bnx-support-head{background:#6658cf;color:#fff;padding:16px;font-weight:700}.bnx-support-head small{display:block;font-weight:400;opacity:.8;margin-top:4px}.bnx-support-messages{flex:1;overflow:auto;padding:12px;display:flex;flex-direction:column;gap:9px}.bnx-support-msg{max-width:88%;padding:10px 12px;border-radius:12px;background:#f1f2f7;white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.45}.bnx-support-msg.customer{align-self:flex-end;background:#efedff}.bnx-support-msg.ai{background:#eaf7f2}.bnx-support-form{padding:12px;border-top:1px solid #edf0f5;display:grid;gap:8px}.bnx-support-form input,.bnx-support-form textarea{width:100%;box-sizing:border-box;border:1px solid #dfe3ec;border-radius:8px;padding:10px;font:13px system-ui}.bnx-support-form textarea{resize:vertical;min-height:72px}.bnx-support-form button{border:0;border-radius:8px;background:#6658cf;color:#fff;padding:11px;font:600 13px system-ui;cursor:pointer}.bnx-support-error{color:#b33b3b;font-size:12px}.bnx-support-ticket{font-size:11px;color:#6d7890;padding:0 12px 8px}";
  document.head.appendChild(style);
  var button = document.createElement("button");
  button.className = "bnx-support-button";
  button.type = "button";
  button.textContent = "Chat with support";
  var panel = document.createElement("section");
  panel.className = "bnx-support-panel";
  var head = document.createElement("div");
  head.className = "bnx-support-head";
  head.appendChild(document.createTextNode("BizNexa Support"));
  var sub = document.createElement("small");
  sub.textContent = "AI assistance with human-agent escalation";
  head.appendChild(sub);
  var ticketLabel = document.createElement("div");
  ticketLabel.className = "bnx-support-ticket";
  var messages = document.createElement("div");
  messages.className = "bnx-support-messages";
  var form = document.createElement("form");
  form.className = "bnx-support-form";
  panel.append(head, ticketLabel, messages, form);
  document.body.append(button, panel);
  function node(tag, placeholder, required) {
    var el = document.createElement(tag);
    if (placeholder) el.placeholder = placeholder;
    if (required) el.required = true;
    if (tag === "textarea") el.maxLength = 5000;
    return el;
  }
  function showError(message) {
    var old = form.querySelector(".bnx-support-error");
    if (old) old.remove();
    var error = document.createElement("div");
    error.className = "bnx-support-error";
    error.textContent = message;
    form.prepend(error);
  }
  function render(data) {
    messages.replaceChildren();
    (data.messages || []).forEach(function (message) {
      if (message.isInternal) return;
      var bubble = document.createElement("div");
      bubble.className = "bnx-support-msg " + String(message.senderType || "").toLowerCase();
      bubble.textContent = message.content || "";
      messages.appendChild(bubble);
    });
    messages.scrollTop = messages.scrollHeight;
    if (data.ticketNumber) ticketLabel.textContent = "Ticket " + data.ticketNumber + " · " + (data.status || "OPEN");
  }
  async function pollForReply() {
    if (!session || !session.id || !session.token) return;
    for (var attempt = 0; attempt < 20; attempt++) {
      await new Promise(function (resolve) { window.setTimeout(resolve, 1500); });
      try {
        var response = await fetch(api + "/public/tickets/" + encodeURIComponent(session.id), { headers: { "Authorization": "Bearer " + session.token } });
        var body = await response.json();
        if (!response.ok) return;
        var history = body.data.messages || [];
        if (history.length && history[history.length - 1].senderType !== "CUSTOMER") {
          render(body.data);
          return;
        }
      } catch (_) { return; }
    }
  }
  function buildReplyForm() {
    form.replaceChildren();
    var reply = node("textarea", "Write your message…", true);
    var send = document.createElement("button");
    send.type = "submit";
    send.textContent = "Send message";
    form.append(reply, send);
    form.onsubmit = async function (event) {
      event.preventDefault();
      send.disabled = true;
      try {
        var response = await fetch(api + "/public/tickets/" + encodeURIComponent(session.id) + "/messages", {
          method: "POST", headers: { "Content-Type": "application/json", "Authorization": "Bearer " + session.token },
          body: JSON.stringify({ content: reply.value })
        });
        var body = await response.json();
        if (!response.ok) throw new Error(body.error || "Message could not be sent.");
        render(body.data);
        reply.value = "";
        void pollForReply();
      } catch (error) { showError(error.message || "Message could not be sent."); }
      finally { send.disabled = false; }
    };
  }
  async function startOrResume() {
    if (session && session.id && session.token) {
      try {
        var response = await fetch(api + "/public/tickets/" + encodeURIComponent(session.id), { headers: { "Authorization": "Bearer " + session.token } });
        var body = await response.json();
        if (response.ok) { render(body.data); buildReplyForm(); return; }
      } catch (_) {}
      session = null;
      sessionStorage.removeItem(storageKey);
    }
    form.replaceChildren();
    var name = node("input", "Your name", true); name.maxLength = 120;
    var email = node("input", "Email address", true); email.type = "email"; email.maxLength = 254;
    var subject = node("input", "What do you need help with?", true); subject.maxLength = 180;
    var message = node("textarea", "Describe the issue…", true);
    var honeypot = node("input", "", false); honeypot.name = "website"; honeypot.autocomplete = "off"; honeypot.tabIndex = -1; honeypot.style.position = "absolute"; honeypot.style.left = "-10000px";
    var send = document.createElement("button"); send.type = "submit"; send.textContent = "Start conversation";
    form.append(name, email, subject, message, honeypot, send);
    form.onsubmit = async function (event) {
      event.preventDefault(); send.disabled = true;
      try {
        var response = await fetch(api + "/public/tickets", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: name.value, email: email.value, subject: subject.value, message: message.value, website: honeypot.value }) });
        var body = await response.json();
        if (!response.ok) throw new Error(body.error || "Support request could not be created.");
        session = { id: body.data.id, token: body.data.token, ticketNumber: body.data.ticketNumber };
        // The API returns a ticket token; its identifier is also returned for the widget session.
        if (!session.id) throw new Error("The support session could not be opened. Please contact the business by email.");
        sessionStorage.setItem(storageKey, JSON.stringify(session));
        render(body.data);
        buildReplyForm();
        void pollForReply();
      } catch (error) { showError(error.message || "Support request failed."); }
      finally { send.disabled = false; }
    };
  }
  button.addEventListener("click", function () {
    var open = panel.style.display === "flex";
    panel.style.display = open ? "none" : "flex";
    if (!open && !form.dataset.initialized) { form.dataset.initialized = "1"; void startOrResume(); }
  });
})();