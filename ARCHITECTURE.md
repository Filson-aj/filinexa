# Filinexa architecture

## Application

The Next.js App Router application owns web rendering and HTTP edge handling. UI components do not contain business rules. Authentication configuration, persistence, validation, authorization policy, and organization services are separated under `src/lib` and `src/services`. Route handlers adapt HTTP input/output to those services.

## API versioning and contracts

Public application APIs start at `/api/v1`. Responses use `{ data, error }`; success has a `data` value and `error: null`; errors have `data: null` and a stable error `code`, message, and optional details. Input is validated with Zod at boundaries. `/api/auth` is the Better Auth protocol namespace and is separate from product API versioning. Future incompatible product API changes should use a new version namespace.

## Service boundaries

`src/services` contains reusable operations that can be called from API routes and future non-web adapters. Organization creation uses a database transaction to create the organization and initial active owner membership together. Organization service methods require the actor ID and requested organization ID and perform an active membership and active-organization lookup before querying tenant records. Prisma reads and writes that return or mutate tenant records include organization scope in their query predicate. Employee department/position and account associations are validated against the same tenant and matching email.

## Authentication and authorization

Better Auth provides email/password authentication and database-backed sessions through Prisma. Passwords are handled by the authentication library and are not stored in plain text. The application area and versioned API check sessions server-side. Organization role checks use active organization membership; a role in one organization does not transfer to another. Platform roles are stored separately and currently confer no implicit tenant access. Separation-of-duties rules will be added to future payroll prepare/approve/pay services and must compare actors explicitly.

Phase 1 does not configure email delivery, verify email ownership, offer account recovery, enforce MFA, or provide an audited platform break-glass workflow. Public sign-up is currently enabled for foundation development and must be restricted or paired with controlled organization provisioning before a production launch.

## Tenant isolation

Membership has a unique `(userId, organizationId)` key and scoped indexes. Protected routes obtain the actor from the server session and the target organization from the request. A validated HTTP-only `filinexa-active-organization` cookie supports the UI switcher; every API request still authorizes the explicit organization ID and never trusts the cookie as access control. Authorization rejects missing, inactive, suspended, or mismatched membership before fetching tenant records. Platform administrator status is not an authorization bypass. Database row-level security is not enabled; tenant isolation depends on server service predicates and tests.

## Organization, invitation, and workforce services

`src/services/organizations.ts` creates an organization and OWNER membership atomically, lists only the actor's active organizations, and reads/updates settings after permission checks. `/api/v1/organizations` provides create/list; `/api/v1/organizations/[organizationId]` provides settings; `/api/v1/organizations/selection` validates and sets the UI selection cookie.

`src/services/invitations.ts` normalizes invitation email, enforces membership-management permission and assignable-role policy, generates a 256-bit random token, stores only its SHA-256 hash, and expires it after seven days. Acceptance requires the authenticated user's normalized email to match and changes invitation state conditionally in the same transaction as membership creation/reactivation. Conditional update and the unique user/organization membership key prevent token reuse and concurrent duplicate acceptance. The token is delivered in a URL fragment, not a request URL. In development, the authorized inviter receives the raw link once; production creation returns a configuration error until email delivery is implemented. Reissuing an expired/revoked invitation reuses the organization/email invitation row, so the schema does not provide a complete invitation event history.

`src/services/workforce.ts` scopes employee, department, and position operations to the organization. Employee records remain distinct from user accounts; associating an account requires exact normalized email equality. Employee numbers, department names/codes, and position names/codes are unique per organization. Inactive departments/positions remain attached to existing employees for history, but cannot be newly assigned. Position and employee department references are checked for tenant and consistency by services; database row-level security and composite tenant foreign keys are not configured.

The `/api/v1` endpoints cover organization create/list/settings, validated organization selection, member listing/role updates/deactivation, invitation list/create/accept/revoke, employee list/create/read/update, and department/position list/create/update/deactivation. List endpoints support bounded page/pageSize and search where appropriate.

## Database

