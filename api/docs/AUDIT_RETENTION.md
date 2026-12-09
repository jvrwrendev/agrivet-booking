# Audit Data Retention and Archival Policy

This policy covers the three audit sources shown in the Audit Logs module.

| Data | Retention | Notes |
| --- | --- | --- |
| `audit_logs` (audit events) | 7 years | Includes actor, role, module, action, status, previous/updated values, IP, and user agent. |
| `login_history` | 2 years | Successful and failed authentication attempts. |
| `account_status_history` | 7 years | Approvals, rejections, suspensions, and other account-status changes. |

## Rules

- Audit records are append-only through the application. The API exposes no
  update or delete endpoint for them.
- Existing records are **never deleted automatically**. No scheduled purge job
  is implemented.
- Before any manual purge, archive the affected range using the Audit Logs
  CSV/PDF export (or a direct database backup) and store the archive in a
  controlled location.
- Manual purge requires System Admin approval and must run outside normal
  application operation, after the archive has been verified.
- Legal holds override the retention periods above.
- Access to audit data is limited to administrator roles; agent and branch
  accounts cannot access the Audit Logs module.

## Archival procedure

1. Open Audit Logs and filter the range to archive.
2. Export both CSV (machine-readable) and PDF (human-readable) copies.
3. Verify row counts against the filtered total.
4. Store the archive according to the organization's records policy.
5. Only then may a database administrator remove the archived range, if
   required.
