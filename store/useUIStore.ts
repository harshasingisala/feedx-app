import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { mmkvStorage } from './storage';

export type NetworkQuality = 'Excellent' | 'Good' | 'Slow' | 'Very Slow' | 'Offline';

interface UIState {
  isOffline: boolean;
  networkQuality: NetworkQuality;
  setNetworkStatus: (isOffline: boolean, quality: NetworkQuality) => void;
  isGlobalLoading: boolean;
  setGlobalLoading: (status: boolean) => void;
  isNavScrolling: boolean;
  notifyNavScroll: () => void;
}

let navScrollTimeout: ReturnType<typeof setTimeout> | null = null;

export const useUIStore = create<UIState>()(
  persist(
    (set, get) => ({
      isOffline: false,
      networkQuality: 'Excellent',
      setNetworkStatus: (isOffline, quality) => set({ isOffline, networkQuality: quality }),
      isGlobalLoading: false,
      setGlobalLoading: (status) => set({ isGlobalLoading: status }),
      isNavScrolling: false,
      notifyNavScroll: () => {
        if (!get().isNavScrolling) {
          set({ isNavScrolling: true });
        }
        if (navScrollTimeout) {
          clearTimeout(navScrollTimeout);
        }
        navScrollTimeout = setTimeout(() => {
          set({ isNavScrolling: false });
          navScrollTimeout = null;
        }, 200);
      },
    }),
    {
      name: 'ui-store',
      storage: createJSONStorage(() => mmkvStorage),
      partialize: (state) => ({ 
        isOffline: state.isOffline, 
        networkQuality: state.networkQuality 
      }),
    }
  )
);
