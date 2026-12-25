import { createApiClient } from '@glasfaser/api-client';
import { env } from '@/shared/config/env';
import { currentLocale } from '@/shared/i18n';

/**
 * The app's single HTTP client. Feature `api.ts` files use it; components never call fetch directly.
 * Switching from the mock to the real backend changes only env values, never this file.
 */
export const http = createApiClient({ baseUrl: env.apiBaseUrl, getLocale: currentLocale });

export { ApiError, isApiError } from '@glasfaser/api-client';
