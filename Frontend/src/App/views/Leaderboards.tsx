import { useEffect, useState } from 'react';
import {
  getEarningsLeaderboard,
  getStreakLeaderboard,
  type EarningsEntry,
  type StreakEntry,
} from '../../Api/leaderboard';

type CreditsRow = {
  rank: number;
  name: string;
  avatar: string;
  credits: number;
};

type StreakRow = {
  rank: number;
  name: string;
  avatar: string;
  streak: number;
};

function displayName(username: string | null, userId: number): string {
  return username ?? `Player ${userId}`;
}

function mapEarnings(entries: EarningsEntry[]): CreditsRow[] {
  return entries.map((e, i) => {
    const name = displayName(e.username, e.user_id);
    return {
      rank: i + 1,
      name,
      avatar: name.charAt(0).toUpperCase(),
      credits: Number(e.total_earnings),
    };
  });
}

function mapStreaks(entries: StreakEntry[]): StreakRow[] {
  return entries.map((e, i) => {
    const name = displayName(e.username, e.user_id);
    return {
      rank: i + 1,
      name,
      avatar: name.charAt(0).toUpperCase(),
      streak: e.longest_streak,
    };
  });
}

export default function Leaderboards() {
  const [creditsData, setCredits] = useState<CreditsRow[]>([]);
  const [streakData, setStreaks] = useState<StreakRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [friendsOnly, setFriendsOnly] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const [creditsRes, streakRes] = await Promise.all([
          getEarningsLeaderboard(friendsOnly, 50),
          getStreakLeaderboard(friendsOnly, 50),
        ]);
        if (!cancelled) {
          setCredits(mapEarnings(creditsRes.data));
          setStreaks(mapStreaks(streakRes.data));
        }
      } catch {
        if (!cancelled) setError('Failed to load leaderboards');
      } finally {
        if (!cancelled) setLoading(false);
      };
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [friendsOnly]);

  return (
    <div className="p-6 max-w-7xl text-gray-900">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <h2 className="text-3xl text-[#efbf04] font-[Alexandria] m-0">Leaderboards</h2>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setFriendsOnly(false)}
            className={`px-3 py-1.5 text-sm font-[Alexandria] rounded-lg border ${
              !friendsOnly
                ? 'bg-[#efbf04] text-white border-[#efbf04]'
                : 'bg-white text-gray-600 border-gray-200'
            }`}
          >
            Global
          </button>
          <button
            type="button"
            onClick={() => setFriendsOnly(true)}
            className={`px-3 py-1.5 text-sm font-[Alexandria] rounded-lg border ${
              friendsOnly
                ? 'bg-[#efbf04] text-white border-[#efbf04]'
                : 'bg-white text-gray-600 border-gray-200'
            }`}
          >
            Friends
          </button>
        </div>
      </div>
      {loading && (
        <p className="text-sm text-gray-400 font-[Alexandria] mb-4">Loading leaderboards…</p>
      )}
      {error && (
        <p className="text-sm text-red-500 font-[Alexandria] mb-4">{error}</p>
      )}
      <div className="grid grid-cols-2 gap-5">

        {/* Total Credits Won */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-50 flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-[#fff7d6] flex items-center justify-center">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#efbf04" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>
            </div>
            <div>
              <p className="font-bold text-gray-900 font-[Alexandria]">Total Credits Won</p>
              <p className="text-xs text-gray-400 font-[Alexandria]">All time</p>
            </div>
          </div>
          <table className="w-full">
            <thead>
              <tr className="text-xs text-gray-400 font-[Alexandria] border-b border-gray-50">
                <th className="px-5 py-2.5 text-left w-8">#</th>
                <th className="px-2 py-2.5 text-left">Player</th>
                <th className="px-5 py-2.5 text-right">Credits</th>
              </tr>
            </thead>
            <tbody>
              {!loading && !error && creditsData.length === 0 && (
                <tr>
                  <td colSpan={3} className="px-5 py-6 text-sm text-gray-400 font-[Alexandria] text-center">
                    No entries yet
                  </td>
                </tr>
              )}
              {!loading && !error && creditsData.map((p) => (
                <tr key={p.rank} className="border-b border-gray-50 last:border-0 hover:bg-[#fffdf0] transition-colors">
                  <td className={`px-5 py-3 font-bold font-[Alexandria] text-sm ${rankColor(p.rank)}`}>{p.rank}</td>
                  <td className="px-2 py-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-full bg-[#efbf04]/20 flex items-center justify-center text-xs font-bold text-[#7a4f00] font-[Alexandria]">{p.avatar}</div>
                      <span className="text-sm font-[Alexandria] text-gray-800">{p.name}</span>
                    </div>
                  </td>
                  <td className="px-5 py-3 text-right text-sm font-bold font-[Alexandria] text-[#efbf04]">{p.credits.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Longest Streak */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-50 flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-[#fff7d6] flex items-center justify-center">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#efbf04" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>
            </div>
            <div>
              <p className="font-bold text-gray-900 font-[Alexandria]">Longest Win Streak</p>
              <p className="text-xs text-gray-400 font-[Alexandria]">All time</p>
            </div>
          </div>
          <table className="w-full">
            <thead>
              <tr className="text-xs text-gray-400 font-[Alexandria] border-b border-gray-50">
                <th className="px-5 py-2.5 text-left w-8">#</th>
                <th className="px-2 py-2.5 text-left">Player</th>
                <th className="px-5 py-2.5 text-right">Streak</th>
              </tr>
            </thead>
            <tbody>
              {!loading && !error && streakData.length === 0 && (
                <tr>
                  <td colSpan={3} className="px-5 py-6 text-sm text-gray-400 font-[Alexandria] text-center">
                    No entries yet
                  </td>
                </tr>
              )}
              {!loading && !error && streakData.map((p) => (
                <tr key={p.rank} className="border-b border-gray-50 last:border-0 hover:bg-[#fffdf0] transition-colors">
                  <td className={`px-5 py-3 font-bold font-[Alexandria] text-sm ${rankColor(p.rank)}`}>{p.rank}</td>
                  <td className="px-2 py-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-full bg-[#efbf04]/20 flex items-center justify-center text-xs font-bold text-[#7a4f00] font-[Alexandria]">{p.avatar}</div>
                      <span className="text-sm font-[Alexandria] text-gray-800">{p.name}</span>
                    </div>
                  </td>
                  <td className="px-5 py-3 text-right text-sm font-bold font-[Alexandria] text-[#efbf04]">{p.streak} wins</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

      </div>
    </div>
  );
}

const rankColor = (rank: number) => {
  if (rank === 1) return 'text-[#efbf04]';
  if (rank === 2) return 'text-slate-400';
  if (rank === 3) return 'text-amber-700';
  return 'text-gray-400';
};