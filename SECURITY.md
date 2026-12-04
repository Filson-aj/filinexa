# Filinexa security foundation

## Authentication and server-side authorization

Better Auth provides the email/password and persisted-session foundation. Password hashing and session handling are delegated to the maintained library. Protected application routes and API handlers resolve sessions on the server. Session secrets come from environment configuration. Email delivery, email ownership verification, account recovery, MFA, and production abuse protections are not yet configured.

## Tenant isolation

Organization access requires an active membership in the exact organization identified by the request. The current service checks membership before reading tenant records. Platform roles do not bypass tenant membership. Add tests whenever a new tenant-scoped operation is introduced. Database row-level security and audited platform break-glass access are not enabled in this phase.

## Secrets management

Only placeholders belong in `.env.example`; real environment files are ignored by Git. Use different secrets and data environments for development, preview, and production. Restrict access, rotate leaked credentials, and never place credentials in source, logs, screenshots, or client bundles.

## Input validation

Use Zod for untrusted route inputs and reject unknown fields where practical. API errors use stable codes and must not expose stack traces or database details. Validate authorization separately from input shape.

## Auditability

Membership changes include timestamps and statuses, but a general immutable audit-event system is not implemented yet. Before payroll and money movement, record actor, tenant, action, timestamp, traceable references, state transition, and relevant approval evidence with controlled access and retention.

## Financial security requirements for later phases

- Represent money as integer minor units, never floating point.
- Record movements in an immutable double-entry ledger.
- Support idempotency and database transactions for financial writes.
- Retain traceable references and explicit statuses; reconcile against provider evidence.
- Use appropriately licensed, provider-backed financial infrastructure.
- Never create synthetic balances or claim successful payment without verified provider or ledger evidence.
- Enforce separation of duties for preparation, approval, and payment.

## Remaining security work

Phase 1 is not a production security certification. Before launch, configure email verification and recovery, decide whether public sign-up remains enabled, add rate limiting/abuse controls and MFA policy, establish audit logging and retention, review session/cookie/origin settings, run dependency/security scans and an independent threat/security review, add database backup/restore and incident procedures, and evaluate PostgreSQL row-level security or equivalent controls for the deployment model.
