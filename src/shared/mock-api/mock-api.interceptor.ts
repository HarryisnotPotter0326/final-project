import { inject } from '@angular/core';
import { HttpHandlerFn, HttpInterceptorFn } from '@angular/common/http';

import { MockSettingsService } from '../dev-setting/components/mock/service/mock-settings.service';
import { authMockRoutes } from './routes/auth.mock-routes';
import { findMockRoute, toObservable } from './mock-api.router';

export const mockApiInterceptor: HttpInterceptorFn = (request, next: HttpHandlerFn) => {
  const mockSettings = inject(MockSettingsService);
  if (!mockSettings.enabled()) {
    return next(request);
  }

  const route = findMockRoute(request, authMockRoutes);
  if (!route) {
    return next(request);
  }

  return toObservable(route.handler(request));
};
