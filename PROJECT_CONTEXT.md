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

## Financial constraints

No wallets, balances, payment processing, payroll calculations, or financial transactions are implemented in Phase 1. Future monetary values must use integer minor units; financial movements must be immutable and double-entry; operations need idempotency, database transactions, traceable references, explicit statuses, and reconciliation. Wallet and payment services must use appropriately licensed, provider-backed infrastructure. A gateway alone does not establish regulated wallet capability, and success must never be fabricated without provider or ledger evidence.

## Current phase and scope

Phases 1 and 2 are implemented. Phase 2 provides organization creation/settings/switching, membership role administration, secure invitations, employee records, departments, positions, scoped APIs, and responsive management screens. Migration `20261204160000_phase2_organization_workforce` was applied successfully to the Filinexa development database on 2026-12-04. The Payroll Engine is the next phase. Wallets, payment workflows, scheduled payroll, employee financial services, and production launch hardening remain out of scope.

Organization defaults are country `NG`, currency `NGN`, and time zone `Africa/Lagos`; these are editable. Organization invitation emails are not delivered in this phase: development returns a one-time acceptance link only to the authorized inviter, while production invitation creation fails until an email provider is integrated.

## Future mobile application

A React Native/Expo client is expected to consume the same `/api/v1` contract. Keep authorization and business operations in server-side services and API routes rather than relying on UI visibility or Next.js Server Actions as the only interface.
