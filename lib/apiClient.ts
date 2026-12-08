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

  const isAuthRequest = url.includes('/auth/v1/');
  const maxRetries = isAuthRequest ? 0 : retry;

  const executeFetch = async (attempt: number): Promise<Response> => {
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), timeout);

    try {
      const response = await fetch(url, {
        ...fetchOptions,
        signal: controller.signal,
      });
      clearTimeout(id);

      // Don't retry on 4xx client errors, retry on 5xx server errors
      if (!response.ok && response.status >= 500 && attempt < maxRetries) {
        await sleep(retryDelay * Math.pow(2, attempt));
        return executeFetch(attempt + 1);
      }
      return response;
    } catch (error: any) {
      clearTimeout(id);

      // Never retry aborted/timed-out requests; otherwise 12s x 3 hangs for ~39s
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
