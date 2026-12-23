import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { ReportsService } from './reports.service.js';
describe('ReportsService scope', () => {
  const s = new ReportsService({} as never);
  it('rejects ranges above 366 days', () =>
    expect(() =>
      s.scope('00000000-0000-4000-8000-000000000001', {
        dateFrom: '2024-01-01',
        dateTo: '2026-01-02',
        page: 1,
        pageSize: 20,
      }),
    ).toThrow(BadRequestException));
  it('rejects another selected Branch', () =>
    expect(() =>
      s.scope('00000000-0000-4000-8000-000000000001', {
        branchIds: ['00000000-0000-4000-8000-000000000002'],
        page: 1,
        pageSize: 20,
      }),
    ).toThrow(ForbiddenException));
});
