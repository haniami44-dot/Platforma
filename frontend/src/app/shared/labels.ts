import { ApplicationStatus, OfferStatus, WorkDimension, WorkMode } from '../core/models/api.models';

export const APPLICATION_STATUS_LABELS: Record<ApplicationStatus, string> = {
  NotStarted: 'Nie rozpoczęto',
  InProgress: 'W realizacji',
  SubmittedForReview: 'Przesłane do oceny',
  ProcessFinished: 'Zakończony proces',
};

export const OFFER_STATUS_LABELS: Record<OfferStatus, string> = {
  Draft: 'Szkic',
  Open: 'Opublikowana',
  Closed: 'Zamknięta',
};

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

/** "2026-12-20T23:59:00Z" -> data i godzina w strefie przeglądarki, po polsku. */
export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('pl-PL', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** Pozostały czas w ms -> "01:05:09" (nie schodzi poniżej zera). */
export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(Math.floor(total / 3600))}:${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`;
}

/** 10485760 -> "10 MB". */
export function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${Math.round((bytes / (1024 * 1024)) * 10) / 10} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}

/** ['pdf', 'xlsx'] -> "PDF, XLSX". */
export function formatFileFormats(formats: string[]): string {
  return formats.map((f) => f.toUpperCase()).join(', ');
}

/** 120 -> "2 godz.", 90 -> "1 godz. 30 min", 45 -> "45 min". */
export function formatMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} godz.` : `${h} godz. ${m} min`;
}
