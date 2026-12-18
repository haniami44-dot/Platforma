import { CriterionDraft, emptyCriterion, missingSkillNames, toDrafts, toRubricRequest, validateRubric } from './rubric-validation';

const criterion = (weight: number, over: Partial<CriterionDraft> = {}): CriterionDraft => ({
  name: 'Poprawność',
  description: 'Czy działa.',
  weight,
  skillId: null,
  levels: ['brak', 'część', 'większość', 'całość'],
  ...over,
});

describe('validateRubric', () => {
  it('wymaga co najmniej jednego kryterium', () => {
    const v = validateRubric([]);
    expect(v.ok).toBe(false);
    expect(v.general).toContain('co najmniej jedno');
  });

  it('akceptuje kompletną rubrykę o sumie wag 100', () => {
    const v = validateRubric([criterion(60), criterion(40)]);
    expect(v.total).toBe(100);
    expect(v.ok).toBe(true);
  });

  it('pokazuje sumę wag, gdy nie wynosi 100', () => {
    const v = validateRubric([criterion(60), criterion(30)]);
    expect(v.ok).toBe(false);
    expect(v.general).toContain('90%');
  });

  it('wymaga nazwy, opisu, wagi i wszystkich 4 poziomów', () => {
    const v = validateRubric([emptyCriterion()]);
    const e = v.criteria[0];
    expect(e.name).toBeTruthy();
    expect(e.description).toBeTruthy();
    expect(e.weight).toBeTruthy();
    expect(e.levels.every((l) => !!l)).toBe(true);
    expect(v.ok).toBe(false);
    expect(validateRubric([criterion(100, { levels: ['a', 'b', 'c', ' '] })]).criteria[0].levels[3]).toContain('poziom 3');
  });

  it('odrzuca wagi niecałkowite i spoza zakresu', () => {
    expect(validateRubric([criterion(100.5)]).criteria[0].weight).toBeTruthy();
    expect(validateRubric([criterion(0), criterion(100)]).criteria[0].weight).toBeTruthy();
  });
});

describe('missingSkillNames', () => {
  const skills = [
    { skillId: 'python', name: 'Python' },
    { skillId: 'sql', name: 'SQL' },
  ];

  it('wskazuje skill, którego nie ma na żadnym kryterium', () => {
    expect(missingSkillNames(skills, [
      { skillId: 'python' },
      { skillId: 'python' },
      { skillId: null },
    ])).toEqual(['SQL']);
  });

  it('uznaje pokrycie, gdy każdy skill jest na co najmniej jednym kryterium', () => {
    expect(missingSkillNames(skills, [
      { skillId: 'python' },
      { skillId: 'sql' },
    ])).toEqual([]);
  });

  it('nie traktuje kryterium bez skilla jako pokrycia', () => {
    expect(missingSkillNames(skills, [{ skillId: null }, { skillId: null }])).toEqual(['Python', 'SQL']);
  });
});

describe('konwersje rubryki', () => {
  it('toRubricRequest nadaje sortOrder i numery poziomów 0-3', () => {
    const req = toRubricRequest([criterion(50), criterion(50)]);
    expect(req.criteria.map((c) => c.sortOrder)).toEqual([1, 2]);
    expect(req.criteria[0].levels.map((l) => l.levelNumber)).toEqual([0, 1, 2, 3]);
  });

  it('toDrafts odtwarza kolejność i opisy poziomów', () => {
    const drafts = toDrafts(
      toRubricRequest([criterion(70, { name: 'A' }), criterion(30, { name: 'B' })]).criteria.map((c, i) => ({
        ...c,
        criterionId: String(i),
        levels: [...c.levels].reverse(),
      })),
    );
    expect(drafts.map((d) => d.name)).toEqual(['A', 'B']);
    expect(drafts[0].levels).toEqual(['brak', 'część', 'większość', 'całość']);
  });
});
