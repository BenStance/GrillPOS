import { BadRequestException, Injectable } from '@nestjs/common';
import type { DashboardFilterDto } from './dto/dashboard-filter.dto.js';
import { DashboardPeriod } from './dto/dashboard-filter.dto.js';

export type DashboardRange = {
  from: Date;
  toExclusive: Date;
  previousFrom: Date;
  previousToExclusive: Date;
  timezone: string;
  currency: 'TZS';
  branchId: string | null;
};

type LocalParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
};

@Injectable()
export class DashboardSupportService {
  private readonly cache = new Map<
    string,
    { expiresAt: number; value: unknown }
  >();

  number(value: unknown): number {
    const parsed = Number(value ?? 0);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  statistic(value: unknown, previousValue: unknown) {
    const current = this.number(value);
    const previous = this.number(previousValue);
    const changeValue = current - previous;
    const changePercentage =
      previous === 0
        ? current === 0
          ? 0
          : 100
        : Math.round((changeValue / Math.abs(previous)) * 10000) / 100;
    return {
      value: current,
      previousValue: previous,
      changeValue,
      changePercentage,
      trend:
        changeValue > 0 ? 'UP' : changeValue < 0 ? 'DOWN' : 'UNCHANGED',
    };
  }

  period(range: DashboardRange) {
    return {
      from: range.from.toISOString(),
      to: new Date(range.toExclusive.getTime() - 1).toISOString(),
      timezone: range.timezone,
      currency: range.currency,
      branchId: range.branchId,
    };
  }

  async cached<T>(key: string, ttlMs: number, factory: () => Promise<T>) {
    const existing = this.cache.get(key);
    if (existing && existing.expiresAt > Date.now()) return existing.value as T;
    const value = await factory();
    if (this.cache.size >= 500) {
      const first = this.cache.keys().next().value as string | undefined;
      if (first) this.cache.delete(first);
    }
    this.cache.set(key, { expiresAt: Date.now() + ttlMs, value });
    return value;
  }

  invalidateBusiness(businessId: string) {
    for (const key of this.cache.keys())
      if (key.includes(`business:${businessId}:`)) this.cache.delete(key);
  }

  invalidatePlatform() {
    for (const key of this.cache.keys())
      if (key.startsWith('platform:')) this.cache.delete(key);
  }

  resolve(
    query: DashboardFilterDto,
    defaultPeriod: DashboardPeriod,
  ): DashboardRange {
    const timezone = query.timezone ?? 'Africa/Dar_es_Salaam';
    this.validateTimezone(timezone);
    const period = query.period ?? defaultPeriod;
    let from: Date;
    let toExclusive: Date;

    if (period === DashboardPeriod.CUSTOM || query.from || query.to) {
      if (!query.from || !query.to)
        throw new BadRequestException(
          'Both from and to are required for a custom dashboard period',
        );
      from = this.parseBoundary(query.from, timezone, false);
      toExclusive = this.parseBoundary(query.to, timezone, true);
    } else {
      const nowParts = this.parts(new Date(), timezone);
      const localDate = new Date(
        Date.UTC(nowParts.year, nowParts.month - 1, nowParts.day),
      );
      let start = localDate;
      let end: Date;
      if (period === DashboardPeriod.THIS_WEEK) {
        const mondayOffset = (localDate.getUTCDay() + 6) % 7;
        start = new Date(localDate.getTime() - mondayOffset * 86400000);
        end = new Date(start.getTime() + 7 * 86400000);
      } else if (period === DashboardPeriod.THIS_MONTH) {
        start = new Date(
          Date.UTC(localDate.getUTCFullYear(), localDate.getUTCMonth(), 1),
        );
        end = new Date(
          Date.UTC(localDate.getUTCFullYear(), localDate.getUTCMonth() + 1, 1),
        );
      } else if (period === DashboardPeriod.THIS_YEAR) {
        start = new Date(Date.UTC(localDate.getUTCFullYear(), 0, 1));
        end = new Date(Date.UTC(localDate.getUTCFullYear() + 1, 0, 1));
      } else {
        end = new Date(start.getTime() + 86400000);
      }
      from = this.localMidnight(start, timezone);
      toExclusive = this.localMidnight(end, timezone);
    }

    const duration = toExclusive.getTime() - from.getTime();
    const maximumDays = Number(process.env.DASHBOARD_MAX_RANGE_DAYS ?? 366);
    if (duration <= 0 || duration > maximumDays * 86400000)
      throw new BadRequestException(
        `Dashboard range must be valid and no longer than ${maximumDays} days`,
      );

    return {
      from,
      toExclusive,
      previousFrom: new Date(from.getTime() - duration),
      previousToExclusive: from,
      timezone,
      currency: 'TZS',
      branchId: query.branchId ?? null,
    };
  }

  private validateTimezone(timezone: string) {
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: timezone }).format();
    } catch {
      throw new BadRequestException('Invalid timezone');
    }
  }

  private parts(date: Date, timezone: string): LocalParts {
    const values = Object.fromEntries(
      new Intl.DateTimeFormat('en-CA', {
        timeZone: timezone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23',
      })
        .formatToParts(date)
        .filter((part) => part.type !== 'literal')
        .map((part) => [part.type, Number(part.value)]),
    );
    return values as LocalParts;
  }

  private zonedToUtc(parts: LocalParts, timezone: string) {
    const target = Date.UTC(
      parts.year,
      parts.month - 1,
      parts.day,
      parts.hour,
      parts.minute,
      parts.second,
    );
    let guess = target;
    for (let iteration = 0; iteration < 3; iteration += 1) {
      const actual = this.parts(new Date(guess), timezone);
      const represented = Date.UTC(
        actual.year,
        actual.month - 1,
        actual.day,
        actual.hour,
        actual.minute,
        actual.second,
      );
      guess += target - represented;
    }
    return new Date(guess);
  }

  private localMidnight(calendarDate: Date, timezone: string) {
    return this.zonedToUtc(
      {
        year: calendarDate.getUTCFullYear(),
        month: calendarDate.getUTCMonth() + 1,
        day: calendarDate.getUTCDate(),
        hour: 0,
        minute: 0,
        second: 0,
      },
      timezone,
    );
  }

  private parseBoundary(value: string, timezone: string, isEnd: boolean) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      const [year, month, day] = value.split('-').map(Number);
      const date = new Date(Date.UTC(year, month - 1, day));
      if (isEnd) date.setUTCDate(date.getUTCDate() + 1);
      return this.localMidnight(date, timezone);
    }
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime()))
      throw new BadRequestException('Invalid dashboard date');
    return isEnd ? new Date(parsed.getTime() + 1) : parsed;
  }
}
