# BizNexa

**A practical business management platform for a single business and location.**

BizNexa is a full-stack business management application being built for the Enable AI Academy assignment. The repository currently contains the React web workspace, Express API foundation, PostgreSQL/Prisma relational schema, responsive dashboard shell, and a GitHub Codespaces configuration.

## Current implementation

- React + TypeScript + Vite web application
- Node.js + Express + TypeScript API with a health endpoint
- Prisma schema for users, roles, categories, products, customers, sales and sale items
- Responsive BizNexa dashboard shell with API connectivity status
- GitHub Codespaces dev container and a GitHub Actions verification workflow

The dashboard currently uses placeholder metrics. Product CRUD, authentication, checkout, stock transactions, reports and external integrations are not yet implemented.

## Planned technology and integrations

- **Database:** dedicated PostgreSQL database with Prisma ORM
- **AI:** Ollama, called only from the server
- **Authentication roadmap:** email/password, Google sign-in, email OTP and optional WhatsApp OTP
- **Development:** GitHub Codespaces first; deployment later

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
5. Run `npm run db:generate` and then `npm run db:migrate`.
6. Run `npm run dev`. Open the forwarded web port (5173); the API uses port 4000.

## Safety and data boundaries

- Never commit `.env` files, passwords, API keys, OTP secrets, database URLs or other credentials.
- Keep external paid services optional and configure them through server-side environment variables.
- Use reviewed Prisma migrations. Do not drop or overwrite an existing database to initialise BizNexa.
- Backups and restore operations must verify the target database before making changes.

## Configuration defaults

Bahraini dinar (BHD) and 10% VAT are proposed editable defaults, not fixed legal or accounting advice. Confirm applicable tax settings before using BizNexa for real transactions.

## License

License and third-party attribution details will be documented when implementation dependencies and any reused starter code have been finalized.