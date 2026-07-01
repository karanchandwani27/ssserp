# SSS Trading Business Management System — PRD

## Original Problem
Modern, premium web-based Trading Business Management System for a single business owner. Not accounting/GST software. Lightweight ERP for inventory, purchases, sales, customer credits, supplier payments, employee attendance, insights.

## User Personas
- **Owner** (single user): Manages entire business from dashboard.

## Stack
- Backend: FastAPI + Motor + MongoDB, JWT auth
- Frontend: React 19 + React Router 7 + Tailwind + shadcn/ui + Recharts
- Fonts: Outfit (headings) + Manrope (body)

## User Choices
- Auth: JWT (owner login)
- Business Name: "SSS"
- Currency: ₹ INR
- Demo seed: yes
- Exports: PDF + CSV + Print

## Credentials (owner)
- Email: `owner@sss.com` · Password: `owner123`

## Implemented (2026-07-01)
- JWT auth, owner seeding, protected routes
- Dashboard: 12 KPI cards + 5 charts (Sales trend, Category mix, Godown inventory, Fast/Slow moving)
- Inventory: multi-godown stock, 3 price tiers, min-stock, low/out badges
- Purchases: create/delete, auto-stock update, printable purchase bills, supplier payable tracking
- Sales: quick entry with price-tier picker (Wholesale/Semi/Retail), outstanding customer warning, credit dues (15d), printable invoices
- Customers & Suppliers: CRUD + payment recording (auto FIFO due allocation)
- Employees: CRUD, attendance grid (P/H/A cycle), monthly salary computation, salary payment
- Godowns: CRUD, stock transfers, transfer history, capacity meters
- Alerts Center: low/out of stock, overdue receivables/payables, frequently-requested products
- Reports: 10 report types, date/text filters, Print + PDF + CSV export
- Global search across products/customers/suppliers/employees/godowns/purchases/sales
- Product Recommendation Tracker

## Prioritized Backlog (P1/P2)
- P1: Bill numbering with proper invoice series (INV-0001)
- P1: Bulk import via CSV
- P2: Multi-user support with roles
- P2: WhatsApp share for invoices
- P2: Barcode scanning for quick sale
- P2: Backup/restore
