import { createEnvironmentInjector, EnvironmentInjector } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { PRIME_NG_CONFIG } from 'primeng/config';
import { describe, expect, it } from 'vitest';
import { createAppConfig } from './app.config';

describe('PrimeNG configuration', () => {
  it.each(['test-license', undefined])('forwards the optional startup value %s', (license) => {
    const injector = createEnvironmentInjector(
      createAppConfig(license).providers,
      TestBed.inject(EnvironmentInjector),
    );

    try {
      expect(injector.get(PRIME_NG_CONFIG).license).toBe(license);
    } finally {
      injector.destroy();
    }
  });
});
