import { ConflictException } from '@nestjs/common';
import { FulfilmentService } from './fulfilment.service.js';

describe('FulfilmentService transitions', () => {
  it('includes grill stations in the kitchen ticket queue', async () => {
    const query = jest.fn().mockResolvedValue([]);
    const service = new FulfilmentService({ query } as never, {} as never);

    await service.list('business', 'branch', {
      page: 1,
      limit: 20,
      station: 'KITCHEN',
      status: 'ACTIVE',
    });

    expect(query).toHaveBeenCalledWith(
      expect.stringContaining("$4='KITCHEN' AND ps.station_type::text='GRILL'"),
      ['business', 'branch', null, 'KITCHEN', 'ACTIVE', 20, 0],
    );
  });

  it('rejects skipping directly from PENDING to READY', async () => {
    const manager = {
      query: jest
        .fn()
        .mockResolvedValueOnce([
          { id: 'ticket', status: 'PENDING', sales_order_id: 'order' },
        ]),
    };
    const db = {
      transaction: jest.fn((work: (m: typeof manager) => unknown) =>
        work(manager),
      ),
    };
    const audit = { record: jest.fn() };
    const service = new FulfilmentService(db as never, audit as never);
    await expect(
      service.transition('business', 'ticket', 'user', 'READY'),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(manager.query).toHaveBeenCalledTimes(1);
  });
});
