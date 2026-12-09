import { AsyncLocalStorage } from "node:async_hooks";

export interface AuditRequestContext {
  /** True once a service has written a detailed audit row for this request. */
  explicitRecorded: boolean;
}

export const auditContext = new AsyncLocalStorage<AuditRequestContext>();
