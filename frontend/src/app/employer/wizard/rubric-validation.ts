import { RubricCriterionPreviewDto, RubricRequest } from '../../core/models/api.models';

/** Kryterium w edycji: dokładnie 4 opisy poziomów (indeks = numer poziomu 0-3). */
export interface CriterionDraft {
  name: string;
  description: string;
  weight: number | null;
  /** Null: kryterium bez skillu. Nie jest wymagane do zapisu rubryki. */
  skillId: string | null;
  levels: string[];
}

export interface CriterionErrors {
  name: string | null;
  description: string | null;
  weight: string | null;
  levels: (string | null)[];
}

export interface RubricValidation {
  /** Suma wag wszystkich kryteriów (puste wagi liczone jako 0). */
  total: number;
  /** Błąd dotyczący całej rubryki (brak kryteriów, suma wag). */
  general: string | null;
  criteria: CriterionErrors[];
  ok: boolean;
}

export const LEVEL_NUMBERS = [0, 1, 2, 3] as const;

export const emptyCriterion = (): CriterionDraft => ({
  name: '', description: '', weight: null, skillId: null, levels: ['', '', '', ''],
});

const filled = (value: string) => value.trim().length > 0;

/** Skille zadania, których nie ma na żadnym kryterium. Kryterium bez skilla nic nie pokrywa. */
export function missingSkillNames(
  skills: { skillId: string; name: string }[],
  criteria: { skillId: string | null }[],
): string[] {
  return skills
    .filter((skill) => !criteria.some((criterion) => criterion.skillId === skill.skillId))
    .map((skill) => skill.name);
}

/**
 * Reguły z API_CONTRACT.md (sekcja 8): co najmniej jedno kryterium, nazwa i opis kryterium,
 * dokładnie 4 opisane poziomy (0-3), suma wag równa 100. To tylko wygoda dla użytkownika -
 * ostatecznie rubrykę waliduje backend.
 */
export function validateRubric(criteria: CriterionDraft[]): RubricValidation {
  const total = criteria.reduce((sum, c) => sum + (c.weight ?? 0), 0);
  const perCriterion: CriterionErrors[] = criteria.map((c) => ({
    name: filled(c.name) ? null : 'Podaj nazwę kryterium.',
    description: filled(c.description) ? null : 'Podaj opis kryterium.',
    weight:
      c.weight !== null && Number.isInteger(c.weight) && c.weight >= 1 && c.weight <= 100
        ? null
        : 'Podaj wagę jako liczbę całkowitą od 1 do 100.',
    levels: LEVEL_NUMBERS.map((n) => (filled(c.levels[n] ?? '') ? null : `Opisz poziom ${n}.`)),
  }));

  let general: string | null = null;
  if (criteria.length === 0) general = 'Dodaj co najmniej jedno kryterium oceny.';
  else if (total !== 100) general = `Suma wag wynosi ${total}%, a musi wynosić 100%.`;

  const itemsOk = perCriterion.every((e) => !e.name && !e.description && !e.weight && e.levels.every((l) => !l));
  return { total, general, criteria: perCriterion, ok: general === null && itemsOk };
}

/** Kryteria z API -> model edycji. */
export function toDrafts(criteria: RubricCriterionPreviewDto[]): CriterionDraft[] {
  return [...criteria]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((c) => ({
      name: c.name,
      description: c.description,
      weight: c.weight,
      skillId: c.skillId ?? null,
      levels: LEVEL_NUMBERS.map((n) => c.levels.find((l) => l.levelNumber === n)?.description ?? ''),
    }));
}

/** Model edycji -> body PUT /api/tasks/{taskId}/rubric (kolejność w liście = sortOrder). */
export function toRubricRequest(criteria: CriterionDraft[]): RubricRequest {
  return {
    criteria: criteria.map((c, i) => ({
      name: c.name.trim(),
      description: c.description.trim(),
      weight: c.weight ?? 0,
      sortOrder: i + 1,
      skillId: c.skillId,
      levels: LEVEL_NUMBERS.map((n) => ({ levelNumber: n, description: c.levels[n].trim() })),
    })),
  };
}
