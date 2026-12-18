import { companyInitials } from './company-mark';

describe('companyInitials', () => {
  it('bierze pierwsze litery dwóch pierwszych słów', () => {
    expect(companyInitials('Nici i Guziki')).toBe('NI');
    expect(companyInitials('Firma')).toBe('FI');
    expect(companyInitials('  ')).toBe('');
  });
});
