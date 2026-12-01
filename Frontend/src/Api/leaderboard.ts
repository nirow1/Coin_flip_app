import client from './client';

export interface EarningsEntry {
  user_id: number;
  username: string | null;
  /** Pydantic Decimal often serializes as a string in JSON */
  total_earnings: number | string;
}

export interface StreakEntry {
  user_id: number;
  username: string | null;
  longest_streak: number;
}

export const getEarningsLeaderboard = (friendsOnly = false, limit = 50) =>
  client.get<EarningsEntry[]>('/leaderboard/earnings', {
    params: { friends_only: friendsOnly, limit },
  });

export const getStreakLeaderboard = (friendsOnly = false, limit = 50) =>
  client.get<StreakEntry[]>('/leaderboard/streak', {
    params: { friends_only: friendsOnly, limit },
  });