import { HttpParams } from '@angular/common/http';
import { MOCK_CATEGORIES, MOCK_OFFERS, MOCK_SKILLS, queryOffers } from './mock-data';

describe('queryOffers (Mock API)', () => {
  it('zwraca stronicowaną listę, najnowsze oferty pierwsze', () => {
    const r = queryOffers(new HttpParams().set('pageSize', 3));
    expect(r.items.length).toBe(3);
    expect(r.totalCount).toBe(MOCK_OFFERS.length);
    expect(r.items[0].createdAt >= r.items[1].createdAt).toBe(true);
  });

  it('filtruje po tekście, mieście i trybie pracy', () => {
    expect(queryOffers(new HttpParams().set('search', 'seo')).items.every((o) => /seo/i.test(o.title + o.description + o.position))).toBe(true);
    expect(queryOffers(new HttpParams().set('city', 'wrocław')).items.map((o) => o.city)).toEqual(['Wrocław']);
    expect(queryOffers(new HttpParams().set('workMode', 'Remote')).items.every((o) => o.workMode === 'Remote')).toBe(true);
  });

  it('wymaga wszystkich wskazanych umiejętności', () => {
    const python = MOCK_SKILLS.find((s) => s.name === 'Python')!.skillId;
    const docker = MOCK_SKILLS.find((s) => s.name === 'Docker')!.skillId;
    const r = queryOffers(new HttpParams().set('skillIds', `${python},${docker}`));
    expect(r.totalCount).toBeGreaterThan(0);
    for (const o of r.items) {
      const ids = o.taskPreview!.skills.map((s) => s.skillId);
      expect(ids).toContain(python);
      expect(ids).toContain(docker);
    }
  });

  it('zwraca pustą listę, gdy nic nie pasuje', () => {
    expect(queryOffers(new HttpParams().set('search', 'zzzz-brak')).items).toEqual([]);
  });

  it('oznacza ofertę z osiągniętym limitem zgłoszeń', () => {
    expect(MOCK_OFFERS.some((o) => o.applicationLimitReached)).toBe(true);
  });

  it('kategoria z filtra istnieje w słowniku', () => {
    const id = MOCK_CATEGORIES[0].categoryId;
    expect(queryOffers(new HttpParams().set('categoryId', id)).items.every((o) => o.category?.categoryId === id)).toBe(true);
  });
});
