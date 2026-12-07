# BizNexa

**A practical business management platform for a single business and location.**

BizNexa is a full-stack business management application being built for the Enable AI Academy assignment. The repository currently contains the React web workspace, Express API foundation, PostgreSQL/Prisma relational schema, responsive dashboard shell, and a GitHub Codespaces configuration.

## Current implementation

- React + TypeScript + Vite web application
- Node.js + Express + TypeScript API with a health endpoint
- Prisma schema for users, roles, categories, products, customers, sales and sale items
- Secure email/password login with HTTP-only session cookies, hashed passwords, email OTP and optional Meta WhatsApp Cloud API OTP registration
- Point-of-sale checkout with server-side configurable VAT, split tender payments, transactional stock deductions, optional customer association and printable receipts
- Physical product and non-stock service catalogue items with barcode lookup and scanner-friendly POS search
- Product photos by URL, categories and low-stock filtering
- Customer directory with owner-managed creation and duplicate-aware CSV imports
- Supplier directory, multi-line purchase orders, stock receiving and inventory audit movements
- Expense register, staff/cashier account management, attendance clock-in/out and task assignment
- Customer invoices with configurable VAT, due dates, draft/issue/void workflow, partial payments and outstanding balance tracking
- Owner-configurable business name, currency, VAT rate and timezone
- CSV imports for products/services, customers, suppliers and opening stock balances; imports never overwrite existing catalogue/customer/supplier records
- Google Apps Script sale and low-stock email notification integration (deployment and delivery require owner setup)
- AI-first support centre with ticket history, Qwen analyst/reviewer, human escalation, support-agent roles and configurable weekly working hours
- Owner/admin sales summary with Bahrain-local daily sales, monthly sales, top products, recent transactions and CSV export
- Owner sales summary with Bahrain-local daily sales, monthly sales, top products and recent transactions
- Responsive BizNexa dashboard shell with API connectivity status
- GitHub Codespaces dev container and a GitHub Actions verification workflow

The application includes the business modules listed above. GitHub Actions type-check/build and CodeQL are used to verify changes. Database migrations must still be applied to a dedicated, empty BizNexa PostgreSQL database before first runtime use; live deployment and external integrations require owner setup.

See [CSV import formats and data-safety behaviour](docs/csv-imports.md) before importing business data.

## Planned technology and integrations

- **Database:** dedicated PostgreSQL database with Prisma ORM
- **AI:** Ollama, called only from the server; Qwen2.5-Coder analyst plus Qwen2.5 reviewer, both configurable
- **Authentication:** email/password and email OTP; WhatsApp OTP via Meta Cloud API. Google sign-in remains deferred until OAuth credentials are available.
- **Development:** GitHub Codespaces first; deployment later

## Configure local Ollama AI

BizNexa uses two locally hosted Ollama models. The API sends only aggregated sales and stock metrics to these models; customer names, email addresses and phone numbers are not included in the AI context. The analyst model prepares an answer, then the reviewer model checks it against the same metrics. If the reviewer is unavailable, BizNexa labels the result as not peer-reviewed instead of claiming it passed review.

1. Install Ollama on a machine that the BizNexa API can reach.
2. Pull the two models: `ollama pull qwen2.5-coder:7b` and `ollama pull qwen2.5:7b`.
3. Set `OLLAMA_BASE_URL`, `OLLAMA_ANALYST_MODEL`, `OLLAMA_REVIEWER_MODEL` and optionally `OLLAMA_TIMEOUT_MS` in the API environment.
4. Start Ollama and open **AI insights** as an Owner/Admin. BizNexa checks that both configured models are installed before enabling reviewed insights.

`localhost` means the same host/container as the API. If the API runs in a cloud container and Ollama runs on a different computer, configure a private, authenticated network path; do not expose Ollama's unauthenticated port directly to the public internet. The model download and inference happen on your Ollama machine, not inside GitHub.

## Meta WhatsApp Cloud API for registration OTP

WhatsApp registration sends an approved message template through Meta Graph API. Configure `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_GRAPH_API_VERSION` (currently defaulted to `v27.0`), `WHATSAPP_OTP_TEMPLATE_NAME` and `WHATSAPP_OTP_TEMPLATE_LANGUAGE`. The template must be approved by Meta and contain one body text placeholder for the six-digit code. Grant the app `whatsapp_business_messaging` permission and keep the access token server-side. Phone numbers must be entered in international E.164 format. Codes expire after 10 minutes, allow up to five attempts and have a 60-second resend cooldown.

## Omnichannel support setup

The in-app support centre is available after login. Public website chat can be embedded with `<script src="https://YOUR-BIZNEXA-WEB-APP/biznexa-support-widget.js" data-api-base="https://YOUR-BIZNEXA-API"></script>` and the website origin must be added to `PUBLIC_SUPPORT_ALLOWED_ORIGINS`. The widget uses a ticket-scoped, seven-day token stored in the current browser tab and does not receive a BizNexa account session. Public ticket creation is rate-limited per IP and uses a honeypot field.

