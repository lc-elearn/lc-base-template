/**
 * title-audit.ts — list every plain-string title and the language it is read as
 * (RTL spec §8.2) for a person to review. What it lists never fails it; a file it cannot
 * read or parse does. The logic lives in src/build/title-audit.ts, with its tests; this
 * is only the entry point.
 */
import { auditTitles, formatAudit } from '../src/build/title-audit';

console.log(formatAudit(auditTitles(process.cwd())));
