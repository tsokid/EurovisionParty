import { create } from 'zustand';
import type { Room, Player, Notification, TabId, QuizAnswer } from '../lib/types';
import { mergeNotification } from '../lib/phaseNotifications';

/** Persisted quiz progress — survives tab switches (in-memory) */
export interface QuizProgress {
  roomId: string;
  playerId: string;
  phase: 'waiting' | 'intro' | 'playing' | 'results' | 'complete';
  roundNumber: number;
  questionIndex: number;
  /** Question IDs for current round — reconstructed into QuizQuestion[] on restore */
  questionIds: number[];
  usedQuestionIds: number[];
  roundAnswers: QuizAnswer[];
  /** Room totals (players.total_points) when this round started, for the
   *  round-end leaderboard reorder. Presentation only. */
  roundStartStandings?: { id: string; total: number }[] | null;
}

interface GameState {
  // --- State ---
  room: Room | null;
  player: Player | null;
  players: Player[];
  notifications: Notification[];
  activeTab: TabId;
  isLoading: boolean;
  error: string | null;
  isReconnecting: boolean;
  /** Plain-text password kept in memory for sharing invites */
  roomPassword: string | null;
  /** Quiz progress — persists across tab switches */
  quizProgress: QuizProgress | null;

  // --- Actions ---
  setRoom: (room: Room | null) => void;
  setPlayer: (player: Player | null) => void;
  setRoomPassword: (password: string | null) => void;
  setPlayers: (players: Player[]) => void;
  updatePlayer: (partial: Partial<Player>) => void;
  addNotification: (notif: Notification) => void;
  markNotificationRead: (id: string) => void;
  setActiveTab: (tab: TabId) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  setIsReconnecting: (v: boolean) => void;
  setQuizProgress: (progress: QuizProgress | null) => void;
  reset: () => void;
}

const initialState = {
  room: null,
  player: null,
  players: [],
  notifications: [],
  activeTab: 'quiz' as TabId,
  isLoading: false,
  error: null,
  isReconnecting: false,
  roomPassword: null,
  quizProgress: null as QuizProgress | null,
};

export const useGameStore = create<GameState>()((set) => ({
  ...initialState,

  setRoom: (room) => set({ room }),

  setPlayer: (player) => set({ player }),

  setRoomPassword: (roomPassword) => set({ roomPassword }),

  setPlayers: (players) =>
    set((state) => {
      // The host role can move to me while I wait in the lobby (112): take
      // is_host for my own row from the live list, so «Ξεκίνα» appears at once.
      const mine = state.player ? players.find((p) => p.id === state.player!.id) : undefined;
      return {
        players: [...players].sort((a, b) => b.total_points - a.total_points),
        ...(mine && state.player && mine.is_host !== state.player.is_host && { player: { ...state.player, is_host: mine.is_host } }),
      };
    }),

  updatePlayer: (partial) =>
    set((state) => ({
      player: state.player ? { ...state.player, ...partial } : null,
    })),

  addNotification: (notif) =>
    set((state) => {
      // Deduplicates, swaps the app's own phase entry for the stored row,
      // caps at 100 (src/lib/phaseNotifications.ts).
      const updated = mergeNotification(state.notifications, notif);
      return updated === state.notifications ? state : { notifications: updated };
    }),

  markNotificationRead: (id) =>
    set((state) => ({
      notifications: state.notifications.map((n) =>
        n.id === id ? { ...n, is_read: true } : n
      ),
    })),

  setActiveTab: (activeTab) => set({ activeTab }),

  setLoading: (isLoading) => set({ isLoading }),

  setError: (error) => set({ error }),

  setIsReconnecting: (isReconnecting) => set({ isReconnecting }),

  setQuizProgress: (quizProgress) => set({ quizProgress }),

  reset: () => set(initialState),
}));
