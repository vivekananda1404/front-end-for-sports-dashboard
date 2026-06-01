import { useCallback, useEffect, useRef, useState } from "react";
import { fetchMatchCommentary, fetchMatches } from "../services/api";
import { useWebSocket } from "./useWebSocket";

export const useMatchData = () => {
  const [matches, setMatches] = useState<any>([]);
  const [isLoading, setIsLoading] = useState<any>(true);
  const [error, setError] = useState<any>(null);

  const [commentary, setCommentary] = useState<any>([]);
  const [isCommentaryLoading, setIsCommentaryLoading] = useState<any>(false);

  const [activeMatchId, setActiveMatchId] = useState<any>(null);
  const [wsError, setWsError] = useState<any>(null);

  const latestMatchIdRef = useRef(null);
  const hasLoadedRef = useRef(false);

  /**
   * =========================
   * WebSocket message handler
   * =========================
   */
  const handleWSMessage = useCallback((msg:any) => {
    switch (msg.type) {
      case "score_update":
        setMatches((prev:any) =>prev.map((m:any) =>
            String(m.id) === String(msg.matchId)
              ? {...m,
                  homeScore: msg.data.homeScore,
                  awayScore: msg.data.awayScore,
                }
              : m
          )
        );
        break;

      case "commentary":
        if (latestMatchIdRef.current !== msg.data.matchId) return;

        setCommentary((prev:any) => [
          {
            ...msg.data,
            createdAt: msg.data.createdAt || new Date().toISOString(),
          },
          ...prev,
        ]);
        break;

      case "error":
        setWsError(msg.message || "WebSocket error");
        break;

      case "score_update":
        console.log("Received message with live score update:", msg);
        break;

      default:
        break;
    }
  }, []);

  const { status, subscribeMatch, unsubscribeMatch } =
    useWebSocket(handleWSMessage);

  /**
   * =========================
   * Load matches (polling)
   * =========================
   */
  const loadMatches = useCallback(async () => {
    try {
      if (!hasLoadedRef.current) setIsLoading(true);

      setError(null);

      const data = await fetchMatches(100);
      const nextMatches = data?.data || [];

      setMatches(nextMatches);
    } catch (err:unknown) 
    { const message = err instanceof Error ? err.message : "Failed to load messages";
      setError(message);
    } finally {
      setIsLoading(false);
      hasLoadedRef.current = true;
    }
  }, []);

  /**
   * =========================
   * Initial load + polling
   * =========================
   */
  useEffect(() => {
    loadMatches();
  }, [loadMatches]);

 

  /**
   * =========================
   * Track active match safely
   * =========================
   */
  useEffect(() => {
    latestMatchIdRef.current = activeMatchId;
  }, [activeMatchId]);

  /**
   * =========================
   * Watch match
   * =========================
   */
  const watchMatch = useCallback(
    async (id:any) => {
      setActiveMatchId(id);
      latestMatchIdRef.current = id;

      setCommentary([]);
      setIsCommentaryLoading(true);
      setWsError(null);

      subscribeMatch(id);

      try {
        const data = await fetchMatchCommentary(id);

        if (latestMatchIdRef.current === id) {
          setCommentary(data?.data || []);
        }
      } catch {
        if (latestMatchIdRef.current === id) {
          setCommentary([]);
        }
      } finally {
        if (latestMatchIdRef.current === id) {
          setIsCommentaryLoading(false);
        }
      }
    },
    [subscribeMatch]
  );

  /**
   * =========================
   * Unwatch match
   * =========================
   */
  const unwatchMatch = useCallback(
    (id:any) => {
      unsubscribeMatch(id);

      if (activeMatchId === id) {
        setActiveMatchId(null);
        setCommentary([]);
        setIsCommentaryLoading(false);
      }
    },
    [activeMatchId, unsubscribeMatch]
  );

  /**
   * =========================
   * Cleanup safety
   * =========================
   */
  useEffect(() => {
    return () => {
      setCommentary([]);
      setActiveMatchId(null);
    };
  }, []);

  /**
   * =========================
   * Public API
   * =========================
   */
  return {
    matches,
    isLoading,
    error,

    commentary,
    isCommentaryLoading,

    wsError,
    status,

    activeMatchId,

    watchMatch,
    unwatchMatch,

    reloadMatches: loadMatches,
  };
};