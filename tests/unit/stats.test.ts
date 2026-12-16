import { describe, expect, it } from 'vitest';
import { corrCI, kmeans, limits, mean, pearson, ranks, sd, spearman, trend, twoShares } from '../../src/lib/stats';
describe('statistics', () => {
  it('mean and standard deviation', () => { expect(mean([2, 4, 4, 4, 5, 5, 7, 9])).toBe(5); expect(sd([2, 4, 4, 4, 5, 5, 7, 9])).toBeCloseTo(2.13809, 5); });
  it('ties share a rank', () => expect(ranks([10, 20, 20, 5])).toEqual([2, 3.5, 3.5, 1]));
  it('correlations', () => { expect(pearson([1, 2, 3, 4, 5], [2, 4, 5, 4, 5])).toBeCloseTo(0.774597, 5); expect(spearman([1, 2, 3, 4], [1, 4, 9, 16])).toBeCloseTo(1, 10); expect(pearson([1, 1, 1], [1, 2, 3])).toBeNull(); });
  it('the interval of a correlation holds it and narrows with more cases', () => { const a = corrCI(0.5, 20), b = corrCI(0.5, 200); expect(a[0]).toBeLessThan(0.5); expect(a[1]).toBeGreaterThan(0.5); expect(b[1] - b[0]).toBeLessThan(a[1] - a[0]); });
  it('limits stay between 0 and 1', () => { expect(limits(0.02, 10, 3)).toEqual([0, expect.any(Number)]); const [l, h] = limits(0.5, 100, 1.96); expect(l).toBeCloseTo(0.402, 3); expect(h).toBeCloseTo(0.598, 3); });
  it('difference of two shares', () => { expect(twoShares(50, 100, 50, 100)).toBe(0); expect(twoShares(40, 100, 60, 100)).toBeCloseTo(2.828, 3); });
  it('Mann-Kendall', () => { expect(trend([1, 2, 3, 4, 5, 6, 7, 8]).s).toBe(28); expect(trend([1, 2, 3, 4, 5, 6, 7, 8]).z).toBeGreaterThan(1.96); expect(trend([3, 1, 4, 1, 5, 2]).z).toBeLessThan(1.96); });
  it('k-means finds two clear groups, the same way every time', () => { const X = [[0, 0], [0, 1], [1, 0], [9, 9], [9, 8], [8, 9]], a = kmeans(X, 2); expect(new Set(a.label.slice(0, 3)).size).toBe(1); expect(a.label[0]).not.toBe(a.label[3]); expect(a.sil).toBeGreaterThan(0.8); expect(kmeans(X, 2)).toEqual(a); });
});
