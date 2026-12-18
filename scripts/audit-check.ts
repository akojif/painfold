// Decides whether an `npm audit --json` report fails CI. Plain code, so it is
// tested without running npm: scripts/audit.ts runs the audit and prints the result.
//
// Like `npm audit --audit-level=high`, any high or critical advisory fails,
// except the exceptions below, matched by exact advisory ID. Each exception
// has an expiry date; from that date it fails the audit itself, so it cannot
// outlive its reason.

export type AuditException = { id: string, expires: string, reason: string, issue: string }

// None at the moment. The picomatch exception (GHSA-fc5q-39xc-vjpf, #167) was removed on
// 2026-12-18: npm audit no longer reports it for the versions in the lockfile (2.3.2 and 4.0.7).
export const EXCEPTIONS: AuditException[] = []

const FAILING = new Set(['high', 'critical'])

type Advisory = { source?: number, title?: string, url?: string, severity?: string }
export type AuditReport = { vulnerabilities?: Record<string, { via: (string | Advisory)[] }> }

export type AuditResult = { failures: string[], skipped: string[] }

/** The GHSA ID at the end of an advisory URL, or the URL itself. */
const advisoryId = (advisory: Advisory) => advisory.url?.split('/').pop() ?? String(advisory.source)

/** `today` is a date as YYYY-MM-DD. */
export function checkAudit(report: AuditReport, today: string, exceptions = EXCEPTIONS): AuditResult {
  const failures: string[] = []
  const skipped: string[] = []
  for (const exception of exceptions) {
    if (today >= exception.expires) {
      failures.push(`The audit exception for ${exception.id} expired on ${exception.expires}. Recheck picomatch for a fixed release, `
        + `then update the lockfile and remove the exception from scripts/audit-check.ts, or renew it with a reason (${exception.issue}).`)
    }
  }
  // Every advisory once, however many packages depend on the vulnerable one.
  const advisories = new Map<string, Advisory>()
  for (const { via } of Object.values(report.vulnerabilities ?? {})) {
    for (const entry of via) if (typeof entry === 'object') advisories.set(advisoryId(entry), entry)
  }
  for (const [id, advisory] of advisories) {
    if (!FAILING.has(advisory.severity ?? '')) continue
    const line = `${advisory.severity} ${id}: ${advisory.title ?? ''}`
    if (exceptions.some(exception => exception.id === id && today < exception.expires)) skipped.push(line)
    else failures.push(line)
  }
  return { failures, skipped }
}
