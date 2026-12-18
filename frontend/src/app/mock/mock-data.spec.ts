import { HttpParams } from '@angular/common/http';
import { MOCK_CATEGORIES, MOCK_OFFERS, MOCK_SKILLS, queryOffers } from './mock-data';

describe('katalog MVP', () => {
  it('zostawia dotychczasowe identyfikatory i nie pokazuje wycofanych skilli', () => {
    const id = (n: number) => `50000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
    expect(MOCK_SKILLS.find((skill) => skill.name === 'Python')?.skillId).toBe(id(1));
    expect(MOCK_SKILLS.find((skill) => skill.name === 'Python - analiza danych')?.skillId).toBe(id(82));
    expect(MOCK_SKILLS.find((skill) => skill.name === 'Power BI')?.categoryId).toBe('c0000000-0000-4000-8000-000000000005');
    expect(MOCK_SKILLS.some((skill) => skill.name === '.NET' || skill.name === 'Kreatywność' || skill.name === 'Kampanie marketingowe')).toBe(false);
    expect(MOCK_CATEGORIES.map((category) => category.name)).not.toContain('Finanse, księgowość, bankowość');
    expect(MOCK_CATEGORIES.map((category) => category.name)).toContain('Języki obce');
    expect(MOCK_SKILLS.filter((skill) => skill.categoryId.endsWith('000000000008')).length).toBe(7);
  });
});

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

  it('łączy umiejętności operatorem OR, a miasto zostaje AND', () => {
    const sql = MOCK_SKILLS.find((s) => s.name === 'SQL')!.skillId;
    const docker = MOCK_SKILLS.find((s) => s.name === 'Docker')!.skillId;
    const r = queryOffers(new HttpParams().set('skillIds', `${sql},${docker}`));
    expect(r.items.some((o) => {
      const ids = o.taskPreview!.skills.map((s) => s.skillId);
      return ids.includes(sql) && !ids.includes(docker);
    })).toBe(true);
    expect(r.items.every((o) => o.taskPreview!.skills.some((s) => s.skillId === sql || s.skillId === docker))).toBe(true);
    const inCity = queryOffers(new HttpParams().set('skillIds', sql).set('city', 'Wrocław'));
    expect(inCity.totalCount).toBeGreaterThan(0);
    expect(inCity.items.every((o) => o.city === 'Wrocław')).toBe(true);
    expect(inCity.items.every((o) => o.taskPreview!.skills.some((s) => s.skillId === sql))).toBe(true);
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
