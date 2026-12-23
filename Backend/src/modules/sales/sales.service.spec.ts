import { SalesService } from './sales.service.js';

describe('SalesService payment idempotency', () => {
  it('returns an existing payment without inserting a duplicate', async () => {
    const existing = { id: 'payment-1', amount: '18000.00' };
    const manager = { query: jest.fn().mockResolvedValueOnce([existing]) };
    const db = {
      transaction: jest.fn(
        (_level: string, work: (m: typeof manager) => unknown) => work(manager),
      ),
    };
    const service = new SalesService(db as never, {} as never);
    await expect(
      service.pay('business', 'branch', 'tab', 'user', {
        paymentMethodId: '00000000-0000-4000-8000-000000000001',
        amount: 18000,
        idempotencyKey: 'device-payment-1',
      }),
    ).resolves.toEqual(existing);
    expect(manager.query).toHaveBeenCalledTimes(1);
    expect(manager.query.mock.calls[0][0]).toContain('idempotency_key');
  });
});
