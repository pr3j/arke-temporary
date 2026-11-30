// src/state/toastStore.ts
// Ported from App.tsx's ToastBar + toast() callback (also mirrors
// arke_flutter/lib/widgets/toast.dart) — 3s auto-dismiss, ok vs err.

import { create } from 'zustand';
import uuid from 'react-native-uuid';

export type ToastType = 'ok' | 'err';

export interface ToastMessage {
  id: string;
  message: string;
  type: ToastType;
}

interface ToastState {
  toasts: ToastMessage[];
  show: (message: string, type?: ToastType) => void;
  remove: (id: string) => void;
}

export const useToastStore = create<ToastState>((set, get) => ({
  toasts: [],

  show: (message, type = 'ok') => {
    const toast: ToastMessage = { id: uuid.v4() as string, message, type };
    set((s) => ({ toasts: [...s.toasts, toast] }));
    setTimeout(() => get().remove(toast.id), 3000);
  },

  remove: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));
