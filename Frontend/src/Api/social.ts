import client from './client';

export interface FriendResponse {
  id: number;
  user_id: number;
  friend_id: number;
  status: string;
  other_user_id: number;
  username: string | null;
}

export interface UserSearchResponse {
    id: number;
    username: string | null;
  }

export const getFriends = () =>
    client.get<FriendResponse[]>('/friends');

export const getPendingFriendRequests = () =>
    client.get<FriendResponse[]>('/friends/pending');

export const searchUsers = (query: string) =>
    client.get<UserSearchResponse[]>('/friends/search', {
      params: { query },
    });

export const sendFriendRequest = (friendId: number) =>
    client.post<{ invitations_sent: boolean }>(`/friends/request/${friendId}`);

export const acceptFriendRequest = (friendId: number) =>
    client.patch<{ request_accepted: boolean }>(`/friends/accept/${friendId}`);

export const declineFriendRequest = (friendId: number) =>
    client.patch<{ request_declined: boolean }>(`/friends/decline/${friendId}`);

export const removeFriend = (friendId: number) =>
    client.delete<{ friend_removed: boolean }>(`/friends/remove/${friendId}`);

export const inviteFriendToGame = (friendId: number) =>
    client.post(`/friends/invite/${friendId}`);