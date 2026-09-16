import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs';

import { FrontendAccessService } from './frontend-access.service';

export const headquartersGuard: CanActivateFn = () => {
  const frontendAccess = inject(FrontendAccessService);
  const router = inject(Router);

  return frontendAccess
    .load()
    .pipe(map(() => (frontendAccess.isHeadquarters() ? true : router.createUrlTree(['/']))));
};
