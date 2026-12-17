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
    expect((saved.body as { hasLogo: boolean }).hasLogo).toBe(false);
    expect(db.putEmployerLogo(null).status).toBe(400);
    expect(db.putEmployerLogo({ size: 2_000_000, type: 'image/png' }).status).toBe(400);
    expect(db.putEmployerLogo({ size: 100, type: 'image/gif' }).status).toBe(400);
    expect(db.putEmployerLogo({ size: 100, type: 'image/png' }).status).toBe(204);
    expect((db.getEmployer().body as { hasLogo: boolean }).hasLogo).toBe(true);
    expect(db.getEmployerLogo().status).toBe(200);
    expect(db.deleteEmployerLogo().status).toBe(204);
    expect(db.getEmployerLogo().status).toBe(404);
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
    expect(db.createTask(offerId, { ...taskBody, responseFormat: ['exe' as never] }).status).toBe(400);
    const task = db.createTask(offerId, { ...taskBody, responseFormat: ['py' as const] });
    expect(task.status).toBe(201);
    expect(db.createTask(offerId, taskBody).status).toBe(409);
    const taskId = (task.body as { taskId: string }).taskId;
    expect((db.getTask(taskId).body as { detailedDescription: string }).detailedDescription).toBe('Pełna treść');

    const levels = (p: string) => [0, 1, 2, 3].map((n) => ({ levelNumber: n as 0 | 1 | 2 | 3, description: p + n }));
    const criterion = (weight: number, assignedSkill: string | null = null) => ({
      name: 'K', description: 'Opis', weight, sortOrder: 1, skillId: assignedSkill, levels: levels('p'),
    });
    expect(db.putRubric(taskId, { criteria: [criterion(60)] }).status).toBe(400); // suma wag != 100
    expect(db.putRubric(taskId, { criteria: [{ ...criterion(100), levels: levels('p').slice(0, 3) }] }).status).toBe(400);
    expect(db.publishOffer(offerId).status).toBe(400); // nadal bez rubryki

    expect(db.putRubric(taskId, { criteria: [criterion(60), criterion(40)] }).status).toBe(200);
    expect(db.publishOffer(offerId).status).toBe(409);
    expect(db.putRubric(taskId, { criteria: [criterion(100, '00000000-0000-4000-8000-000000000099')] }).status).toBe(400);
    expect(db.publishOffer(offerId).status).toBe(409);
    expect(db.putRubric(taskId, { criteria: [criterion(60, skillId), criterion(40)] }).status).toBe(200);
    expect(db.publishOffer(offerId, false).status).toBe(403);
    expect(db.publishOffer(offerId).status).toBe(200);

    // po publikacji edycja jest zablokowana, a oferta jest na liście jako Open
    expect(db.updateOffer(offerId, offerBody).status).toBe(409);
    expect(db.updateTask(taskId, taskBody).status).toBe(409);
    expect(db.getOwnOffer(offerId)?.status).toBe('Open');
    expect((db.getEmployerOffers('Open').body as { totalCount: number }).totalCount).toBe(4);
    expect(db.deleteOffer(offerId).status).toBe(204);
    expect(db.getOwnOffer(offerId)).toBeUndefined();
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

