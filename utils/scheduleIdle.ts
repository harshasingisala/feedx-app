/**
 * Runs deferred non-urgent work on idle (React Native 0.88+ replacement for removed InteractionManager).
 * Returns a cancellable handle with `.cancel()`.
 */
export function scheduleAfterTransition(callback: () => void): { cancel: () => void } {
  const g = globalThis as any;
  if (typeof g.requestIdleCallback === 'function') {
    const idleId = g.requestIdleCallback(() => callback(), { timeout: 120 });
    return {
      cancel: () => {
        if (typeof g.cancelIdleCallback === 'function') {
          g.cancelIdleCallback(idleId);
        }
      },
    };
  }

  const timerId = setTimeout(callback, 16);
  return {
    cancel: () => clearTimeout(timerId),
  };
}
