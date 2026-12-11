/**
 * Podgląd wyniku w formularzu oceny. Używa WYŁĄCZNIE wzoru z API_CONTRACT.md (sekcja 9):
 *   wynik % = suma( waga * poziom / 3 ), zaokrąglony do 2 miejsc; zaliczone, gdy wynik >= próg.
 * To tylko podpowiedź dla rekrutera - ostateczny wynik zwraca backend po zapisaniu oceny.
 */
export interface ScorePreview {
  /** Wynik wszystkich kryteriów, dla których wybrano już poziom. */
  percentage: number;
  /** Czy wybrano poziom dla każdego kryterium. */
  isComplete: boolean;
  isPassed: boolean;
}

export function previewScore(
  weights: readonly number[],
  levels: readonly (number | null)[],
  passThreshold: number,
): ScorePreview {
  const total = weights.reduce((sum, weight, i) => sum + (weight * (levels[i] ?? 0)) / 3, 0);
  const percentage = Math.round(total * 100) / 100;
  return {
    percentage,
    isComplete: weights.length > 0 && weights.every((_, i) => levels[i] !== null && levels[i] !== undefined),
    isPassed: percentage >= passThreshold,
  };
}

/** Wkład jednego kryterium w wynik (waga * poziom / 3), zaokrąglony do 2 miejsc. */
export const previewContribution = (weight: number, level: number | null): number =>
  Math.round(((weight * (level ?? 0)) / 3) * 100) / 100;
