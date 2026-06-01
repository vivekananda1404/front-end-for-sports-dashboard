import type { CommentaryResponse, MatchResponse } from "../../types";

// Production-safe API base URL
const API_BASE_URL =
  import.meta.env.VITE_API_URL ||
  "https://websockets-sports-dashboard.onrender.com";

// Optional: WebSocket URL (not used here but kept consistent)
export const WS_URL =
  import.meta.env.VITE_WS_URL ||
  "wss://websockets-sports-dashboard.onrender.com/ws";

/* -------------------------
   FETCH MATCHES
-------------------------- */
export const fetchMatches = async (
  limit = 50
): Promise<MatchResponse> => {
  const response = await fetch(
    `${API_BASE_URL}/matches?limit=${limit}`
  );

  if (!response.ok) {
    throw new Error(`API error: ${response.status} ${response.statusText}`);
  }

  return response.json();
};

/* -------------------------
   FETCH COMMENTARY
-------------------------- */
export const fetchMatchCommentary = async (
  matchId: string | number,
  limit = 100
): Promise<CommentaryResponse> => {
  const response = await fetch(
    `${API_BASE_URL}/matches/${matchId}/commentary?limit=${limit}`
  );

  if (!response.ok) {
    throw new Error(`API error: ${response.status} ${response.statusText}`);
  }

  return response.json();
};