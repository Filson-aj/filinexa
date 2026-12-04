# Filinexa

Filinexa is a multi-tenant workforce and payroll platform foundation, starting with organizations in Nigeria. The current implementation is Phase 1 only; payroll calculation, live wallets, and real payment processing are not included.

Start with [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md), [ARCHITECTURE.md](ARCHITECTURE.md), and [DEPLOYMENT.md](DEPLOYMENT.md). Copy `.env.example` to `.env`, run `docker compose up -d`, install packages, run `npm run db:generate` and `npm run db:migrate`, then start `npm run dev`. Start the worker in a second terminal with `npm run worker`.

See [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) for later phases and [SECURITY.md](SECURITY.md) for security limits and future requirements.
