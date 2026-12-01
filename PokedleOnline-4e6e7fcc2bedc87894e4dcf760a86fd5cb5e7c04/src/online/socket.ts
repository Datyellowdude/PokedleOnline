import { io, type Socket } from 'socket.io-client';

const CLIENT_TOKEN_KEY = 'pokedle:clientToken:v1';
const PLAYER_NAME_KEY = 'pokedle:playerName:v1';

export function getClientToken(): string {
  try {
    let token = sessionStorage.getItem(CLIENT_TOKEN_KEY);
    if (!token) {
      token =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      sessionStorage.setItem(CLIENT_TOKEN_KEY, token);
    }
    return token;
  } catch {
    return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
}

export function loadSavedPlayerName(): string {
  try {
    return localStorage.getItem(PLAYER_NAME_KEY) ?? '';
  } catch {
    return '';
  }
}

export function savePlayerName(name: string): void {
  try {
    localStorage.setItem(PLAYER_NAME_KEY, name);
  } catch {
    // Ignore storage quota errors
  }
}

let socketInstance: Socket | null = null;

export function getOnlineSocket(): Socket {
  if (!socketInstance) {
    const serverUrl = import.meta.env.VITE_SERVER_URL as string | undefined;
    socketInstance = io(serverUrl || undefined, {
      autoConnect: false,
      transports: ['websocket', 'polling'],
    });
  }
  return socketInstance;
}
