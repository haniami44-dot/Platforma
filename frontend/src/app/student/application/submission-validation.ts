import { FileFormat } from '../../core/models/api.models';
import { formatFileFormats, formatFileSize } from '../../shared/labels';

export interface SubmissionInput {
  description: string;
  link: string;
  files: File[];
}

export interface SubmissionRules {
  responseFormat: FileFormat[];
  maxFileSizeBytes: number;
  maxFiles: number;
}

export interface SubmissionProblems {
  /** Problemy poszczególnych plików (komunikat z nazwą pliku). */
  files: string[];
  link: string | null;
  /** Np. puste zgłoszenie albo zbyt wiele plików. */
  general: string | null;
}

/**
 * Walidacja po stronie klienta - wyłącznie dla wygody (czytelny komunikat przed wysyłką).
 * Ostateczną walidację formatów, rozmiaru i zawartości wykonuje backend.
 */
export function validateSubmission(input: SubmissionInput, rules: SubmissionRules): SubmissionProblems {
  const files: string[] = [];
  for (const file of input.files) {
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    if (!rules.responseFormat.includes(ext as FileFormat)) {
      files.push(`${file.name}: niedozwolony format (dozwolone: ${formatFileFormats(rules.responseFormat)}).`);
    } else if (file.size > rules.maxFileSizeBytes) {
      files.push(`${file.name}: plik jest za duży (limit ${formatFileSize(rules.maxFileSizeBytes)}).`);
    }
  }

  const link = input.link.trim();
  const linkProblem = link && !/^https?:\/\/\S+$/i.test(link) ? 'Podaj poprawny adres zaczynający się od http:// lub https://.' : null;

  let general: string | null = null;
  if (input.files.length > rules.maxFiles) {
    general = `Możesz dodać maksymalnie ${rules.maxFiles} pliki.`;
  } else if (!input.description.trim() && !link && input.files.length === 0) {
    general = 'Dodaj plik, link lub odpowiedź tekstową.';
  }

  return { files, link: linkProblem, general };
}

export const hasProblems = (p: SubmissionProblems): boolean => p.files.length > 0 || !!p.link || !!p.general;
