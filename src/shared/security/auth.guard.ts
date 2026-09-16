import { inject } from '@angular/core';
import { CanActivateChildFn, CanActivateFn } from '@angular/router';
import { map, of, switchMap } from 'rxjs';

import { AuthSessionService } from './auth-session.service';

export const authGuard: CanActivateFn & CanActivateChildFn = () => {
  const authSession = inject(AuthSessionService);

  return authSession.ensureValidAccessToken().pipe(
    switchMap((accessToken) => {
      if (accessToken) return of(true);

      return authSession.refreshAccessToken().pipe(
        map((newToken) => {
          if (newToken) return true;
          authSession.redirectToLogin();
          return false;
        }),
      );
    }),
  );
};