For WhatsApp inbound support, configure the Meta webhook callback as `https://YOUR-BIZNEXA-API/api/support/webhooks/whatsapp`, set `WHATSAPP_WEBHOOK_VERIFY_TOKEN` and `WHATSAPP_APP_SECRET`, and subscribe the WhatsApp app to `messages`. Inbound messages create or continue WhatsApp tickets; AI responses are sent within the customer-service window. Agent replies use the same text-message route; Meta may reject free-form messages outside its customer-service window, in which case the delivery is marked failed for human follow-up.

For email inbound support, deploy the updated Google Apps Script, add Script Properties `BIZNEXA_SUPPORT_GMAIL_QUERY` (for example, a query scoped to the dedicated support inbox) and `BIZNEXA_SUPPORT_API_URL` (the `/api/support/webhooks/email` endpoint), then create a time-driven trigger for `forwardSupportEmails`. The script requires the `gmail.modify` scope to read and mark forwarded messages as read. Outbound email replies are sent by the same Apps Script web app.

The support metrics endpoint tracks ticket volume, channels, first-response time, resolution time, SLA breaches and agent workload over the last 30 days. Owners can set agent availability; escalated tickets are assigned to the least-loaded available support agent.

## AI-first support and human working hours

Authenticated users can create support tickets and view their own conversation history. The configured Ollama analyst answers first; the reviewer checks the draft when available. Requests involving complaints, payment disputes, account security, sensitive data, or an explicit human request are escalated. If AI is unavailable, the ticket remains open/escalated and the customer receives a support handover message. Owners/admins can create support-agent and supervisor accounts, assign tickets, and configure weekly human support hours, timezone, offline message and SLA target. Human hours are configurable in the owner workspace. Public website chat, inbound WhatsApp, and inbound/outbound support email connectors are implemented; each requires the provider credentials, webhook subscription, mailbox trigger and allowed-origin configuration described above. Automatic SLA breach notifications remain a follow-up integration.

## Optional email alerts using Google Apps Script

BizNexa can send sale-completed and low-stock notifications to business-owner email recipients through a small Google Apps Script Web App. This uses Google's built-in MailApp service; no paid email provider is required.

1. Create a standalone Apps Script project and add the two files in `integrations/google-apps-script/` (`Code.gs` and `appsscript.json`).
2. In **Project Settings → Script Properties**, set `BIZNEXA_WEBHOOK_TOKEN` to a long random secret and `BIZNEXA_ALERT_RECIPIENTS` to comma-separated owner/manager email addresses.
3. Deploy as a **Web App**, execute as your account, and select the access setting required for the webhook (Anyone). The endpoint is protected by the shared token in every request; keep that token private.
4. Set `GOOGLE_APPS_SCRIPT_WEBHOOK_URL` to the deployed Web App URL and `GOOGLE_APPS_SCRIPT_WEBHOOK_TOKEN` to the same secret in the BizNexa API environment.
5. Redeploy the Apps Script after changing its code. A missing URL/token disables alerts without affecting checkout or inventory updates.

The integration sends only receipt totals/payment metadata or product SKU/stock levels. It does not send customer names, emails, phone numbers, passwords or payment credentials. Delivery is best-effort: a temporary email or Apps Script outage never rolls back a saved sale or stock adjustment.

## Product roadmap

1. Point of sale and billing
2. Inventory and stock management
3. Products and categories
4. Customer management
5. Suppliers and purchasing
6. Expenses and accounting records
7. Staff and attendance
8. Projects and tasks
9. Warehouse records
10. Invoices, VAT and payment tracking
11. Sales reports and analytics
12. AI business insights
13. Email notifications and scheduled reports
14. CSV, Excel and PDF exports

The initial business setup is one business with one location. Planned roles are Owner, Admin, Manager, Cashier and Staff.

## Run in GitHub Codespaces

1. Open the repository and choose **Code → Codespaces → Create codespace on main**.
2. In the Codespaces terminal, run `npm install` if dependencies were not installed automatically.
3. Create a dedicated PostgreSQL database for BizNexa. Do not reuse a database from another project.
4. Copy `.env.example` to `.env` and set `DATABASE_URL` to the BizNexa database connection string.
5. Set `JWT_SECRET`, `OWNER_EMAIL`, `OWNER_PASSWORD` (at least 12 characters) and `OWNER_NAME` in your private `.env` file. Keep these values out of GitHub.
6. Run `npm run db:generate` and then `npm run db:migrate` against a new, empty BizNexa database. The initial migration creates the application schema; do not point it at an existing database with tables or data. If a BizNexa database already contains data, stop and prepare a reviewed baseline procedure first—never reset or drop it.
7. Create the first owner account with `npm run db:seed -w @biznexa/api`.
8. Start the app with `npm run dev`. Open the forwarded web port (5173); the API uses port 4000.


## Email verification and self-registration

