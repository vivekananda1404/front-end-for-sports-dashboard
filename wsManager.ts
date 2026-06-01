import type { WSMessage } from "./types";

// Provide minimal ImportMeta typing for Vite env to satisfy TypeScript
declare global {
  interface ImportMetaEnv {
    readonly VITE_WS_URL?: string;
  }

  interface ImportMeta {
    readonly env: ImportMetaEnv;
  }
}

const WS_URL = import.meta.env.VITE_WS_URL ?? "https://websockets-sports-dashboard.onrender.com/";
if (!WS_URL) {
  throw new Error("VITE_WS_URL is not defined in environment variables");
}

console.log("[WS] connecting to:", WS_URL);

type Listener = (msg: WSMessage) => void;

class WSManager {
  private ws: WebSocket | null = null;
  private listeners = new Set<Listener>();

  private reconnectAttempts = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;

  private shouldReconnect = true;
  private isConnecting = false;

  private messageQueue: string[] = [];

  private subscribedMatchIds = new Set<string>();

  connect(url: string) {
    if (this.ws || this.isConnecting) return;

    this.isConnecting = true;

    const socket = new WebSocket(url);
    this.ws = socket;

    socket.onopen = () => {
      this.isConnecting = false;
      this.reconnectAttempts = 0;

      console.log("[WS] connected");

      // flush queued messages
      this.messageQueue.forEach((msg) => socket.send(msg));
      this.messageQueue = [];

      // restore subscriptions (FIXED: ensure number format)
      if (this.subscribedMatchIds.size > 0) {
        this.send({
          type: "subscribe_bulk",
          matchIds: Array.from(this.subscribedMatchIds).map(Number),
        });
      }
    };

    socket.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        this.listeners.forEach((l) => l(data));
      } catch (e) {
        console.error("[WS] bad message", e);
      }
    };

    socket.onerror = (err) => {
      console.warn("[WS] error", err);
    };

    socket.onclose = (event) => {
      this.ws = null;
      this.isConnecting = false;

      console.log("[WS] closed", event.code);

      if (!this.shouldReconnect) return;

      const delay = Math.min(1000 * 2 ** this.reconnectAttempts, 15000);
      this.reconnectAttempts++;

      this.reconnectTimer = setTimeout(() => {
        this.connect(url);
      }, delay);
    };
  }

  send(message: unknown) {
    console.log("[WS] sending:", message);

    const payload = JSON.stringify(message);

    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(payload);
    } else {
      this.messageQueue.push(payload);
    }
  }

  subscribe(matchId: string | number) {
    const id = Number(matchId);

    this.subscribedMatchIds.add(String(id));

    this.send({
      type: "subscribe",
      matchId: id, // FIXED: backend expects integer
    });
  }

  unsubscribe(matchId: string | number) {
    const id = Number(matchId);

    this.subscribedMatchIds.delete(String(id));

    this.send({
      type: "unsubscribe",
      matchId: id, // FIXED: backend expects integer
    });
  }

  onMessage(listener: Listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  disconnect() {
    this.shouldReconnect = false;
    this.reconnectTimer && clearTimeout(this.reconnectTimer);
    this.ws?.close();
    this.ws = null;
  }
}

// singleton
export const wsManager = new WSManager();