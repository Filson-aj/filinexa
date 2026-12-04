# Filinexa project context

## Purpose and market

Filinexa is a multi-tenant payroll and employee-wallet SaaS platform, initially for Nigerian SMEs, with an architecture intended to grow to larger organizations and other markets. The product name is a working name; trademark, business-name, and domain availability have not been checked.

## Confirmed decisions

- The web application uses Next.js App Router and TypeScript with strict checking.
- PostgreSQL is the system of record and Prisma Migrate owns schema changes.
- The initial API namespace is `/api/v1`; authentication endpoints are provided separately by Better Auth under `/api/auth`.
- Reusable business services live outside route handlers and UI.
- Authorization is evaluated against a user's active membership in the requested organization. A platform role does not implicitly grant tenant data access.
- BullMQ with Redis is the planned asynchronous job system; the worker runs independently from Next.js.
- The future mobile application should use the same versioned API.

## Technology stack

Next.js App Router, React, strict TypeScript, PostgreSQL, Prisma ORM, Tailwind CSS, Better Auth, Zod, Redis, BullMQ, and Vitest. The UI uses a small set of composable page patterns; a separate shadcn/ui dependency was deferred because Phase 1 needs only a few simple components.

## Tenancy and roles

Users can have memberships in multiple organizations. Each membership has its own organization role and status. Initial platform roles are super administrator, finance, and compliance. Initial organization roles are owner, administrator, HR manager, payroll officer, finance officer, approver, auditor, and employee. Platform and organization roles are separate. Platform staff need a future, audited break-glass workflow before tenant access is permitted.

## Financial constraints and payroll assumptions

Phase 3 implements payroll calculation only. Money is stored in PostgreSQL `BIGINT` minor units and calculated with integer arithmetic. Percentage components use basis points against base salary, rounded to the nearest minor unit with ties upward. Salary and fixed components are amounts for one payroll period; the engine does not annualize, prorate mid-period hires, or infer statutory rules. Deductions are manually entered or organization-defined and are not described as compliant tax, pension, or statutory calculations. No wallet, payment, bank-transfer, or disbursement functionality exists. Later financial movements must use an immutable double-entry ledger, idempotency, transactions, traceable references, statuses, and reconciliation through appropriately licensed providers.

## Current phase and scope

Phases 1, 2, and 3 are implemented. Phase 2 provides organization creation/settings/switching, membership role administration, secure invitations, employee records, departments, positions, scoped APIs, and responsive management screens. Migration `20261204160000_phase2_organization_workforce` was applied successfully to the Filinexa development database on 2026-12-04. Phase 3 adds configurable, integer-minor-unit payroll calculations, compensation history, pay periods, reviewed/approved runs, result snapshots, and audit events. Migration `20261204233000_phase3_payroll_engine` was applied successfully to the confirmed Filinexa development database on 2026-12-04. Wallets, payment workflows, scheduled payroll, employee financial services, and production launch hardening remain out of scope; Phase 4, Wallets and Payments, is next.

Organization defaults are country `NG`, currency `NGN`, and time zone `Africa/Lagos`; these are editable. Organization invitation emails are not delivered in this phase: development returns a one-time acceptance link only to the authorized inviter, while production invitation creation fails until an email provider is integrated.

## Future mobile application

A React Native/Expo client is expected to consume the same `/api/v1` contract. Keep authorization and business operations in server-side services and API routes rather than relying on UI visibility or Next.js Server Actions as the only interface.
