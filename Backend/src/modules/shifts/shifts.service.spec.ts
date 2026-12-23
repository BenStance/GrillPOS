import { ShiftsService } from './shifts.service.js';

describe('ShiftsService closing counts', () => {
  const businessId = 'business-1';
  const branchId = 'branch-1';
  const shiftId = 'shift-1';
  const user = { sub: 'cashier-1', permissions: ['shifts.close_own'] } as never;
  const methodId = '00000000-0000-4000-8000-000000000001';

  function serviceFor(status = 'OPEN') {
    const query = jest.fn().mockResolvedValue([{ id: shiftId, status, branch_id: branchId }]);
    const manager = { query };
    const db = { transaction: jest.fn((_level: string, work: (tx: typeof manager) => unknown) => work(manager)) };
    const service = new ShiftsService(db as never, {} as never, {} as never, {} as never);
    (service as never as { authorizedShift: jest.Mock }).authorizedShift = jest.fn().mockResolvedValue({ id: shiftId, status });
    (service as never as { previewWith: jest.Mock }).previewWith = jest.fn().mockResolvedValue({
      paymentSummaries: [{ payment_method_id: methodId, code: 'CASH', name: 'Cash', expected_amount: '10000.00' }],
    });
    return { service, query };
  }

  it('rejects a mismatched cash count without updating the shift or ledger', async () => {
    const { service, query } = serviceFor();
    await expect(service.close(businessId, branchId, user, shiftId, {
      paymentCounts: [{ paymentMethodId: methodId, countedAmount: 9500 }],
    })).rejects.toMatchObject({ status: 422 });
    expect(query.mock.calls.every(([sql]) => !String(sql).includes('UPDATE cashier_shifts'))).toBe(true);
  });

  it('rejects a second close using a different request key', async () => {
    const { service, query } = serviceFor('CLOSED');
    await expect(service.close(businessId, branchId, user, shiftId, {
      paymentCounts: [{ paymentMethodId: methodId, countedAmount: 10000 }],
    }, 'new-key')).rejects.toMatchObject({ status: 409 });
    expect(query.mock.calls.every(([sql]) => !String(sql).includes('UPDATE cashier_shifts'))).toBe(true);
  });
});
