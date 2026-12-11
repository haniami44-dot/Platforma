import { MOCK_OFFERS } from './mock-data';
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

  it('szczegóły aplikacji nie ujawniają treści zadania przed startem', () => {
    db.getMe();
    db.putStudent(profile);
    const id = (db.applyToTask(openTaskId()).body as { applicationId: string }).applicationId;
    const detail = db.getApplication(id).body as { detailedDescription: string | null; status: string };
    expect(detail.status).toBe('NotStarted');
    expect(detail.detailedDescription).toBeNull();
  });
});
