import { storage } from '@/store/storage';
import {
  CAREER_ROADMAPS_META,
  DiplomaBranchFilter,
  POLYTECHNIC_CAREER_ROADMAPS,
  POLYTECHNIC_ROADMAP_BY_ID,
} from '@/constants/roadmaps/polytechnicRoadmaps';

export interface ActiveRoadmapSummary {
  id: string;
  title: string;
  percentage: number;
  readiness_score: number;
  completedPhasesCount: number;
  totalPhasesCount: number;
  remainingDays: number;
  currentPhaseTitle: string;
  hasActiveRoadmap: boolean;
}

const KEYS = {
  ACTIVE_SECTOR: 'poly_roadmap_active_sector_id',
  BOOKMARKS: 'poly_roadmap_bookmarks',
  BRANCH_FILTER: 'poly_roadmap_branch_filter',
  LAST_ACTIVITY_DATE: 'poly_roadmap_last_activity_date',
  LAST_USER_ID: 'last_roadmap_user_id',
  STEPS_PREFIX: 'poly_roadmap_steps_',
};

class RoadmapService {
  private listeners = new Set<() => void>();

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notifyListeners() {
    this.listeners.forEach((listener) => {
      try {
        listener();
      } catch { }
    });
  }

  private getTodayDateStr(): string {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  getMeta() {
    return CAREER_ROADMAPS_META;
  }

  getAllSectors() {
    return POLYTECHNIC_CAREER_ROADMAPS;
  }

  getSelectedBranch(): DiplomaBranchFilter | null {
    try {
      const saved = storage.getString(KEYS.BRANCH_FILTER);
      return (saved as DiplomaBranchFilter) || null;
    } catch {
      return null;
    }
  }

  setSelectedBranch(branch: DiplomaBranchFilter) {
    try {
      storage.set(KEYS.BRANCH_FILTER, branch);
      this.notifyListeners();
    } catch { }
  }

  getBookmarkedSectorIds(): string[] {
    try {
      const raw = storage.getString(KEYS.BOOKMARKS);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  isBookmarked(sectorId: string): boolean {
    return this.getBookmarkedSectorIds().includes(sectorId);
  }

  toggleBookmark(sectorId: string): boolean {
    const current = this.getBookmarkedSectorIds();
    const exists = current.includes(sectorId);
    const next = exists ? current.filter((id) => id !== sectorId) : [...current, sectorId];
    try {
      storage.set(KEYS.BOOKMARKS, JSON.stringify(next));
      if (!exists) {
        storage.set(KEYS.ACTIVE_SECTOR, sectorId);
      }
      storage.set(KEYS.LAST_ACTIVITY_DATE, this.getTodayDateStr());
    } catch { }
    this.notifyListeners();
    return !exists;
  }

  setActiveSector(sectorId: string) {
    if (!POLYTECHNIC_ROADMAP_BY_ID[sectorId]) return;
    try {
      storage.set(KEYS.ACTIVE_SECTOR, sectorId);
      this.notifyListeners();
    } catch { }
  }

  getCompletedSteps(sectorId: string): number[] {
    try {
      const raw = storage.getString(`${KEYS.STEPS_PREFIX}${sectorId}`);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  togglePathwayStep(sectorId: string, stepIndex: number): number[] {
    const current = this.getCompletedSteps(sectorId);
    const exists = current.includes(stepIndex);
    const next = exists
      ? current.filter((idx) => idx !== stepIndex)
      : [...current, stepIndex].sort((a, b) => a - b);

    try {
      storage.set(`${KEYS.STEPS_PREFIX}${sectorId}`, JSON.stringify(next));
      storage.set(KEYS.ACTIVE_SECTOR, sectorId);
      if (!exists) {
        storage.set(KEYS.LAST_ACTIVITY_DATE, this.getTodayDateStr());
      }
    } catch { }
    this.notifyListeners();
    return next;
  }

  hasCompletedAnyRoadmapActivityToday(): boolean {
    try {
      return storage.getString(KEYS.LAST_ACTIVITY_DATE) === this.getTodayDateStr();
    } catch {
      return false;
    }
  }

  async fetchProgressFromSupabase(userId: string): Promise<ActiveRoadmapSummary | null> {
    if (!userId) return null;
    try {
      const lastUser = storage.getString(KEYS.LAST_USER_ID);
      if (lastUser && lastUser !== userId) {
        this.clearAllRoadmapProgress();
      }
      storage.set(KEYS.LAST_USER_ID, userId);
    } catch { }
    const summary = this.getActiveRoadmapSummary();
    return summary.hasActiveRoadmap ? summary : null;
  }

  clearAllRoadmapProgress() {
    try {
      storage.remove(KEYS.ACTIVE_SECTOR);
      storage.remove(KEYS.BOOKMARKS);
      storage.remove(KEYS.BRANCH_FILTER);
      storage.remove(KEYS.LAST_ACTIVITY_DATE);
      POLYTECHNIC_CAREER_ROADMAPS.forEach((s) => {
        storage.remove(`${KEYS.STEPS_PREFIX}${s.id}`);
      });
      // Clean legacy developer roadmap keys if present
      storage.remove('last_active_career_id');
      storage.remove('active_roadmap_id');
      storage.remove('roadmap_bookmarks');
    } catch (e) {
      console.warn('[roadmapService] clearAllRoadmapProgress error:', e);
    }
    this.notifyListeners();
  }

  getActiveRoadmapSummary(targetCareerId?: string): ActiveRoadmapSummary {
    try {
      const storedActive = storage.getString(KEYS.ACTIVE_SECTOR);
      const bookmarks = this.getBookmarkedSectorIds();
      const sectorId =
        (targetCareerId && POLYTECHNIC_ROADMAP_BY_ID[targetCareerId] ? targetCareerId : null) ||
        (storedActive && POLYTECHNIC_ROADMAP_BY_ID[storedActive] ? storedActive : null) ||
        (bookmarks[0] && POLYTECHNIC_ROADMAP_BY_ID[bookmarks[0]] ? bookmarks[0] : null);

      if (!sectorId) {
        return {
          id: '',
          title: 'Career Roadmaps',
          percentage: 0,
          readiness_score: 0,
          completedPhasesCount: 0,
          totalPhasesCount: 0,
          remainingDays: 0,
          currentPhaseTitle: '',
          hasActiveRoadmap: false,
        };
      }

      const sector = POLYTECHNIC_ROADMAP_BY_ID[sectorId];
      const completed = this.getCompletedSteps(sector.id);
      const total = sector.pathwaySteps.length;
      const pct = total > 0 ? Math.min(100, Math.round((completed.length / total) * 100)) : 0;
      const hasProgress = completed.length > 0 || bookmarks.includes(sector.id);
      const nextStepIdx = sector.pathwaySteps.findIndex((_, i) => !completed.includes(i));
      const currentStep =
        nextStepIdx >= 0
          ? sector.pathwaySteps[nextStepIdx]
          : sector.pathwaySteps[sector.pathwaySteps.length - 1];

      return {
        id: sector.id,
        title: `${sector.number} ${sector.title}`,
        percentage: pct,
        readiness_score: pct,
        completedPhasesCount: completed.length,
        totalPhasesCount: total,
        remainingDays: 0,
        currentPhaseTitle: currentStep,
        hasActiveRoadmap: hasProgress,
      };
    } catch {
      return {
        id: '',
        title: 'Career Roadmaps',
        percentage: 0,
        readiness_score: 0,
        completedPhasesCount: 0,
        totalPhasesCount: 0,
        remainingDays: 0,
        currentPhaseTitle: '',
        hasActiveRoadmap: false,
      };
    }
  }
}

export const roadmapService = new RoadmapService();
