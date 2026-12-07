# BizNexa

**A practical business management platform for a single business and location.**

BizNexa is being developed as a full-stack application for the Enable AI Academy assignment. The initial implementation focuses on a reliable foundation for products, inventory, point of sale, customers, suppliers, invoices, and business reporting. Additional operations and AI capabilities will be added incrementally.

## Project status

This repository has been connected for development. Features are marked as implemented only after they are present and verified in the codebase.

## Planned technology

- **Web:** React, TypeScript, Vite
- **API:** Node.js, Express, TypeScript
- **Database:** PostgreSQL with Prisma ORM
- **AI:** Ollama, accessed only from the server
- **Development:** GitHub Codespaces
- **Integrations:** Google sign-in, email OTP and WhatsApp OTP are designed to be optional integrations; development must remain usable without paid providers.

## Product scope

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

The initial business setup is one business with one location. Role-based access is planned for Owner, Admin, Manager, Cashier and Staff.

## Safety and data boundaries

- Use a **dedicated BizNexa PostgreSQL database**. Do not point this application at databases belonging to other projects.
- Never commit `.env` files, passwords, API keys, OTP secrets, database connection strings or other credentials.
- Keep external paid services optional and configure them through server-side environment variables.
- Database changes must use reviewed migrations. Do not drop or overwrite an existing database to initialise BizNexa.
- Backups and restore operations must verify the target database before making changes.

## Development

Development is intended to take place in GitHub Codespaces first; deployment is a later step. Runnable setup instructions will be added with the application packages.

## Configuration defaults

Bahraini dinar (BHD) and 10% VAT are proposed editable defaults, not fixed legal or accounting advice. Confirm the applicable tax settings before using BizNexa for real transactions.

## License

License and third-party attribution details will be documented when implementation dependencies and any reused starter code have been finalized.