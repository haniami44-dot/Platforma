import { WorkDimension, WorkMode } from '../core/models/api.models';

export const WORK_MODE_LABELS: Record<WorkMode, string> = {
  Remote: 'Praca zdalna',
  Hybrid: 'Praca hybrydowa',
  OnSite: 'Praca stacjonarna',
};

export const WORK_DIMENSION_LABELS: Record<WorkDimension, string> = {
  FullTime: 'Pełny etat',
  PartTime: 'Pół etatu',
  Internship: 'Praktyki / staż',
};

/** 120 -> "2 godz.", 90 -> "1 godz. 30 min", 45 -> "45 min". */
export function formatMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} godz.` : `${h} godz. ${m} min`;
}
