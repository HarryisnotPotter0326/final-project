import { afterEach, describe, expect, it, vi } from 'vitest';
import { getRuntimeConfig, loadRuntimeConfig } from './runtime-config';

describe('runtime configuration', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('reads an optional PrimeUI license alongside the API base URL', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          Response.json({ apiBaseUrl: ' /api ', primeUiLicense: ' test-license ' }),
        ),
    );

    await loadRuntimeConfig();

    expect(getRuntimeConfig()).toEqual({ apiBaseUrl: '/api', primeUiLicense: 'test-license' });
  });

  it.each([{}, { primeUiLicense: 42 }, { primeUiLicense: '  ' }])(
    'leaves the license unset for missing or invalid values',
    async (payload) => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json(payload)));

      await loadRuntimeConfig();

      expect(getRuntimeConfig()).toEqual({ apiBaseUrl: '' });
    },
  );

  it('resets configuration after a failed reload', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(
          Response.json({ apiBaseUrl: '/api', primeUiLicense: 'test-license' }),
        )
        .mockResolvedValueOnce(new Response(null, { status: 404 })),
    );

    await loadRuntimeConfig();
    await loadRuntimeConfig();

    expect(getRuntimeConfig()).toEqual({ apiBaseUrl: '' });
  });
});
