import { describe, expect, it } from 'vitest';
import { endpoints } from './endpoints';
describe('API foundation', () => { it('keeps the backend API rooted at the configured route family', () => { expect(endpoints.auth).toBe('/auth'); expect(endpoints.businesses).toBe('/businesses'); }); });
