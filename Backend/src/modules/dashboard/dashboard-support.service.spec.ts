import { BadRequestException } from '@nestjs/common';
import { DashboardSupportService } from './dashboard-support.service.js';
import { DashboardPeriod } from './dto/dashboard-filter.dto.js';

describe('DashboardSupportService', () => {
  const service = new DashboardSupportService();

  it('returns numeric comparison values', () => {
    expect(service.statistic('150', '100')).toEqual({ value: 150, previousValue: 100, changeValue: 50, changePercentage: 50, trend: 'UP' });
  });

  it('uses Dar es Salaam day boundaries by default', () => {
    const range = service.resolve({ from: '2026-09-10', to: '2026-09-10', period: DashboardPeriod.CUSTOM }, DashboardPeriod.TODAY);
    expect(range.from.toISOString()).toBe('2026-09-09T21:00:00.000Z');
    expect(range.toExclusive.toISOString()).toBe('2026-09-10T21:00:00.000Z');
  });

  it('rejects incomplete, invalid, and excessive ranges', () => {
    expect(() => service.resolve({ period: DashboardPeriod.CUSTOM, from: '2026-01-01' }, DashboardPeriod.TODAY)).toThrow(BadRequestException);
    expect(() => service.resolve({ period: DashboardPeriod.CUSTOM, from: '2020-01-01', to: '2026-01-01' }, DashboardPeriod.TODAY)).toThrow(BadRequestException);
    expect(() => service.resolve({ timezone: 'Wrong/Zone' }, DashboardPeriod.TODAY)).toThrow(BadRequestException);
  });

  it('isolates and invalidates cached tenants', async () => {
    await service.cached('business:a:summary', 1000, async () => 1);
    await service.cached('business:b:summary', 1000, async () => 2);
    service.invalidateBusiness('a');
    expect(await service.cached('business:a:summary', 1000, async () => 3)).toBe(3);
    expect(await service.cached('business:b:summary', 1000, async () => 4)).toBe(2);
  });
});
