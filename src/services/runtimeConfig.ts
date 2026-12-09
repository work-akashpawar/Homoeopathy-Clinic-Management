import { RuntimeAppConfig } from '../types';

const DEFAULT_APP_TITLE = 'Homeopathic Clinic Management System';
const DEFAULT_API_BASE = './api';

let activeRuntimeConfig: RuntimeAppConfig | null = null;

function cleanString(value: unknown): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed || trimmed.startsWith('YOUR_') || trimmed.startsWith('MY_')) {
    return '';
  }
  return trimmed;
}

function normalizeApiBase(raw: string): string {
  const cleaned = cleanString(raw);
  if (!cleaned) return DEFAULT_API_BASE;
  return cleaned.replace(/\/+$/, '');
}

function getEnvConfig(): RuntimeAppConfig {
  const env = import.meta.env as Record<string, string | undefined>;
  const hasEnvOverride = Boolean(
    cleanString(env.VITE_API_BASE_URL) ||
      cleanString(env.VITE_APP_TITLE) ||
      cleanString(env.VITE_GOOGLE_DRIVE_CLIENT_ID)
  );

  return {
    appTitle: cleanString(env.VITE_APP_TITLE) || DEFAULT_APP_TITLE,
    apiBaseUrl: normalizeApiBase(env.VITE_API_BASE_URL || DEFAULT_API_BASE),
    googleDriveClientId: cleanString(env.VITE_GOOGLE_DRIVE_CLIENT_ID) || '',
    configSource: hasEnvOverride ? 'env' : 'default',
  };
}

async function fetchRuntimeJsonConfig(): Promise<RuntimeAppConfig | null> {
  if (typeof window === 'undefined' || typeof fetch !== 'function') {
    return null;
  }

  try {
    const base = import.meta.env.BASE_URL || '/';
    const configUrl = `${base.endsWith('/') ? base : `${base}/`}config.json`;
    const response = await fetch(configUrl, { cache: 'no-store' });
    if (!response.ok) return null;

    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('application/json') && !contentType.includes('text/plain')) {
      return null;
    }

    const parsed = (await response.json()) as Record<string, unknown>;
    const envFallback = getEnvConfig();

    return {
      appTitle: cleanString(parsed.appTitle) || envFallback.appTitle || DEFAULT_APP_TITLE,
      apiBaseUrl: normalizeApiBase(
        cleanString(parsed.apiBaseUrl) || envFallback.apiBaseUrl || DEFAULT_API_BASE
      ),
      googleDriveClientId:
        cleanString(parsed.googleDriveClientId) || envFallback.googleDriveClientId || '',
      configSource: 'runtime_json',
    };
  } catch {
    return null;
  }
}

export async function loadRuntimeConfig(): Promise<RuntimeAppConfig> {
  const runtimeJson = await fetchRuntimeJsonConfig();
  if (runtimeJson) {
    activeRuntimeConfig = runtimeJson;
    return runtimeJson;
  }

  const envConfig = getEnvConfig();
  activeRuntimeConfig = envConfig;
  return envConfig;
}

export function getRuntimeConfig(): RuntimeAppConfig {
  if (activeRuntimeConfig) return activeRuntimeConfig;
  return getEnvConfig();
}

export function getApiBaseUrl(): string {
  return normalizeApiBase(getRuntimeConfig().apiBaseUrl || DEFAULT_API_BASE);
}

export function getGoogleDriveClientId(): string {
  return (getRuntimeConfig().googleDriveClientId || '').trim();
}