PostgreSQL is the source of truth. This foundation pins Prisma ORM and Prisma Client to 6.19.3. The datasource URL remains in `prisma/schema.prisma`, as required by this Prisma 6 setup; Prisma 7 moves that URL to `prisma.config.ts`. Prisma schema changes are committed with migrations; production uses `prisma migrate deploy`, while development uses `prisma migrate dev`. The initial schema includes users, organizations, memberships, platform and organization roles, invitation/membership status, and Better Auth session/account/verification models. Organization memberships are separated from users to support different roles across organizations.

## Payroll services, snapshots, and lifecycle

`src/services/payroll.ts` owns tenant-scoped payroll settings, components, employee compensation versions, periods, run inputs, calculations, transitions, and audit reads. `src/services/payroll-calculator.ts` is a pure integer-arithmetic calculation module; `src/services/payroll-rules.ts` validates payroll frequency boundaries. API routes under `/api/v1/organizations/{organizationId}/payroll` adapt validated HTTP requests to those services. The authenticated `/app/payroll` screen is a client of the same API.

Payroll amounts are PostgreSQL `BIGINT` integer minor units. The settings record stores currency and the configured minor-unit display precision. Fixed components use minor units, percentage components use integer basis points against base salary, and manual components are entered per employee and run. There are no arbitrary formulas or statutory tax/pension rules. Salary and fixed amounts mean one full payroll period. A compensation version and each recurring component must cover the entire period; mid-period proration is rejected. Weekly runs use Monday–Sunday, biweekly runs use 14 days from Monday, semimonthly runs use days 1–15 or 16–month end, and monthly runs follow the configured start day (limited to 1–28).

The lifecycle is `DRAFT → CALCULATED → IN_REVIEW → PENDING_APPROVAL → APPROVED → FINALIZED`. Pending runs can be rejected; rejected runs may return to draft for a new calculation version. Only uncalculated drafts can be cancelled, and periods close only after finalization or cancellation. A period has at most one run. Conditional state updates and serializable transactions protect calculation and transitions; retries return the existing calculation for an already-calculated run. Each calculation stores immutable result rows and a versioned input/configuration snapshot, so recalculation after rejection does not erase an earlier result set. API amounts backed by `BIGINT` are serialized as decimal strings.

`PayrollAuditEvent` stores actor, organization, record, action, timestamp, reason, and JSON change summary. The application exposes no update/delete API for audit records and payroll parent foreign keys use restrictive deletion. This is append-only at the application boundary, not a database-owner-proof immutable log; stronger database policy, retention, and tamper evidence remain launch work. Versioned API routes are: `GET/PATCH /api/v1/organizations/{organizationId}/payroll/settings`; `GET/POST /components` and `PATCH /components/{componentId}`; `GET/POST /compensations` and `PATCH /compensations/{compensationId}` to close a version; `GET/POST /periods` and `POST /periods/{periodId}` to close; `GET/POST /runs`, `GET /runs/{runId}`, `POST /runs/{runId}/calculate`, `GET/POST /runs/{runId}/manual-inputs`, and `POST /runs/{runId}/{review|submit|approve|reject|finalize|reopen|cancel}`; and `GET /audit`. Migration `20261204233000_phase3_payroll_engine` applied successfully to the confirmed development database on 2026-12-04.

## Background work

`src/worker/index.ts` is a standalone BullMQ process with its own Redis connection and graceful shutdown. Web requests do not start payroll work or hold it open. The example queue is intentionally a no-op placeholder. Production deployment needs a separately managed long-running worker, Redis availability, monitoring, retry policy, idempotent handlers, and operational controls.

## Future financial ledger and providers

Financial code is not implemented yet. Future amounts use integer minor units. Financial movements are immutable double-entry entries. Writes use database transactions and idempotency keys; references and explicit lifecycle statuses connect internal operations to provider records. Reconciliation is a first-class workflow. Use suitably licensed provider-backed financial infrastructure; do not infer wallet regulation or capability from a payment gateway. Mark success only with verified provider or ledger evidence.

## Future mobile integration

A React Native/Expo client will use `/api/v1` and shared contract conventions. Keep business operations behind services and versioned HTTP routes; the web UI and Server Actions must not be the only path to business behavior. Add API authentication/session strategy and mobile-specific token protection as part of that phase.
