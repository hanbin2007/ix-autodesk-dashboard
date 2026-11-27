import { describe, expect, it } from 'vitest';
import { labelStep, linearScale, niceTicks, tickFormatter, topRoundedRect } from './scales';

describe('niceTicks', () => {
  it('covers the data with round steps and little headroom', () => {
    const { ticks, domain } = niceTicks(0, 1040, 5);
    expect(ticks).toEqual([0, 200, 400, 600, 800, 1000, 1200]);
    expect(domain).toEqual([0, 1200]);
  });

  it('handles a flat series', () => {
    const { ticks } = niceTicks(5, 5);
    expect(ticks[0]).toBeLessThanOrEqual(5);
    expect(ticks[ticks.length - 1]).toBeGreaterThanOrEqual(5);
  });

  it('handles non-finite input', () => {
    expect(niceTicks(Number.NaN, 3).domain).toEqual([0, 1]);
  });
});

describe('tickFormatter', () => {
  it('uses full numbers under 10,000 and compact above', () => {
    expect(tickFormatter([0, 2000, 4000])(2000)).toBe('2,000');
    expect(tickFormatter([0, 10000, 20000])(20000)).toBe('20K');
  });

  it('keeps every tick label distinct', () => {
    const small = [0.01, 0.02, 0.03, 0.04, 0.05];
    expect(new Set(small.map(tickFormatter(small))).size).toBe(5);
    const close = [10000, 10050, 10100, 10150];
    expect(new Set(close.map(tickFormatter(close))).size).toBe(4);
  });
});

describe('linearScale', () => {
  it('maps domain to range', () => {
    const y = linearScale([0, 100], [200, 0]);
    expect(y(0)).toBe(200);
    expect(y(50)).toBe(100);
    expect(y(100)).toBe(0);
  });
});

describe('topRoundedRect', () => {
  it('draws nothing for empty bars', () => {
    expect(topRoundedRect(0, 0, 10, 0)).toBe('');
  });
  it('starts at the square base', () => {
    expect(topRoundedRect(10, 20, 24, 100).startsWith('M10,120')).toBe(true);
  });
});

describe('labelStep', () => {
  it('skips labels when they would collide', () => {
    expect(labelStep(['00:00', '01:00', '02:00', '03:00'], 1000)).toBe(1);
    expect(labelStep(Array.from({ length: 24 }, () => '00:00'), 300)).toBeGreaterThan(1);
  });
});
