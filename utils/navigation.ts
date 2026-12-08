import { router } from 'expo-router';

/**
 * Replaces the entire navigation stack with a root route so previous auth/onboarding screens
 * (like /welcome or /login) are cleared and pressing Back from Home never pops back into login.
 */
export function replaceRoot(target: string) {
  try {
    if (typeof (router as any).canDismiss === 'function' && (router as any).canDismiss()) {
      (router as any).dismissAll();
    }
  } catch (_) {}

  try {
    router.replace(target as any);
  } catch (err) {
    console.warn('[replaceRoot] Navigation error:', err);
  }
}

/**
 * Safely navigates backwards in the navigation stack.
 * If there is no previous screen to go back to (e.g., accessed via tab, direct link, or replace),
 * it safely redirects to the specified fallback route (defaults to '/(tabs)').
 * Prevents "The action 'GO_BACK' was not handled by any navigator" crashes and ErrorBoundary triggers.
 */
export function safeBack(fallback: string = '/(tabs)') {
  try {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace(fallback as any);
    }
  } catch (err) {
    console.warn('[safeBack] Navigation error, using fallback replace:', err);
    try {
      router.replace(fallback as any);
    } catch (_) {}
  }
}
