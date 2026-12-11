import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs';
import { AuthService } from './auth.service';

/**
 * Dostęp tylko dla zalogowanych. Z `requireProfile` także z uzupełnionym profilem studenta
 * (UserFlow 4.3). Adres docelowy zapamiętujemy w `returnUrl`, żeby wrócić do wybranego zadania.
 */
export function accessGuard(options: { requireProfile: boolean }): CanActivateFn {
  return (_route, state) => {
    const auth = inject(AuthService);
    const router = inject(Router);
    const toLogin = () => router.createUrlTree(['/logowanie'], { queryParams: { returnUrl: state.url } });
    const toProfile = () => router.createUrlTree(['/profil/uzupelnij'], { queryParams: { returnUrl: state.url } });

    return auth.ensureUser().pipe(
      map((user) => {
        if (!user) return toLogin();
        if (options.requireProfile && !(user.profileType === 'Student' && user.profileCompleted)) return toProfile();
        return true;
      }),
    );
  };
}

/** Dopuszcza tylko adresy wewnątrz aplikacji (ochrona przed przekierowaniem na obcą stronę). */
export function safeReturnUrl(url: string | null | undefined, fallback = '/oferty'): string {
  return url && url.startsWith('/') && !url.startsWith('//') ? url : fallback;
}
