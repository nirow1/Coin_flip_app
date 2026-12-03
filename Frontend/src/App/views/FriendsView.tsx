import { useContext, useEffect, useState } from 'react';
import {
  acceptFriendRequest,
  declineFriendRequest,
  getFriends,
  getPendingFriendRequests,
  inviteFriendToGame,
  removeFriend,
  searchUsers,
  sendFriendRequest,
  type FriendResponse,
  type UserSearchResponse,
} from '../../Api/social';
import { GameContext } from '../../Context/GameContext';

export default function FriendsPage() {
  const { refreshBalance } = useContext(GameContext);
  const [search, setSearch] = useState('');
  const [friends, setFriends] = useState<FriendResponse[]>([]);
  const [pending, setPending] = useState<FriendResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actingId, setActingId] = useState<number | null>(null);
  const [removingId, setRemovingId] = useState<number | null>(null);
  const [challengingId, setChallengingId] = useState<number | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const [addOpen, setAddOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<UserSearchResponse[]>([]);
  const [searchBusy, setSearchBusy] = useState(false);
  const [requestingId, setRequestingId] = useState<number | null>(null);

  const displayName = (f: FriendResponse) =>
    f.username ?? `User ${f.other_user_id}`;

  const filtered = friends.filter((f) =>
    displayName(f).toLowerCase().includes(search.toLowerCase())
  );

  const refreshLists = async () => {
    const [friendsRes, pendingRes] = await Promise.all([
      getFriends(),
      getPendingFriendRequests(),
    ]);
    setFriends(friendsRes.data);
    setPending(pendingRes.data);
  };

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const [friendsRes, pendingRes] = await Promise.all([
          getFriends(),
          getPendingFriendRequests(),
        ]);
        if (!cancelled) {
          setFriends(friendsRes.data);
          setPending(pendingRes.data);
        }
      } catch {
        if (!cancelled) setError('Failed to load friends');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleAccept = async (otherUserId: number) => {
    setActingId(otherUserId);
    setActionError(null);
    setActionSuccess(null);
    try {
      await acceptFriendRequest(otherUserId);
      await refreshLists();
    } catch (err: any) {
      const detail = err.response?.data?.detail;
      setActionError(
        typeof detail === 'string' ? detail : 'Failed to accept request'
      );
    } finally {
      setActingId(null);
    }
  };

  const handleDecline = async (otherUserId: number) => {
    setActingId(otherUserId);
    setActionError(null);
    setActionSuccess(null);
    try {
      await declineFriendRequest(otherUserId);
      await refreshLists();
    } catch (err: any) {
      const detail = err.response?.data?.detail;
      setActionError(
        typeof detail === 'string' ? detail : 'Failed to decline request'
      );
    } finally {
      setActingId(null);
    }
  };

  const handleRemove = async (otherUserId: number) => {
    setRemovingId(otherUserId);
    setActionError(null);
    setActionSuccess(null);
    try {
      await removeFriend(otherUserId);
      await refreshLists();
    } catch (err: any) {
      const detail = err.response?.data?.detail;
      setActionError(
        typeof detail === 'string' ? detail : 'Failed to remove friend'
      );
    } finally {
      setRemovingId(null);
    }
  };

  const handleChallenge = async (otherUserId: number) => {
    setChallengingId(otherUserId);
    setActionError(null);
    setActionSuccess(null);
    try {
      await inviteFriendToGame(otherUserId);
      await refreshBalance();
      setActionSuccess('Challenge sent — friend joined the open game.');
    } catch (err: any) {
      const detail = err.response?.data?.detail;
      setActionError(
        typeof detail === 'string' ? detail : 'Failed to challenge friend'
      );
    } finally {
      setChallengingId(null);
    }
  };

  useEffect(() => {
    if (!addOpen) return;
    const q = searchQuery.trim();
    if (!q) {
      setSearchResults([]);
      setSearchBusy(false);
      return;
    }
    let cancelled = false;
    setSearchBusy(true);
    const timer = window.setTimeout(async () => {
      try {
        const res = await searchUsers(q);
        if (!cancelled) setSearchResults(res.data);
      } catch (err: any) {
        if (!cancelled) {
          const detail = err.response?.data?.detail;
          setActionError(
            typeof detail === 'string' ? detail : 'Search failed'
          );
          setSearchResults([]);
        }
      } finally {
        if (!cancelled) setSearchBusy(false);
      }
    }, 300);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [searchQuery, addOpen]);

  const handleSendRequest = async (userId: number) => {
    setRequestingId(userId);
    setActionError(null);
    setActionSuccess(null);
    try {
      await sendFriendRequest(userId);
      setSearchResults((prev) => prev.filter((u) => u.id !== userId));
      setActionSuccess('Friend request sent.');
    } catch (err: any) {
      const detail = err.response?.data?.detail;
      setActionError(
        typeof detail === 'string' ? detail : 'Failed to send request'
      );
    } finally {
      setRequestingId(null);
    }
  };

  return (
    <div className="p-6 max-w-7xl text-gray-900">
      <h2 className="text-3xl text-[#efbf04] mb-5 font-[Alexandria]">Friends</h2>

      {/* Search bar */}
      <div className="flex gap-3 mb-5">
        <div className="flex-1 relative">
          <svg className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
          </svg>
          <input
            type="text"
            placeholder="Search friends..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-3 bg-white border border-gray-200 rounded-xl text-sm font-[Alexandria] outline-none focus:border-[#efbf04] transition-colors"
          />
        </div>
        <button
          type="button"
          onClick={() => {
            setAddOpen((open) => !open);
            setSearchQuery('');
            setSearchResults([]);
            setSearchBusy(false);
            setActionError(null);
          }}
          className="flex items-center gap-2 px-5 py-3 rounded-xl bg-[#efbf04] hover:bg-[#d4a800] text-white font-bold font-[Alexandria] text-sm shadow-sm transition-all active:scale-[0.98]"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="22" y1="11" x2="16" y2="11"/></svg>
          Add Friend
        </button>
      </div>

      {addOpen && (
        <div className="mb-5 bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="px-5 py-3 border-b border-gray-50">
            <input
              type="text"
              placeholder="Search users by username…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm font-[Alexandria] outline-none focus:border-[#efbf04]"
            />
          </div>
          {searchBusy && (
            <p className="px-5 py-4 text-sm text-gray-300 font-[Alexandria]">
              Searching…
            </p>
          )}
          {!searchBusy && searchQuery.trim() && searchResults.length === 0 && (
            <p className="px-5 py-4 text-sm text-gray-300 font-[Alexandria]">
              No users found
            </p>
          )}
          {!searchBusy && searchResults.length > 0 && (
            <ul>
              {searchResults.map((u, i) => {
                const name = u.username ?? `User ${u.id}`;
                return (
                  <li
                    key={u.id}
                    className={`flex items-center gap-4 px-5 py-3 ${
                      i < searchResults.length - 1 ? 'border-b border-gray-50' : ''
                    }`}
                  >
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-sm text-gray-900 font-[Alexandria]">
                        {name}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={requestingId === u.id}
                      onClick={() => handleSendRequest(u.id)}
                      className="px-4 py-2 rounded-xl bg-[#efbf04] hover:bg-[#d4a800] disabled:opacity-50 text-white font-bold font-[Alexandria] text-xs"
                    >
                      Request
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      {actionError && (
        <p className="mb-4 text-sm text-red-500 font-[Alexandria]">{actionError}</p>
      )}

      {actionSuccess && (
        <p className="mb-4 text-sm text-green-600 font-[Alexandria]">{actionSuccess}</p>
      )}

      {/* Pending incoming requests */}
      {!loading && !error && pending.length > 0 && (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden mb-5">
          <div className="px-5 py-3 border-b border-gray-50">
            <p className="text-xs text-gray-400 font-[Alexandria]">
              {pending.length} pending request{pending.length === 1 ? '' : 's'}
            </p>
          </div>
          <ul>
            {pending.map((f, i) => {
              const name = displayName(f);
              const avatar = name.charAt(0).toUpperCase();
              const busy = actingId === f.other_user_id;
              return (
                <li
                  key={f.id}
                  className={`flex items-center gap-4 px-5 py-4 hover:bg-[#fffdf0] transition-colors ${
                    i < pending.length - 1 ? 'border-b border-gray-50' : ''
                  }`}
                >
                  <div className="shrink-0">
                    <div className="w-10 h-10 rounded-full bg-[#efbf04]/20 flex items-center justify-center font-bold text-[#7a4f00] font-[Alexandria]">
                      {avatar}
                    </div>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-sm text-gray-900 font-[Alexandria]">
                      {name}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleAccept(f.other_user_id)}
                    className="px-4 py-2 rounded-xl bg-[#efbf04] hover:bg-[#d4a800] disabled:opacity-50 text-white font-bold font-[Alexandria] text-xs transition-all shrink-0"
                  >
                    Accept
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleDecline(f.other_user_id)}
                    className="px-4 py-2 rounded-xl border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-50 font-bold font-[Alexandria] text-xs transition-all shrink-0"
                  >
                    Decline
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* Friends list */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-5 py-3 border-b border-gray-50">
          <p className="text-xs text-gray-400 font-[Alexandria]">
            {loading ? '…' : `${filtered.length} friends`}
          </p>
        </div>

        {loading && (
          <p className="px-5 py-8 text-center text-gray-300 text-sm font-[Alexandria]">
            Loading friends…
          </p>
        )}
        {error && (
          <p className="px-5 py-8 text-center text-red-500 text-sm font-[Alexandria]">
            {error}
          </p>
        )}
        {!loading && !error && filtered.length === 0 && (
          <p className="px-5 py-8 text-center text-gray-300 text-sm font-[Alexandria]">
            No friends found
          </p>
        )}
        {!loading && !error && filtered.length > 0 && (
          <ul>
            {filtered.map((f, i) => {
              const name = displayName(f);
              const avatar = name.charAt(0).toUpperCase();
              return (
                <li
                  key={f.id}
                  className={`flex items-center gap-4 px-5 py-4 hover:bg-[#fffdf0] transition-colors ${
                    i < filtered.length - 1 ? 'border-b border-gray-50' : ''
                  }`}
                >
                  <div className="shrink-0">
                    <div className="w-10 h-10 rounded-full bg-[#efbf04]/20 flex items-center justify-center font-bold text-[#7a4f00] font-[Alexandria]">
                      {avatar}
                    </div>
                  </div>

                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-sm text-gray-900 font-[Alexandria]">
                      {name}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={removingId === f.other_user_id}
                    onClick={() => handleRemove(f.other_user_id)}
                    className="px-4 py-2 rounded-xl border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-50 font-bold font-[Alexandria] text-xs transition-all shrink-0"
                  >
                    Remove
                  </button>
                  <button
                    type="button"
                    disabled={challengingId === f.other_user_id}
                    onClick={() => handleChallenge(f.other_user_id)}
                    className="ml-2 px-4 py-2 rounded-xl border border-[#efbf04] text-[#efbf04] hover:bg-[#efbf04] hover:text-white disabled:opacity-50 font-bold font-[Alexandria] text-xs transition-all shrink-0"
                  >
                    Challenge
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