describe('mock-db (zgłoszenia i ocenianie po stronie pracodawcy)', () => {
  type Item = {
    applicationId: string;
    status: string;
    offerId: string;
    submissionId: string | null;
    percentageResult: number | null;
    isLate: boolean | null;
    invitedToNextStage: boolean;
    student: { firstName: string };
  };
  type Level = { levelNumber: number; criterionLevelId: string };
  type Rubric = { criteria: { criterionId: string; weight: number; levels: Level[] }[] };

  const list = (offerId: string | null = null, status: string | null = null) =>
    (db.getEmployerApplications(offerId, status).body as { items: Item[]; totalCount: number });
  const toReview = () => list(null, 'SubmittedForReview').items;

  /** Żądanie oceny: dla kryterium o indeksie i wybierany jest poziom levels[i]. */
  const requestFor = (rubric: Rubric, levels: number[], feedback: string | null = null) => ({
    criterionEvaluations: rubric.criteria.map((c, i) => ({
      criterionId: c.criterionId,
      criterionLevelId: c.levels.find((l) => l.levelNumber === levels[i])!.criterionLevelId,
      comment: null,
    })),
    feedback,
  });

  const rubricOf = (applicationId: string) => {
    const { taskId } = db.getApplication(applicationId).body as { taskId: string };
    return db.getRubric(taskId).body as Rubric;
  };

  beforeEach(() => {
    sessionStorage.clear();
    db.getMe();
    db.putEmployer({ companyName: 'Firma', recruiterFirstName: 'Anna', recruiterLastName: 'Nowak' });
  });

  it('lista zgłoszeń: filtry oferty i statusu oraz zliczanie „do oceny"', () => {
    expect(list().totalCount).toBe(8);
    expect(toReview()).toHaveLength(4);
    const offerId = list().items[0].offerId;
    expect(list(offerId).items.every((i) => i.offerId === offerId)).toBe(true);
    expect(list(null, 'ProcessFinished').items.every((i) => i.percentageResult !== null)).toBe(true);
    expect(list(null, 'InProgress').items[0].submissionId).toBeNull();
    expect(list().items.some((i) => i.isLate === true)).toBe(true);

    const counts = (db.getEmployerOffers(null).body as { items: { toReviewCount: number }[] }).items.map((o) => o.toReviewCount);
    expect([...counts].sort()).toEqual([0, 0, 0, 1, 3]);
  });

  it('sortuje przed paginacją; brak oceny nie jest zerem i zostaje na końcu', () => {
    type Row = Item & { startedAt: string | null; submittedAt: string | null; student: { firstName: string; lastName: string } };
    const rows = (sort: string, direction: string, page = 1, pageSize = 50) =>
      db.getEmployerApplications(null, null, page, pageSize, sort, direction).body as { items: Row[]; totalCount: number };

    const byResult = rows('result', 'desc');
    const scored = byResult.items.filter((item) => item.percentageResult !== null);
    expect(scored.length).toBeGreaterThan(0);
    expect(byResult.items.findIndex((item) => item.percentageResult === null)).toBe(scored.length);
    for (let i = 1; i < scored.length; i++) {
      expect(scored[i - 1].percentageResult!).toBeGreaterThanOrEqual(scored[i].percentageResult!);
    }

    const lowestFirst = rows('result', 'asc').items;
    expect(lowestFirst.at(-1)!.percentageResult).toBeNull();
    expect(lowestFirst[0].percentageResult!).toBeLessThanOrEqual(lowestFirst[scored.length - 1].percentageResult!);

    const secondPage = rows('result', 'desc', 2, 2);
    expect(secondPage.totalCount).toBe(byResult.totalCount);
    expect(secondPage.items.map((item) => item.applicationId)).toEqual(byResult.items.slice(2, 4).map((item) => item.applicationId));

    const byTime = rows('duration', 'asc').items;
    const withTime = byTime.filter((item) => item.startedAt && item.submittedAt);
    expect(byTime.slice(0, withTime.length).every((item) => item.startedAt && item.submittedAt)).toBe(true);

    const byName = rows('name', 'asc').items.map((item) => `${item.student.lastName} ${item.student.firstName}`);
    expect([...byName].sort((a, b) => a.localeCompare(b, 'pl'))).toEqual(byName);

    const offerId = byResult.items[0].offerId;
    expect(db.deleteOffer(offerId).status).toBe(409);
    expect(db.closeOffer(offerId).status).toBe(200);
    expect(db.getOwnOffer(offerId)?.status).toBe('Closed');
  });

  it('student bez profilu pracodawcy nie widzi zgłoszeń', () => {
    sessionStorage.clear();
    db.getMe();
    expect(db.getEmployerApplications(null, null).status).toBe(404);
  });

  it('ocena: wynik wg wzoru z kontraktu, status ProcessFinished, ocena tylko raz', () => {
    const target = toReview()[0];
    const rubric = rubricOf(target.applicationId);
    expect(rubric.criteria.every((c) => c.levels.length === 4)).toBe(true);

    const result = db.evaluateSubmission(target.submissionId!, requestFor(rubric, [2, 1, 3, 2], 'Dobra robota'));
    expect(result.status).toBe(201);
    // wagi 40/20/20/20: 40*2/3 + 20*1/3 + 20*3/3 + 20*2/3 = 66,67
    expect(result.body).toMatchObject({ percentageResult: 66.67, isPassed: true, feedback: 'Dobra robota' });

    expect(list(null, 'SubmittedForReview').totalCount).toBe(3);
    expect(list().items.find((i) => i.applicationId === target.applicationId)).toMatchObject({
      status: 'ProcessFinished',
      percentageResult: 66.67,
    });
    expect((db.getEvaluation(target.submissionId!).body as { percentageResult: number }).percentageResult).toBe(66.67);

    const again = db.evaluateSubmission(target.submissionId!, requestFor(rubric, [3, 3, 3, 3]));
    expect(again.status).toBe(409);
    expect(again.body).toMatchObject({ code: 'EVALUATION_ALREADY_EXISTS' });
  });

  it('ocena: walidacja poziomów, komentarzy i feedbacku', () => {
    const target = toReview()[0];
    const rubric = rubricOf(target.applicationId);
    const valid = requestFor(rubric, [3, 3, 3, 3]);

    expect(db.evaluateSubmission(target.submissionId!, { ...valid, criterionEvaluations: valid.criterionEvaluations.slice(1) }).status).toBe(400);
    const wrongLevel = { ...valid, criterionEvaluations: valid.criterionEvaluations.map((e, i) => (i === 0 ? { ...e, criterionLevelId: 'zly-id' } : e)) };
    expect(db.evaluateSubmission(target.submissionId!, wrongLevel).status).toBe(400);
    const longComment = { ...valid, criterionEvaluations: valid.criterionEvaluations.map((e, i) => (i === 0 ? { ...e, comment: 'x'.repeat(201) } : e)) };
    expect(db.evaluateSubmission(target.submissionId!, longComment).status).toBe(400);
    expect(db.evaluateSubmission(target.submissionId!, { ...valid, feedback: 'x'.repeat(2001) }).status).toBe(400);
    expect(db.evaluateSubmission('nie-ma', valid).status).toBe(404);
    expect(toReview()).toHaveLength(4); // żadna nieprawidłowa próba niczego nie zapisała
  });

  it('ocena: nie można ocenić zgłoszenia, które nie zostało przesłane', () => {
    const inProgress = list(null, 'InProgress').items[0];
    expect(db.getSubmission(inProgress.applicationId).status).toBe(404);
    expect(db.evaluateSubmission(inProgress.applicationId, {}).status).toBe(404);
  });

  it('zaproszenie: po ocenie, także przy niezaliczonym wyniku, z możliwością zmiany decyzji', () => {
    const failed = list(null, 'ProcessFinished').items.find((i) => i.percentageResult! < 60)!;
    expect(failed.percentageResult).toBeLessThan(60);

    const invite = db.setNextStage(failed.applicationId, { invited: true });
    expect(invite.status).toBe(200);
    expect(invite.body).toMatchObject({ applicationId: failed.applicationId, invitedToNextStage: true });
    expect(list().items.find((i) => i.applicationId === failed.applicationId)!.invitedToNextStage).toBe(true);
    expect((db.getApplication(failed.applicationId).body as { invitedToNextStage: boolean }).invitedToNextStage).toBe(true);

    expect(db.setNextStage(failed.applicationId, { invited: false }).body).toMatchObject({ invitedToNextStage: false });
    expect(list().items.find((i) => i.applicationId === failed.applicationId)!.invitedToNextStage).toBe(false);
  });

  it('zaproszenie: błędy (brak oceny, zła treść, nieistniejąca aplikacja)', () => {
    const pending = toReview()[0];
    const unevaluated = db.setNextStage(pending.applicationId, { invited: true });
    expect(unevaluated.status).toBe(409);
    expect(unevaluated.body).toMatchObject({ code: 'INVALID_APPLICATION_STATE' });

    const evaluated = list(null, 'ProcessFinished').items[0];
    expect(db.setNextStage(evaluated.applicationId, null).status).toBe(400);
    expect(db.setNextStage(evaluated.applicationId, { invited: 'tak' }).status).toBe(400);
    expect(db.setNextStage('nie-ma', { invited: true }).status).toBe(404);
  });

  it('zaproszenie: zgłoszenie ocenione chwilę temu można od razu zaprosić', () => {
    const target = toReview()[0];
    db.evaluateSubmission(target.submissionId!, requestFor(rubricOf(target.applicationId), [0, 0, 0, 0]));
    expect(db.setNextStage(target.applicationId, { invited: true }).status).toBe(200);
  });

  it('demo: własna firma, a zwykłe konto nie wchodzi w demo bez wylogowania', () => {
    sessionStorage.clear();
    expect(db.resetDemo().status).toBe(403);
    expect(db.startDemo().status).toBe(204);
    expect(db.getMe().body).toMatchObject({
      profileType: 'Employer', profileCompleted: true, isDemo: true, firstName: 'Ewa',
    });
    expect(db.getEmployer().body).toMatchObject({ companyName: 'Firma DEMO', isApproved: true });
    expect((db.getEmployerOffers(null).body as { totalCount: number }).totalCount).toBeGreaterThan(0);

    db.putEmployer({ companyName: 'Zmieniona', recruiterFirstName: 'Ewa', recruiterLastName: 'Demowska' });
    expect(db.resetDemo().status).toBe(204);
    expect(db.getEmployer().body).toMatchObject({ companyName: 'Firma DEMO' });
  });

  it('demo: kandydat i zwykły rekruter nie otwierają kopii demo na swoim koncie', () => {
    sessionStorage.clear();
    db.getMe();
    db.putStudent(profile);
    expect(db.startDemo().status).toBe(409);
    sessionStorage.clear();
    db.getMe();
    db.putEmployer({ companyName: 'Firma', recruiterFirstName: 'Anna', recruiterLastName: 'Nowak' });
    expect(db.startDemo().body).toMatchObject({ code: 'DEMO_REQUIRES_LOGOUT' });
  });

  it('załącznik: pobranie istniejącego i brak nieistniejącego', () => {
    type Sub = { attachments: { attachmentId: string }[] };
    const withFiles = toReview().find((i) => (db.getSubmission(i.applicationId).body as Sub).attachments.length > 0)!;
    const submission = db.getSubmission(withFiles.applicationId).body as Sub;
    expect(db.getAttachment(withFiles.submissionId!, submission.attachments[0].attachmentId).status).toBe(200);
    expect(db.getAttachment(withFiles.submissionId!, 'brak').status).toBe(404);
  });
});


