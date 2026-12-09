interface FetchOptions extends RequestInit {
  timeout?: number;
  retry?: number;
  retryDelay?: number;
}

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export async function fetchWithRetry(url: string, options: FetchOptions = {}): Promise<Response> {
  const {
    timeout = 12000,
    retry = 2,
    retryDelay = 1000,
    ...fetchOptions
  } = options;

  const method = String(fetchOptions.method || 'GET').toUpperCase();
  const isIdempotentMethod = method === 'GET' || method === 'HEAD' || method === 'OPTIONS';
  const isAuthRequest = url.includes('/auth/v1/') || url.includes('/functions/v1/');
  // Never automatically retry non-idempotent mutations or auth/edge-function calls
  const maxRetries = (!isIdempotentMethod || isAuthRequest) ? 0 : retry;

  const executeFetch = async (attempt: number): Promise<Response> => {
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), timeout);

    try {
      const response = await fetch(url, {
        ...fetchOptions,
        signal: controller.signal,
      });
      clearTimeout(id);

      // Never retry 4xx (including 429 rate limits) — surface immediately
      if (response.status === 429) {
        return response;
      }

      // Retry idempotent GET/HEAD requests only on 5xx server errors
      if (!response.ok && response.status >= 500 && attempt < maxRetries) {
        await sleep(retryDelay * Math.pow(2, attempt));
        return executeFetch(attempt + 1);
      }
      return response;
    } catch (error: any) {
      clearTimeout(id);

      const isAbortError = error?.name === 'AbortError';
      if (!isAbortError && attempt < maxRetries) {
        await sleep(retryDelay * Math.pow(2, attempt));
        return executeFetch(attempt + 1);
      }
      throw error;
    }
  };

  return executeFetch(0);
}
