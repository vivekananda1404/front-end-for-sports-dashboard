import { useEffect, useState, useCallback } from "react";
import { wsManager } from "../../wsManager";
import type { WSMessage, ConnectionStatus } from "../../types";

declare global {
  interface ImportMetaEnv {
    readonly VITE_WS_URL ?: string;
  }

  interface ImportMeta {
    readonly env: ImportMetaEnv;
  }
}

const WS_URL = import.meta.env.VITE_WS_URL ?? "https://websockets-sports-dashboard.onrender.com/";
export const useWebSocket = (onMessage: (msg: WSMessage) => void) => {
  const [status, setStatus] = useState<ConnectionStatus>("disconnected");

  useEffect(() => {
    setStatus("connecting");

    wsManager.connect(WS_URL);

    const unsubscribe = wsManager.onMessage((msg) => {
      onMessage(msg);
    });

    setStatus("connected");

    return () => {
      unsubscribe();
    };
  }, [onMessage]);

  const subscribeMatch = useCallback((id: string | number) => {
    wsManager.subscribe(String(id));
  }, []);

  const unsubscribeMatch = useCallback((id: string | number) => {
    wsManager.unsubscribe(String(id));
  }, []);

  const disconnect = useCallback(() => {
    wsManager.disconnect();
    setStatus("disconnected");
  }, []);

  return {
    status,
    subscribeMatch,
    unsubscribeMatch,
    disconnect,
  };
};