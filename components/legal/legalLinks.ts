import { Linking } from 'react-native';
import * as WebBrowser from 'expo-web-browser';

export const LEGAL_VERSION = 'v2.0-2026-12';
export const LEGAL_CONSENT_STORAGE_KEY = 'legal_consent_v2_2026_12';
export const LEGACY_TERMS_STORAGE_KEY = 'terms_accepted_v1';
export const ACCOUNT_DELETION_STATUS_KEY = 'account_deletion_request_status';

export const LEGAL_URLS = {
  privacyPolicy: 'https://www.feedxpolytechnic.com/privacy-policy',
  termsAndConditions: 'https://www.feedxpolytechnic.com/terms-and-conditions',
  communityGuidelines: 'https://www.feedxpolytechnic.com/community-guidelines',
  childSafety: 'https://www.feedxpolytechnic.com/child-safety',
  accountDeletion: 'https://www.feedxpolytechnic.com/account-deletion',
} as const;

export interface LegalConsentRecord {
  version: string;
  acceptedAt: string;
  termsAccepted: boolean;
  privacyAcknowledged: boolean;
  optionalAnalytics: boolean;
  optionalCareerUpdates: boolean;
}

/**
 * Opens an official FEEDX legal or safety page in an in-app browser,
 * falling back to the system browser if WebBrowser is unavailable.
 */
export async function openLegalUrl(url: string): Promise<void> {
  try {
    await WebBrowser.openBrowserAsync(url, {
      presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET,
      enableBarCollapsing: true,
    });
  } catch {
    try {
      await Linking.openURL(url);
    } catch (err) {
      console.warn('[LegalLinks] Failed to open URL:', url, err);
    }
  }
}
