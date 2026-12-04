# Filinexa security foundation

## Authentication and server-side authorization

Better Auth provides the email/password and persisted-session foundation. Password hashing and session handling are delegated to the maintained library. Protected application routes and API handlers resolve sessions on the server. Session secrets come from environment configuration. Email delivery, email ownership verification, account recovery, MFA, and production abuse protections are not yet configured.

## Tenant isolation

Organization access requires an active membership in the exact active organization identified by the request. Each tenant query includes its organization ID. The active-organization cookie is a UI preference only and is revalidated; it is not an authorization credential. Platform roles do not bypass tenant membership. Add tests whenever a new tenant-scoped operation is introduced. Database row-level security and audited platform break-glass access are not enabled.

## Organization permission matrix

| Organization role | Read organization | Manage settings | Read members | Manage memberships/invitations | Read employees | Manage employees | Read departments/positions | Manage departments/positions |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Owner | Yes | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| Administrator | Yes | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| HR manager | Yes | No | Yes | Yes | Yes | Yes | Yes | Yes |
| Payroll officer | Yes | No | Yes | No | Yes | No | Yes | No |
| Finance officer | Yes | No | Yes | No | Yes | No | No | No |
| Approver | Yes | No | No | No | No | No | No | No |
| Auditor | Yes | No | Yes | No | Yes | No | Yes | No |
| Employee | Yes | No | No | No | No | No | No | No |

Organization roles apply only to a membership in that organization. Platform super administrator, finance, and compliance roles receive no tenant access through this matrix. HR managers can grant payroll officer, finance officer, approver, auditor, or employee roles; administrators can additionally grant HR manager; owners can grant administrator and lower roles. No organization user can assign owner or platform roles. Role changes cannot target the actor's own membership or an equal/higher role. Owners cannot be removed or demoted through member management; ownership transfer is not implemented. Employee self-service access is not implemented.

## Invitations and membership changes

Invitation emails are normalized to lowercase. Tokens contain 256 bits of randomness; only a SHA-256 digest is stored, invitations expire after seven days, and acceptance atomically consumes the pending token while creating/reactivating a membership. Acceptance uses the authenticated account email, so a different account cannot accept the invitation. Tokens are passed in a URL fragment and removed from browser history after the client captures them. A development API response exposes a link once to an authorized manager; production invitation creation is blocked because email delivery is not configured. No token is written to application logs. Reissuing an expired/revoked invite reuses its row, so this is not a full audit trail. Membership removal marks status `LEFT`; records are not physically deleted.

## Payroll permission matrix

All permissions below require an active membership in the exact active organization. Platform roles do not grant payroll access.

| Organization role | Configure payroll | Read compensation | Manage compensation | Read payroll results | Create/calculate runs | Review/submit | Approve/reject | Finalize | Read audit |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Owner | Yes | Yes | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| Administrator | Yes | Yes | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| HR manager | No | Yes | Yes | No | No | No | No | No | No |
| Payroll officer | Yes | Yes | Yes | Yes | Yes | Yes | No | No | Yes |
| Finance officer | No | No | No | Yes | No | No | No | No | Yes |
| Approver | No | No | No | Yes | No | Yes | Yes | Yes | Yes |
| Auditor | No | No | No | Yes | No | No | No | No | Yes |
| Employee | No | No | No | No | No | No | No | No | No |

Payroll result read access is separately granted by the implementation to owner, administrator, payroll officer, finance officer, approver, and auditor because review and financial oversight require payroll visibility. HR managers can maintain compensation without reading payroll results. Employees cannot read any payroll records through Phase 3. Every payroll service checks an organization-specific permission before making tenant-scoped queries.

The preparer/creator and calculator cannot review their run. The assigned reviewer submits it for approval. An approver/rejector must differ from the creator, calculator, and reviewer. Finalization must also be performed by a different actor from the creator, calculator, reviewer, and approver. Reasons are required for rejection and cancellation. Lifecycle transitions use conditional updates in serializable transactions; finalized records cannot be recalculated through the API.

Compensation, payroll result, manual-input, snapshot, and audit reads are restricted to the roles above. No API edits or deletes audit events. Application code writes payroll audit events in the same transaction as the relevant change. The database still permits a sufficiently privileged database owner to alter JSON/audit rows; use restricted database credentials, backups, and an external tamper-evident audit strategy before production.

## Payroll rule and privacy limitations

No statutory tax, pension, or other legally mandated calculation is present. Fixed and percentage deductions are organization-defined inputs; manual deductions require a note. Do not label results compliant or production-ready Nigerian payroll without reviewed legal/accounting rules, effective dates, eligibility requirements, required employee data, and test vectors. The engine does not store bank details or initiate payment. It requires active employee status and a start date; employee status history and mid-period proration are not implemented, so retroactive runs for employees later marked inactive need future workforce-history support. Audit retention/export controls and database-level immutable-event enforcement are also incomplete.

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