New accounts are created as Staff only after a six-digit email verification code is confirmed. Configure the Apps Script Web App URL and shared token in the BizNexa API environment (`GOOGLE_APPS_SCRIPT_WEBHOOK_URL` and `GOOGLE_APPS_SCRIPT_WEBHOOK_TOKEN`). The Apps Script project must be redeployed after updating `Code.gs`. Codes expire after 10 minutes, are limited to five attempts, and can only be resent after 60 seconds. This flow requires Google Apps Script MailApp authorization.

## Warehouse and financial ledger

The warehouse migration creates a default Main Location and backfills its stock quantities from existing product totals. Product stock remains the business-wide aggregate, while location stock records where units are held. POS deductions and inventory adjustments post to the selected location; purchase receipts post to Main Location; warehouse transfers atomically move quantities between locations without changing the business-wide aggregate. New locations start at zero stock.

The finance module provides cash, bank and card-clearing accounts, opening balances, manual receipts/payments, expense posting, account transfers and an auditable ledger. POS tender receipts and invoice payments automatically post to the corresponding active account type/currency (creating a default account if needed). Existing expenses can be allocated to an account once. Account balances are derived from opening balance plus credits less debits. Transfers require matching currencies and available source funds.

## Arabic and English interface

The workspace now includes an English/Arabic language switch. Arabic sets the document language and right-to-left layout direction, including navigation, forms, tables, POS, inventory, invoices, finance, warehouse, support and login. The language choice is stored in the current browser. Some detailed operational messages and data-driven values may remain in English while the translation dictionary is expanded.

## Excel-compatible exports

CSV exports remain available. Excel downloads are provided as Excel 2003 SpreadsheetML workbooks with the `.xls` extension (not modern `.xlsx`), so they can be opened directly in Excel without adding a paid dependency. Export routes include products, customers, sales, inventory movements, invoices, expenses, financial ledger and warehouse transfers. Each export is limited to the latest 5,000 records.

## Authentication throttling

Login and registration OTP requests use persistent database-backed rate limits by IP and email/identity. Login attempts are capped at 10 per identity and 30 per IP per 15-minute window; OTP requests are capped at 3 per email and 10 per IP per window; OTP verification is capped at 10 per email and 20 per IP per window. OTP resend cooldown and five incorrect-code limit remain in force. Set `TRUST_PROXY_HOPS` to the trusted reverse-proxy hop count in production so IP-based limits use the actual client IP.

## Business modules, integrations and marketplace

Owners can choose a business type (Retail, Wholesale, Services or Restaurant), review recommended modules, enable the recommendations and customize every non-core module. Disabled modules are hidden from the main workspace navigation; core POS, products, customers and dashboard modules cannot be disabled.

The integrations workspace keeps provider configuration separate from credentials. Secret values are never accepted in integration metadata or stored in the database; configure the required environment variables in the deployment secret store. Connection tests are implemented for Meta WhatsApp Cloud API, Ollama, Google Apps Script and Google OAuth credential presence. Payment, bank-feed, e-commerce, delivery and generic webhook providers are catalogued and ready for provider-specific adapters; their credentials being present does not mean a live transaction integration is complete.

The add-on marketplace displays approved free and paid manifests, requested permissions, compatibility, ratings and install state. Add-on submissions require an RSA-SHA256 publisher signature over the exact UTF-8 JSON string:
`JSON.stringify({slug, version, checksum: checksum.toLowerCase(), packageUrl, permissions, compatibility})`
using the manifest field order shown above. The checksum is the publisher's SHA-256 package checksum. A different Owner/Admin must approve an add-on after signature verification. Add-on packages are not downloaded or executed by the BizNexa core; installation currently records an approved manifest and enabled state only. Paid add-ons require a Premium plan, but paid checkout/subscription billing is not yet connected; set `BIZNEXA_PLAN=PREMIUM` only through the deployment's trusted environment after a verified entitlement.

Set `MARKETPLACE_SIGNING_PUBLIC_KEY` to the publisher-verification public key. Keep the corresponding private signing key outside the application and never commit it.

## Safety and data boundaries

- Never commit `.env` files, passwords, JWT secrets, API keys, OTP secrets, database URLs or other credentials.
- Login sessions use HTTP-only cookies; passwords and pending OTPs are hashed with bcrypt. Registration requires email or WhatsApp OTP verification.
- Staff can access checkout and their own sales. Owner/admin roles can manage staff and view business reports.
- Keep external paid services optional and configure them through server-side environment variables.
- Use reviewed Prisma migrations. Do not drop or overwrite an existing database to initialise BizNexa.
- Backups and restore operations must verify the target database before making changes.

## Configuration defaults

Bahraini dinar (BHD) and 10% VAT are proposed editable defaults, not fixed legal or accounting advice. Confirm applicable tax settings before using BizNexa for real transactions.

## License

License and third-party attribution details will be documented when implementation dependencies and any reused starter code have been finalized.