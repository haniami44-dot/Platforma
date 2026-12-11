import { hasProblems, validateSubmission } from './submission-validation';

const rules = { responseFormat: ['pdf', 'xlsx'] as ('pdf' | 'xlsx')[], maxFileSizeBytes: 1000, maxFiles: 3 };
const file = (name: string, size = 10) => new File([new Uint8Array(size)], name);
const input = (over: Partial<{ description: string; link: string; files: File[] }> = {}) => ({
  description: '',
  link: '',
  files: [] as File[],
  ...over,
});

describe('validateSubmission', () => {
  it('odrzuca puste zgłoszenie', () => {
    expect(validateSubmission(input(), rules).general).toBeTruthy();
  });

  it('akceptuje samą odpowiedź tekstową, sam link albo sam plik', () => {
    expect(hasProblems(validateSubmission(input({ description: 'Odpowiedź' }), rules))).toBe(false);
    expect(hasProblems(validateSubmission(input({ link: 'https://example.com/x' }), rules))).toBe(false);
    expect(hasProblems(validateSubmission(input({ files: [file('a.pdf')] }), rules))).toBe(false);
  });

  it('sprawdza format i rozmiar pliku z nazwą pliku w komunikacie', () => {
    const p = validateSubmission(input({ files: [file('a.exe'), file('b.pdf', 5000)] }), rules);
    expect(p.files.length).toBe(2);
    expect(p.files[0]).toContain('a.exe');
    expect(p.files[1]).toContain('za duży');
  });

  it('pilnuje maksymalnej liczby plików i poprawności linku', () => {
    const many = [file('1.pdf'), file('2.pdf'), file('3.pdf'), file('4.pdf')];
    expect(validateSubmission(input({ files: many }), rules).general).toContain('3');
    expect(validateSubmission(input({ link: 'ftp://x' }), rules).link).toBeTruthy();
  });
});
