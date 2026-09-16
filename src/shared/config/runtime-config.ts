export type RuntimeConfig = {
  apiBaseUrl: string;
};

const DEFAULT_CONFIG: RuntimeConfig = {
  apiBaseUrl: '',
};

let runtimeConfig: RuntimeConfig = { ...DEFAULT_CONFIG };

function normalizeApiBaseUrl(value: unknown): string {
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
    runtimeConfig = {
      apiBaseUrl: normalizeApiBaseUrl(payload.apiBaseUrl),
    };
  } catch {
    runtimeConfig = { ...DEFAULT_CONFIG };
  }
}

export function getRuntimeConfig(): RuntimeConfig {
  return runtimeConfig;
}
