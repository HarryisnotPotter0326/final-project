export type RuntimeConfig = {
  apiBaseUrl: string;
  primeUiLicense?: string;
};

const DEFAULT_CONFIG: RuntimeConfig = {
  apiBaseUrl: '',
};

let runtimeConfig: RuntimeConfig = { ...DEFAULT_CONFIG };

function normalizeString(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.trim();
}

export async function loadRuntimeConfig(): Promise<void> {
  try {
    const response = await fetch('/assets/app-config.json', { cache: 'no-store' });
    if (!response.ok) {
      runtimeConfig = { ...DEFAULT_CONFIG };
      return;
    }

    const payload = (await response.json()) as Partial<RuntimeConfig>;
    const primeUiLicense = normalizeString(payload.primeUiLicense);
    runtimeConfig = {
      apiBaseUrl: normalizeString(payload.apiBaseUrl),
      ...(primeUiLicense ? { primeUiLicense } : {}),
    };
  } catch {
    runtimeConfig = { ...DEFAULT_CONFIG };
  }
}

export function getRuntimeConfig(): RuntimeConfig {
  return runtimeConfig;
}
