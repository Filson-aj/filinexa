# Filinexa architecture

## Application

The Next.js App Router application owns web rendering and HTTP edge handling. UI components do not contain business rules. Authentication configuration, persistence, validation, authorization policy, and organization services are separated under `src/lib` and `src/services`. Route handlers adapt HTTP input/output to those services.

## API versioning and contracts

Public application APIs start at `/api/v1`. Responses use `{ data, error }`; success has a `data` value and `error: null`; errors have `data: null` and a stable error `code`, message, and optional details. Input is validated with Zod at boundaries. `/api/auth` is the Better Auth protocol namespace and is separate from product API versioning. Future incompatible product API changes should use a new version namespace.

## Service boundaries

`src/services` contains reusable operations that can be called from API routes and future non-web adapters. Organization service methods require the actor ID and requested organization ID and perform an active membership lookup before querying tenant records. Prisma calls that return tenant records must include organization scope in their query predicate.

## Authentication and authorization

Better Auth provides email/password authentication and database-backed sessions through Prisma. Passwords are handled by the authentication library and are not stored in plain text. The application area and versioned API check sessions server-side. Organization role checks use active organization membership; a role in one organization does not transfer to another. Platform roles are stored separately and currently confer no implicit tenant access. Separation-of-duties rules will be added to future payroll prepare/approve/pay services and must compare actors explicitly.

Phase 1 does not configure email delivery, verify email ownership, offer account recovery, enforce MFA, or provide an audited platform break-glass workflow. Public sign-up is currently enabled for foundation development and must be restricted or paired with controlled organization provisioning before a production launch.

## Tenant isolation

Membership has a unique `(userId, organizationId)` key and scoped indexes. Protected routes obtain the actor from the server session and the target organization from the request. Authorization rejects missing, inactive, or mismatched membership before fetching members. Platform administrator status is not an authorization bypass. Database row-level security is not enabled; tenant isolation currently depends on server service query predicates and authorization tests, so every new data path must follow the same pattern.

## Database

PostgreSQL is the source of truth. This foundation pins Prisma ORM and Prisma Client to 6.19.1. The datasource URL remains in `prisma/schema.prisma`, as required by this Prisma 6 setup; Prisma 7 moves that URL to `prisma.config.ts`. Prisma schema changes are committed with migrations; production uses `prisma migrate deploy`, while development uses `prisma migrate dev`. The initial schema includes users, organizations, memberships, platform and organization roles, invitation/membership status, and Better Auth session/account/verification models. Organization memberships are separated from users to support different roles across organizations.

## Background work

`src/worker/index.ts` is a standalone BullMQ process with its own Redis connection and graceful shutdown. Web requests do not start payroll work or hold it open. The example queue is intentionally a no-op placeholder. Production deployment needs a separately managed long-running worker, Redis availability, monitoring, retry policy, idempotent handlers, and operational controls.

## Future financial ledger and providers

Financial code is not implemented yet. Future amounts use integer minor units. Financial movements are immutable double-entry entries. Writes use database transactions and idempotency keys; references and explicit lifecycle statuses connect internal operations to provider records. Reconciliation is a first-class workflow. Use suitably licensed provider-backed financial infrastructure; do not infer wallet regulation or capability from a payment gateway. Mark success only with verified provider or ledger evidence.

## Future mobile integration

A React Native/Expo client will use `/api/v1` and shared contract conventions. Keep business operations behind services and versioned HTTP routes; the web UI and Server Actions must not be the only path to business behavior. Add API authentication/session strategy and mobile-specific token protection as part of that phase.
