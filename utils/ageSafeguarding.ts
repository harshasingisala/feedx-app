/**
 * FEEDX Mixed-Age & Minor-First Safeguarding Architecture
 *
 * - Supports under-18 (minor) and 18+ (adult) student accounts seamlessly.
 * - Preserves account continuity, academic records, community contributions,
 *   wallet balances, rewards, and learning progress across the 18+ transition.
 * - Strictly separates age classification from institutional roles and admin permissions.
 * - Defaults to minor-first safeguarding when date of birth is missing or unverified.
 */

export type AgeTier = 'minor' | 'adult';

export interface AgeSafeguardingProfile {
  ageYears: number | null;
  ageTier: AgeTier;
  isMinor: boolean;
  requiresGuardianConsent: boolean;
  consentReviewRequiredOnMajority: boolean;
  restrictPeerContactVisibility: boolean;
  allowAcademicParticipation: boolean;
  allowWalletAndRewards: boolean;
  preserveContinuityOnTransition: boolean;
  canElevateRoleFromAge: false;
}

/**
 * Computes whole age in years from an ISO or YYYY-MM-DD / DD-MM-YYYY date string.
 * Returns null if missing or invalid.
 */
export function calculateAgeYears(
  dobInput?: string | Date | null,
  referenceDate: Date = new Date()
): number | null {
  if (!dobInput) return null;

  let dob: Date;
  if (dobInput instanceof Date) {
    dob = dobInput;
  } else {
    const trimmed = String(dobInput).trim();
    if (!trimmed) return null;

    // Support DD-MM-YYYY used in profile-edit as well as ISO YYYY-MM-DD
    const ddmmyyyy = /^(\d{2})-(\d{2})-(\d{4})$/.exec(trimmed);
    if (ddmmyyyy) {
      const [, dd, mm, yyyy] = ddmmyyyy;
      dob = new Date(Date.UTC(Number(yyyy), Number(mm) - 1, Number(dd)));
    } else {
      dob = new Date(trimmed);
    }
  }

  if (Number.isNaN(dob.getTime())) return null;

  const refY = referenceDate.getUTCFullYear();
  const refM = referenceDate.getUTCMonth();
  const refD = referenceDate.getUTCDate();

  const dobY = dob.getUTCFullYear();
  const dobM = dob.getUTCMonth();
  const dobD = dob.getUTCDate();

  let age = refY - dobY;
  if (refM < dobM || (refM === dobM && refD < dobD)) {
    age -= 1;
  }

  if (age < 0 || age > 120) return null;
  return age;
}

/**
 * Resolves the safeguarding profile for a user.
 * Fail-safe default: if DOB is missing/invalid, treat as 'minor' for safeguarding.
 * Never grants administrative or faculty privileges based on age.
 */
export function resolveAgeSafeguarding(
  dobInput?: string | Date | null,
  options?: {
    hasRecordedGuardianConsent?: boolean;
    hasReviewedAdultConsent?: boolean;
    referenceDate?: Date;
  }
): AgeSafeguardingProfile {
  const ageYears = calculateAgeYears(dobInput, options?.referenceDate);
  const isMinor = ageYears === null ? true : ageYears < 18;
  const ageTier: AgeTier = isMinor ? 'minor' : 'adult';

  const requiresGuardianConsent =
    isMinor && !options?.hasRecordedGuardianConsent;

  // When a student reaches 18+, flag guardian consent for transition review
  // if they previously had guardian consent and haven't yet confirmed adult consent.
  const consentReviewRequiredOnMajority =
    !isMinor &&
    Boolean(options?.hasRecordedGuardianConsent) &&
    !options?.hasReviewedAdultConsent;

  return {
    ageYears,
    ageTier,
    isMinor,
    requiresGuardianConsent,
    consentReviewRequiredOnMajority,
    // Minor-first safeguarding: mask personal contact details (phone/email/DOB) in peer views
    restrictPeerContactVisibility: isMinor,
    // Never block legitimate educational participation or continuity
    allowAcademicParticipation: true,
    allowWalletAndRewards: true,
    preserveContinuityOnTransition: true,
    // Invariant: age NEVER grants administrative privileges
    canElevateRoleFromAge: false,
  };
}

/**
 * Masks sensitive contact fields for peer/community views while preserving
 * authorized institutional & self access.
 */
export function redactPeerVisibleUserFields<
  T extends {
    email?: string | null;
    phone?: string | null;
    dob?: string | null;
    date_of_birth?: string | null;
  }
>(record: T, viewerIsSelfOrAuthorizedStaff: boolean, subjectDob?: string | null): T {
  if (viewerIsSelfOrAuthorizedStaff) {
    return record;
  }
  const { isMinor } = resolveAgeSafeguarding(subjectDob ?? record.dob ?? record.date_of_birth);
  if (!isMinor) {
    return {
      ...record,
      dob: null,
      date_of_birth: null,
    };
  }
  return {
    ...record,
    email: null,
    phone: null,
    dob: null,
    date_of_birth: null,
  };
}
