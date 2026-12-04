# Filinexa

Filinexa is a multi-tenant workforce and payroll platform, starting with organizations in Nigeria. Phase 1 foundation and Phase 2 organization/workforce capabilities are implemented; payroll calculation, live wallets, and real payment processing are not included. The Phase 2 migration was applied to the development database on 2026-12-04. The Payroll Engine is the next planned phase.

Start with [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md), [ARCHITECTURE.md](ARCHITECTURE.md), and [DEPLOYMENT.md](DEPLOYMENT.md). Copy `.env.example` to `.env`, configure `DATABASE_URL` and `DIRECT_URL` for the intended environment, run `docker compose up -d`, install packages, run `npm run db:generate` and `npm run db:migrate`, then start `npm run dev`. Start the worker in a second terminal with `npm run worker`.

See [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) for later phases and [SECURITY.md](SECURITY.md) for security limits and future requirements.
