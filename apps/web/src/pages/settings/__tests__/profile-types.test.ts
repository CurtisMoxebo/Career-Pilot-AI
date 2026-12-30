import { describe, expect, it } from 'vitest';
import {
  formatCommaList,
  formatYearRange,
  parseCommaList,
  toDateInputValue,
} from '../profile-types.js';

describe('profile-types formatting helpers', () => {
  it('converts ISO strings to YYYY-MM-DD input values safely', () => {
    expect(toDateInputValue('2023-02-01T00:00:00.000Z')).toBe('2023-02-01');
    expect(toDateInputValue(null)).toBe('');
    expect(toDateInputValue(undefined)).toBe('');
  });

  it('formats year ranges for past, current, single-sided, and empty dates', () => {
    expect(
      formatYearRange('2023-01-01', null, true, 'Present'),
    ).toBe('2023 – Present');
    expect(
      formatYearRange('2015-09-01', '2019-05-01', false, 'Present'),
    ).toBe('2015 – 2019');
    expect(
      formatYearRange('2024-01-01', null, false, 'Present'),
    ).toBe('2024');
    expect(
      formatYearRange(null, '2024-06-01', false, 'Present'),
    ).toBe('2024');
    expect(formatYearRange(null, null, false, 'Present')).toBe('');
  });

  it('parses and formats comma-separated lists with case-insensitive deduplication', () => {
    expect(
      parseCommaList('Staff Engineer, staff engineer,  Frontend Architect , '),
    ).toEqual(['Staff Engineer', 'Frontend Architect']);
    expect(formatCommaList(['Montreal, QC', 'Remote'])).toBe(
      'Montreal, QC, Remote',
    );
  });
});
