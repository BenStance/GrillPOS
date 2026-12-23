import { AuditSanitizerService } from './audit-sanitizer.service.js';
describe('AuditSanitizerService', () => {
  const s = new AuditSanitizerService();
  it('redacts secrets recursively', () => {
    expect(
      s.sanitize({
        email: 'a@b.test',
        password: 'secret',
        nested: { accessToken: 'jwt', amount: '100' },
      }),
    ).toEqual({
      email: 'a@b.test',
      password: '[REDACTED]',
      nested: { accessToken: '[REDACTED]', amount: '100' },
    });
  });
  it('limits oversized values', () => {
    expect(s.sanitize({ notes: 'x'.repeat(3000) })?.notes).toContain(
      '[TRUNCATED]',
    );
  });
});
