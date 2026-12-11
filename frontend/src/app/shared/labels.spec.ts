import { formatFileFormats, formatFileSize, formatMinutes } from './labels';

describe('labels', () => {
  it('formatMinutes', () => {
    expect(formatMinutes(120)).toBe('2 godz.');
    expect(formatMinutes(90)).toBe('1 godz. 30 min');
    expect(formatMinutes(45)).toBe('45 min');
  });

  it('formatFileSize', () => {
    expect(formatFileSize(10485760)).toBe('10 MB');
    expect(formatFileSize(2048)).toBe('2 KB');
    expect(formatFileSize(100)).toBe('100 B');
  });

  it('formatFileFormats', () => {
    expect(formatFileFormats(['pdf', 'xlsx'])).toBe('PDF, XLSX');
  });
});
