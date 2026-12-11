import { MOCK_OFFERS, MOCK_SKILLS } from './mock-data';
import * as db from './mock-db';

const openTaskId = () => MOCK_OFFERS.find((o) => !o.applicationLimitReached)!.taskPreview!.taskId;
const fullTaskId = () => MOCK_OFFERS.find((o) => o.applicationLimitReached)!.taskPreview!.taskId;
const profile = { firstName: 'Jan', lastName: 'Kowalski', termsAccepted: true };

describe('mock-db (konto, profil, aplikacje)', () => {
  beforeEach(() => sessionStorage.clear());

  it('tworzy konto przy pierwszym GET /users/me, bez profilu', () => {
    const me = db.getMe().body as { profileType: unknown; profileCompleted: boolean };
    expect(me.profileType).toBeNull();
    expect(me.profileCompleted).toBe(false);
  });

  it('PUT /students/me wymaga zgód i ustawia profileCompleted', () => {
    db.getMe();
    expect(db.putStudent({ ...profile, termsAccepted: false }).status).toBe(400);
    expect(db.putStudent(profile).status).toBe(200);
    const me = db.getMe().body as { profileType: string; profileCompleted: boolean };
    expect(me).toMatchObject({ profileType: 'Student', profileCompleted: true });
  });

  it('aplikowanie wymaga profilu, blokuje duplikaty i limit', () => {
    db.getMe();
    expect(db.applyToTask(openTaskId()).status).toBe(403);
    db.putStudent(profile);
    const first = db.applyToTask(openTaskId());
    expect(first.status).toBe(201);
    expect(db.applyToTask(openTaskId()).status).toBe(409);
    expect((db.applyToTask(openTaskId()).body as { code: string }).code).toBe('ALREADY_APPLIED');
    expect((db.applyToTask(fullTaskId()).body as { code: string }).code).toBe('APPLICATION_LIMIT_REACHED');
  });

  it('cykl: start → wysyłka (walidacja plików) → ocena po czasie', () => {
    db.getMe();
    db.putStudent(profile);
    const id = (db.applyToTask(openTaskId()).body as { applicationId: string }).applicationId;
    const form = (f: File[], link = '') => {
      const fd = new FormData();
      if (link) fd.append('link', link);
      f.forEach((x) => fd.append('files', x));
      return fd;
    };
    // przed startem nie można wysłać
    expect(db.submitSubmission(id, form([], 'https://x.pl')).status).toBe(409);
    expect(db.startApplication(id).status).toBe(200);
    expect(db.startApplication(id).status).toBe(409);
    const started = db.getApplication(id).body as { endsAt: string; detailedDescription: string };
    expect(Date.parse(started.endsAt)).toBeGreaterThan(Date.now());
    expect(started.detailedDescription).toBeTruthy();

    // walidacje
    expect(db.submitSubmission(id, form([])).status).toBe(400);
    expect(db.submitSubmission(id, form([new File(['x'], 'a.exe')])).status).toBe(415);
    const big = new File([new Uint8Array(11 * 1024 * 1024)], 'a.pdf');
    expect(db.submitSubmission(id, form([big])).status).toBe(413);

    const ok = db.submitSubmission(id, form([new File(['x'], 'a.pdf')], 'https://x.pl'));
    expect(ok.status).toBe(201);
    expect(db.submitSubmission(id, form([], 'https://x.pl')).status).toBe(409);
    const sub = ok.body as { submissionId: string; submittedAt: string };
    expect(db.getEvaluation(sub.submissionId).status).toBe(404); // jeszcze nie oceniono

    // po upływie czasu "pracodawca" ocenia: 40 + 13.33 + 13.33 + 6.67 = 73.33
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.parse(sub.submittedAt) + db.MOCK_EVALUATION_DELAY_MS + 1000);
    const evaluation = db.getEvaluation(sub.submissionId).body as { percentageResult: number; isPassed: boolean };
    vi.useRealTimers();
    expect(evaluation.percentageResult).toBe(73.33);
    expect(evaluation.isPassed).toBe(true);
    expect((db.getApplication(id).body as { status: string }).status).toBe('ProcessFinished');
  });

  it('pracodawca: profil firmy, wykluczanie ról, lista ofert z filtrem statusu', () => {
    db.getMe();
    expect(db.getEmployer().status).toBe(404);
    expect(db.getEmployerOffers(null).status).toBe(404);
    expect(db.putEmployer({ companyName: ' ', recruiterFirstName: 'Anna' }).status).toBe(400);

    const saved = db.putEmployer({ companyName: 'Firma', recruiterFirstName: 'Anna', recruiterLastName: 'Nowak' });
    expect(saved.status).toBe(200);
    expect(db.getMe().body).toMatchObject({ profileType: 'Employer', profileCompleted: true });
    expect(db.putStudent(profile).status).toBe(409);

    type Offer = { offerId: string; status: string; task: unknown };
    const all = (db.getEmployerOffers(null).body as { items: Offer[]; totalCount: number });
    expect(all.totalCount).toBe(5);
    const draft = all.items.find((o) => o.status === 'Draft')!;
    expect(draft.task).toBeNull();
    expect((db.getEmployerOffers('Open').body as { totalCount: number }).totalCount).toBe(3);
    expect(db.getOwnOffer(draft.offerId)?.employer.companyName).toBe('Firma');
    expect(db.getOwnOffer('nie-ma')).toBeUndefined();
  });

  it('pracodawca: oferta -> zadanie -> rubryka -> publikacja z walidacją', () => {
    db.getMe();
    db.putEmployer({ companyName: 'Firma', recruiterFirstName: 'Anna', recruiterLastName: 'Nowak' });
    const offerBody = {
      title: 'Junior QA', position: 'Tester', description: 'Opis', city: 'Łódź',
      workMode: 'Remote' as const, workDimension: 'Internship' as const, applicationLimit: 10, categoryId: null,
    };
    expect(db.createOffer({ ...offerBody, title: ' ' }).status).toBe(400);
    expect(db.createOffer(offerBody, false).status).toBe(403);
    const created = db.createOffer(offerBody);
    expect(created.status).toBe(201);
    const offerId = (created.body as { offerId: string; status: string }).offerId;
    expect((created.body as { status: string }).status).toBe('Draft');

    // publikacja bez zadania i rubryki jest niemożliwa
    expect(db.publishOffer(offerId).status).toBe(400);

    const skillId = MOCK_SKILLS[0].skillId;
    const taskBody = {
      title: 'Scenariusze', preliminaryDescription: 'Wstęp', detailedDescription: 'Pełna treść',
      passThreshold: 60, timeLimitMinutes: 90, deadline: null, responseFormat: ['pdf' as const],
      maxFileSizeBytes: 10485760, skillIds: [skillId],
    };
    expect(db.createTask(offerId, { ...taskBody, responseFormat: [] }).status).toBe(400);
    const task = db.createTask(offerId, taskBody);
    expect(task.status).toBe(201);
    expect(db.createTask(offerId, taskBody).status).toBe(409);
    const taskId = (task.body as { taskId: string }).taskId;
    expect((db.getTask(taskId).body as { detailedDescription: string }).detailedDescription).toBe('Pełna treść');

    const levels = (p: string) => [0, 1, 2, 3].map((n) => ({ levelNumber: n as 0 | 1 | 2 | 3, description: p + n }));
    const criterion = (weight: number) => ({ name: 'K', description: 'Opis', weight, sortOrder: 1, levels: levels('p') });
    expect(db.putRubric(taskId, { criteria: [criterion(60)] }).status).toBe(400); // suma wag != 100
    expect(db.putRubric(taskId, { criteria: [{ ...criterion(100), levels: levels('p').slice(0, 3) }] }).status).toBe(400);
    expect(db.publishOffer(offerId).status).toBe(400); // nadal bez rubryki

    expect(db.putRubric(taskId, { criteria: [criterion(60), criterion(40)] }).status).toBe(200);
    expect(db.publishOffer(offerId, false).status).toBe(403);
    expect(db.publishOffer(offerId).status).toBe(200);

    // po publikacji edycja jest zablokowana, a oferta jest na liście jako Open
    expect(db.updateOffer(offerId, offerBody).status).toBe(409);
    expect(db.updateTask(taskId, taskBody).status).toBe(409);
    expect(db.getOwnOffer(offerId)?.status).toBe('Open');
    expect((db.getEmployerOffers('Open').body as { totalCount: number }).totalCount).toBe(4);
  });
  it('student nie założy profilu pracodawcy', () => {
    db.getMe();
    db.putStudent(profile);
    const r = db.putEmployer({ companyName: 'Firma', recruiterFirstName: 'A', recruiterLastName: 'B' });
    expect(r.status).toBe(409);
    expect(db.getOwnOffer('x')).toBeUndefined();
  });
  it('umiejętności: PUT zmienia tylko deklarowane, potwierdzone zostają; walidacja 0–3', () => {
    db.getMe();
    db.putStudent(profile);
    type Item = { skillId: string; declaredLevel: number | null; confirmedLevel: number | null };
    const items = () => (db.getMySkills().body as { items: Item[] }).items;
    const confirmedBefore = items().filter((i) => i.confirmedLevel !== null);
    expect(confirmedBefore.length).toBeGreaterThan(0);

    const skillId = items()[0].skillId;
    expect(db.putMySkills({ items: [{ skillId, declaredLevel: 3 }] }).status).toBe(200);
    expect(items().find((i) => i.skillId === skillId)?.declaredLevel).toBe(3);
    expect(items().filter((i) => i.confirmedLevel !== null)).toEqual(
      confirmedBefore.map((c) => (c.skillId === skillId ? { ...c, declaredLevel: 3 } : c)),
    );

    expect(db.putMySkills({ items: [{ skillId, declaredLevel: 4 as never }] }).status).toBe(400);
    expect(db.putMySkills({ items: [{ skillId: 'nie-ma', declaredLevel: 1 }] }).status).toBe(400);
    expect(db.putMySkills({ items: [] }).status).toBe(200);
    expect(items().every((i) => i.declaredLevel === null)).toBe(true);
  });

  it('szczegóły aplikacji nie ujawniają treści zadania przed startem', () => {
    db.getMe();
    db.putStudent(profile);
    const id = (db.applyToTask(openTaskId()).body as { applicationId: string }).applicationId;
    const detail = db.getApplication(id).body as { detailedDescription: string | null; status: string };
    expect(detail.status).toBe('NotStarted');
    expect(detail.detailedDescription).toBeNull();
  });
});


