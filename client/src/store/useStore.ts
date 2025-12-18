import { create } from 'zustand';
import { MessageState, SystemStatus, Metrics, Config } from '../types';

interface AppState {
  // System state
  systemStatus: SystemStatus | null;
  metrics: Metrics | null;
  config: Config | null;
  
  // Messages
  messages: MessageState[];
  selectedMessage: MessageState | null;
  
  // UI state
  loading: boolean;
  error: string | null;
  
  // Actions
  setSystemStatus: (status: SystemStatus) => void;
  setMetrics: (metrics: Metrics) => void;
  setConfig: (config: Config) => void;
  setMessages: (messages: MessageState[]) => void;
  addOrUpdateMessage: (message: MessageState) => void;
  setSelectedMessage: (message: MessageState | null) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
}

export const useStore = create<AppState>((set) => ({
  systemStatus: null,
  metrics: null,
  config: null,
  messages: [],
  selectedMessage: null,
  loading: false,
  error: null,

  setSystemStatus: (status) => set({ systemStatus: status }),
  setMetrics: (metrics) => set({ metrics }),
  setConfig: (config) => set({ config }),
  setMessages: (messages) => set({ messages }),
  addOrUpdateMessage: (message) =>
    set((state) => {
      const existingIndex = state.messages.findIndex((m) => m.messageId === message.messageId);
      if (existingIndex >= 0) {
        const updated = [...state.messages];
        updated[existingIndex] = message;
        return { messages: updated };
      }
      return { messages: [message, ...state.messages] };
    }),
  setSelectedMessage: (message) => set({ selectedMessage: message }),
  setLoading: (loading) => set({ loading }),
  setError: (error) => set({ error }),
}));



