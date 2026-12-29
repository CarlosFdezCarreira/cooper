import { signal } from "@preact/signals";
import type {
  AuthSession,
  HomeData,
  LiveChannel,
  PlayerSession,
  RemoteDeviceSession,
  ServerPublicInfo
} from "../types";

const SESSION_KEY = "cooper.session.v1";

function loadStoredSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as AuthSession) : null;
  } catch {
    return null;
  }
}

export type AppView = "home" | "movies" | "series" | "live" | "favorites";

export interface ToastItem {
  id: number;
  message: string;
}

export const sessionSignal = signal<AuthSession | null>(loadStoredSession());
export const serverInfoSignal = signal<ServerPublicInfo | null>(null);
export const activeViewSignal = signal<AppView>("home");
export const homeDataSignal = signal<HomeData | null>(null);
export const homeLoadingSignal = signal<boolean>(false);
export const liveChannelsSignal = signal<LiveChannel[]>([]);
export const searchOpenSignal = signal<boolean>(false);
export const castModalOpenSignal = signal<boolean>(false);
export const castTargetSignal = signal<RemoteDeviceSession | null>(null);
export const detailItemIdSignal = signal<string | null>(null);
export const playerSessionSignal = signal<PlayerSession | null>(null);
export const toastsSignal = signal<ToastItem[]>([]);

let toastCounter = 0;

export function setSession(next: AuthSession | null): void {
  sessionSignal.value = next;
  homeDataSignal.value = null;
  liveChannelsSignal.value = [];
  detailItemIdSignal.value = null;
  playerSessionSignal.value = null;
  castModalOpenSignal.value = false;
  castTargetSignal.value = null;
  try {
    if (next) localStorage.setItem(SESSION_KEY, JSON.stringify(next));
    else localStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore storage errors
  }
}

export function pushToast(message: string): void {
  const id = ++toastCounter;
  toastsSignal.value = [...toastsSignal.value, { id, message }];
  setTimeout(() => {
    toastsSignal.value = toastsSignal.value.filter((t) => t.id !== id);
  }, 3200);
}
