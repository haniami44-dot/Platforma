import { describe, expect, it } from 'vitest';
import { previewContribution, previewScore } from './score-preview';

const WEIGHTS = [40, 20, 20, 20];

describe('previewScore (wzór z API_CONTRACT.md)', () => {
  it('poziom 3 wszędzie daje 100%', () => {
    expect(previewScore(WEIGHTS, [3, 3, 3, 3], 60)).toEqual({ percentage: 100, isComplete: true, isPassed: true });
  });

  it('poziom 0 wszędzie daje 0% i niezaliczone', () => {
    expect(previewScore(WEIGHTS, [0, 0, 0, 0], 60)).toEqual({ percentage: 0, isComplete: true, isPassed: false });
  });

  it('liczy sumę waga * poziom / 3 i zaokrągla do 2 miejsc', () => {
    // 40*2/3 + 20*1/3 + 20*3/3 + 20*2/3 = 26,67 + 6,67 + 20 + 13,33 = 66,67
    expect(previewScore(WEIGHTS, [2, 1, 3, 2], 60).percentage).toBe(66.67);
  });

  it('wynik równy progowi jest zaliczony, niższy nie', () => {
    expect(previewScore([100], [2], 66.67).isPassed).toBe(true);
    expect(previewScore([100], [2], 67).isPassed).toBe(false);
  });

  it('nie jest kompletny, dopóki nie wybrano poziomu dla każdego kryterium', () => {
    const preview = previewScore(WEIGHTS, [3, null, 3, 3], 60);
    expect(preview.isComplete).toBe(false);
    expect(preview.percentage).toBe(80);
  });

  it('wkład kryterium to waga * poziom / 3', () => {
    expect(previewContribution(40, 2)).toBe(26.67);
    expect(previewContribution(20, null)).toBe(0);
  });
});
