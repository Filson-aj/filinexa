# Filinexa

Filinexa is a multi-tenant workforce and payroll platform, starting with organizations in Nigeria. Phases 1, 2, and 3 are implemented, and the Phase 3 development migration has been applied. Payroll deductions are organization-defined or manually entered; no unverified Nigerian statutory deductions are calculated. Wallet, payment, and disbursement functionality is not included. Phase 4, Wallets and Payments, is next.

Start with [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md), [ARCHITECTURE.md](ARCHITECTURE.md), and [DEPLOYMENT.md](DEPLOYMENT.md). Copy `.env.example` to `.env`, configure `DATABASE_URL` and `DIRECT_URL` for the intended environment, run `docker compose up -d`, install packages, run `npm run db:generate` and `npm run db:migrate`, then start `npm run dev`. Start the worker in a second terminal with `npm run worker`.

See [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) for later phases and [SECURITY.md](SECURITY.md) for security limits and future requirements.
