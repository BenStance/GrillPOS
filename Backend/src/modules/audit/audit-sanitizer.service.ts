import { Injectable } from '@nestjs/common';
const sensitive =
  /^(password|passwordhash|currentpassword|newpassword|otp|otphash|token|accesstoken|refreshtoken|authorization|cookie|clientsecret|apikey|emailpassword)$/i;
@Injectable()
export class AuditSanitizerService {
  sanitize(value: unknown, maxBytes = 16_384): Record<string, unknown> | null {
    if (value === undefined || value === null) return null;
    const visit = (v: unknown, depth = 0): unknown => {
      if (depth > 6) return '[TRUNCATED]';
      if (Array.isArray(v))
        return v.slice(0, 100).map((x) => visit(x, depth + 1));
      if (v && typeof v === 'object') {
        const out: Record<string, unknown> = {};
        for (const [k, x] of Object.entries(v as Record<string, unknown>).slice(
          0,
          100,
        ))
          out[k] = sensitive.test(k) ? '[REDACTED]' : visit(x, depth + 1);
        return out;
      }
      return typeof v === 'string' && v.length > 2000
        ? `${v.slice(0, 2000)}[TRUNCATED]`
        : v;
    };
    const clean = visit(value) as Record<string, unknown>;
    const json = JSON.stringify(clean);
    return Buffer.byteLength(json) <= maxBytes
      ? clean
      : { truncated: true, preview: json.slice(0, maxBytes) };
  }
}
