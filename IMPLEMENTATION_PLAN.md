# Filinexa implementation plan

Phases 1 and 2 are implemented. Phase 3, the Payroll Engine, is the next planned phase. No phase below implies that later functionality has been implemented.

## 1. Foundation — implemented

- **Objective:** establish a secure, multi-tenant technical base.
- **Deliverables:** Next.js App Router, TypeScript, PostgreSQL/Prisma schema and migration, Better Auth sessions, organization membership/role checks, `/api/v1`, Zod validation, Redis/BullMQ worker placeholder, local Compose services, tests, and documentation.
- **Dependencies:** local Node.js, Docker, PostgreSQL/Redis, and environment configuration.
- **Completion criteria:** app builds; migration deploys; sign-up/sign-in and protected app area work; API authorization is server-side and tenant-scoped; tests pass; worker runs separately; no payroll, wallet, or payments are implemented.

## 2. Organization and workforce management — complete

- **Objective:** allow a customer to establish organizations, manage memberships, and maintain employee records.
- **Deliverables:** organization creation and settings, organization selection, hashed one-time invitations and acceptance/revocation, membership lifecycle and role administration, employee profiles and status, departments and positions, scoped versioned APIs and management UI. General immutable audit-event logging is deferred.
- **Dependencies:** Phase 1 identity, tenant rules, role policy, and database.
- **Completion criteria:** multi-organization users can switch context; invite and membership flows are verified; employee and structure records are tenant-scoped; negative cross-tenant and role tests pass; migration applies to development; typecheck and production build pass. The development migration `20261204160000_phase2_organization_workforce` was applied successfully on 2026-12-04. Tests, typecheck, lint, Prisma validation, and production build passed.

## 3. Payroll engine

- **Objective:** model payroll inputs, calculation rules, review, and approval for the initial market.
- **Deliverables:** versioned payroll configuration, statutory/tax rule research, pay-run lifecycle, immutable calculation snapshots, preparation and approval controls, separation-of-duties enforcement.
- **Dependencies:** workforce data, jurisdiction-specific legal/accounting review, and verified rules.
- **Completion criteria:** deterministic calculations have reviewed test vectors; changes are auditable; preparer cannot approve own run where policy forbids it; no payment is implied by calculation completion.

## 4. Wallets and payments

- **Objective:** connect the platform to an approved provider-backed money movement model.
- **Deliverables:** provider integration, immutable double-entry ledger, integer minor units, idempotency keys, transaction statuses, reconciliation, limits and controls, operational exception handling.
- **Dependencies:** legal/licensing analysis, provider due diligence and contracts, security review, and Phase 3 approval lifecycle.
- **Completion criteria:** ledger invariants and replay tests pass; provider settlement/reconciliation evidence is auditable; failed and pending states are represented accurately.

## 5. Automation and scheduled payroll

- **Objective:** automate recurring work outside web request lifetimes.
- **Deliverables:** durable scheduling, BullMQ job lifecycle, retry/backoff policies, idempotent execution, monitoring/alerts, cancellation and operator controls.
- **Dependencies:** tested payroll lifecycle and Phase 4 provider workflows where money movement is involved.
- **Completion criteria:** schedules survive worker restarts; duplicate delivery cannot duplicate an operation; operators can inspect and resolve failures.

## 6. Employee financial services

- **Objective:** add compliant employee-facing financial products where appropriate.
- **Deliverables:** product eligibility, disclosures/consent, provider-backed service integrations, support and complaint workflows, privacy and risk controls.
- **Dependencies:** licensed providers, legal/regulatory advice, reliable identity and employment data, ledger and reconciliation foundation.
- **Completion criteria:** each product has approved disclosures, eligibility rules, provider evidence, support paths, and risk review.

## 7. Advanced workforce capabilities

- **Objective:** extend workforce operations for larger and more varied organizations.
- **Deliverables:** configurable workflows, analytics, integrations, richer employee self-service, localization, organization policy and enterprise administration.
- **Dependencies:** stable workforce and payroll models, customer research, privacy/security review.
- **Completion criteria:** integrations are permissioned and observable; analytics are tenant-scoped; localization and access policies have documented tests.

## 8. Production hardening and launch

- **Objective:** establish readiness for production operations and support.
- **Deliverables:** independent security assessment, threat model, incident response, backups and restore drills, observability, capacity/performance work, accessibility review, operational runbooks, support and legal review.
- **Dependencies:** complete product scope for launch, chosen deployment services, data processing agreements, and owners for operations.
- **Completion criteria:** release gates and restore/incident exercises pass; environments are isolated; monitoring, support, and rollback are tested; launch approvals are recorded.
