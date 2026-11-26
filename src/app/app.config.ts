import { registerLocaleData } from '@angular/common';
import localeZhHant from '@angular/common/locales/zh-Hant';
import { ApplicationConfig, LOCALE_ID, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideHttpClient, withInterceptors, withXhr } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { providePrimeNG } from 'primeng/config';

import { routes } from './app.routes';
import { PRIME_NG_THEME_OPTIONS, PRIME_NG_THEME_PRESET } from '../theme/primeng-theme';
import { authInterceptor } from '../shared/security/auth.interceptor';
import { loadingInterceptor } from '../shared/security/loading.interceptor';
import { mockApiInterceptor } from '../shared/mock-api/mock-api.interceptor';
import { PRIME_NG_ZH_HANT_TRANSLATION } from '../shared/config/primeng-zh-hant';

registerLocaleData(localeZhHant);

export function createAppConfig(primeUiLicense?: string): ApplicationConfig {
  return {
    providers: [
      provideBrowserGlobalErrorListeners(),
      { provide: LOCALE_ID, useValue: 'zh-Hant' },
      provideHttpClient(
        withXhr(),
        withInterceptors([mockApiInterceptor, loadingInterceptor, authInterceptor]),
      ),
      provideRouter(routes),
      providePrimeNG({
        license: primeUiLicense,
        translation: PRIME_NG_ZH_HANT_TRANSLATION,
        theme: {
          preset: PRIME_NG_THEME_PRESET,
          options: PRIME_NG_THEME_OPTIONS,
        },
      }),
    ],
  };
}
