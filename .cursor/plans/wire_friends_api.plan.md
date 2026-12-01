---
name: Wire Friends API
overview: "Mount the Social router, enrich FriendResponse with the other user’s id/username, fill Frontend/src/Api/social.ts, and replace FriendsView mock data with real list/pending/search/request/accept/decline/remove plus Challenge (invite to open game)."
todos:
  - id: mount-router
    content: Include Social router in Backend/main.py
    status: pending
  - id: enrich-friend-response
    content: Add other_user_id + username on FriendResponse; join User in get_friends / get_pending_request (and router mapping)
    status: pending
  - id: api-client
    content: Implement types + wrappers in Frontend/src/Api/social.ts
    status: pending
  - id: wire-friends-view
    content: Replace FriendsView mocks with fetch, pending section, add-friend search, remove, Challenge invite
    status: pending
  - id: verify
    content: Smoke-test /friends routes and Friends UI while authenticated
    status: pending
isProject: false
---

# Connect Friends list (+ Challenge) to Backend

## Decisions (locked)

- **Scope:** friends management **and** Challenge (`POST /friends/invite/{friend_id}`).
- **UI target:** keep layout/styles of [`FriendsView.tsx`](Frontend/src/App/views/FriendsView.tsx); replace mock data and wire buttons.
- **No `FriendsContext`:** fetch and mutate inside the view (same pattern as [`MyGamesView.tsx`](Frontend/src/App/views/MyGamesView.tsx) / leaderboards plan).
- **Display fields:** API has no online/credits/streak — **drop** those columns from the list rows. Show avatar initial + username; actions = Remove + Challenge.
- **Username gap:** extend `FriendResponse` with `other_user_id` + `username` so the client does not need current user id (AuthContext today only stores `email`).
- **Out of scope:** outgoing-sent pending list, block status, game-status polling endpoint, leaderboard stats on friend rows.

## Current state

| Layer | Status |
|---|---|
| Backend model/service/router | Done — [`Backend/Social/`](Backend/Social/) |
| Router mounted in app | **Missing** — [`Backend/main.py`](Backend/main.py) mounts auth, wallet, game, leaderboard only |
| `FriendResponse` | ids + status only — **no username** ([`schemas.py`](Backend/Social/schemas.py)) |
| Frontend API | Empty — [`Frontend/src/Api/social.ts`](Frontend/src/Api/social.ts) |
| UI | Mock list + inert Add Friend / Challenge — [`FriendsView.tsx`](Frontend/src/App/views/FriendsView.tsx) |
| Nav | Already wired — Sidebar `friends` → App renders `FriendsPage` |

Backend surface (auth + CSRF on mutating methods):

| Method | Path | Role |
|---|---|---|
| `GET` | `/friends` | Accepted friendships |
| `GET` | `/friends/pending` | Incoming requests only |
| `GET` | `/friends/search?query=` | Find users (excludes self + any existing Friend row) |
| `POST` | `/friends/request/{friend_id}` | Send request |
| `PATCH` | `/friends/accept/{friend_id}` | Accept (`friend_id` = requester) |
| `PATCH` | `/friends/decline/{friend_id}` | Decline |
| `DELETE` | `/friends/remove/{friend_id}` | Remove accepted friend |
| `POST` | `/friends/invite/{friend_id}` | Challenge — inviter pays $1, seats friend in **current open** game |

```mermaid
sequenceDiagram
  participant UI as FriendsView
  participant Api as Api/social.ts
  participant BE as /friends
  UI->>Api: getFriends / getPending
  Api->>BE: cookie auth
  BE-->>UI: FriendResponse with username
  UI->>Api: searchUsers / sendRequest
  UI->>Api: accept / decline / remove
  UI->>Api: inviteFriend Challenge
  Api->>BE: CSRF + POST invite
```

---

## 1. Mount the Social router

In [`Backend/main.py`](Backend/main.py):

```python
from Backend.Social.router import router as friends_router
# ...
app.include_router(friends_router)  # prefix="/friends" already on router
```

No Alembic migration for this slice (table `FriendsList` already exists).

---

## 2. Enrich `FriendResponse` (backend)

**Why:** list/pending rows are unusable in the UI without a display name; AuthContext has no `user.id` to derive the “other” side of `user_id` / `friend_id`.

### Schema — [`Backend/Social/schemas.py`](Backend/Social/schemas.py)

Extend `FriendResponse`:

```python
class FriendResponse(BaseModel):
    id: int
    user_id: int
    friend_id: int
    status: str
    other_user_id: int
    username: str | None

    model_config = {"from_attributes": True}
```

Keep existing id fields for accept/decline/remove path params.

### Service — [`Backend/Social/service.py`](Backend/Social/service.py)

Change `get_friends` and `get_pending_request` to return rows that include the other user’s username (recommend: query `Friend` + join `User` on the other-side id, or two-step: load friends then `select(User).where(User.id.in_(...))` and map in the service/router).

Concrete mapping rule:

| Endpoint | `other_user_id` | `username` |
|---|---|---|
| `GET /friends` | `friend_id` if `user_id == me` else `user_id` | that user’s `username` |
| `GET /pending` | `user_id` (requester) | requester’s `username` |

### Router — [`Backend/Social/router.py`](Backend/Social/router.py)

Build `FriendResponse(...)` explicitly (or a small helper) so `other_user_id` / `username` are set; plain `model_validate(friend_orm)` alone is not enough unless the ORM objects are annotated.

Do **not** change search (`UserSearchResponse` already has `id` + `username`).

---

## 3. Frontend API client — [`Frontend/src/Api/social.ts`](Frontend/src/Api/social.ts)

Mirror [`Frontend/src/Api/game.ts`](Frontend/src/Api/game.ts) + shared [`client.ts`](Frontend/src/Api/client.ts) (cookies + CSRF on POST/PATCH/DELETE).

Types:

```ts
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
```

Wrappers:

- `getFriends()` → `GET /friends`
- `getPendingFriendRequests()` → `GET /friends/pending`
- `searchUsers(query: string)` → `GET /friends/search?query=`
- `sendFriendRequest(friendId)` → `POST /friends/request/{id}`
- `acceptFriendRequest(friendId)` → `PATCH /friends/accept/{id}`
- `declineFriendRequest(friendId)` → `PATCH /friends/decline/{id}`
- `removeFriend(friendId)` → `DELETE /friends/remove/{id}`
- `inviteFriendToGame(friendId)` → `POST /friends/invite/{id}`

Skip `GET .../game/.../status` for this slice.

---

## 4. Wire [`FriendsView.tsx`](Frontend/src/App/views/FriendsView.tsx)

Keep the gold header, search bar chrome, white list card, and row layout. Replace `friendsData` and inert buttons.

### State

- `friends`, `pending`, `loading`, `error`
- Local filter string for **accepted** list (keep current client-side filter UX)
- Add-friend panel: `addOpen`, `searchQuery`, `searchResults`, `searchBusy`, `actionError` / per-row busy
- Optional: `challengingId` / `removingId` to disable buttons while a mutation runs

### Load

On mount (cancel flag like MyGamesView):

```ts
Promise.all([getFriends(), getPendingFriendRequests()])
```

Map row display:

- `name` = `username ?? \`User ${other_user_id}\``
- `avatar` = first letter of display name (uppercase)
- Action target id = `other_user_id`

### Sections / actions

1. **Pending (incoming)** — above the friends list when `pending.length > 0`: username + Accept / Decline calling accept/decline with requester id (`other_user_id`), then refetch both lists.
2. **Accepted list** — filter by local search; empty / loading / error states.
3. **Remove** — replace or sit beside Challenge; `DELETE /friends/remove/{other_user_id}`, then refetch.
4. **Add Friend** — toggles a small panel/inline results: debounce (~300ms) `searchUsers`; each hit gets **Request** → `POST /friends/request/{id}`; on success clear that hit / refetch (search already excludes related users).
5. **Challenge** — `inviteFriendToGame(other_user_id)`; show API `detail` on failure (no open game, insufficient funds, friend already in game). On success, brief confirmation (toast text or inline message). Inviter is charged $1 by existing backend.

### UI fields to remove from mock rows

- Online/offline status dots and labels
- Credits and best streak columns

Those are not on `FriendResponse`; do not invent parallel fetches for this plan.

---

## 5. Auth / behavior caveats

- All `/friends/*` routes require login; CSRF required on mutations (client already attaches `X-CSRF-Token`).
- Pending is **incoming only** — no “requests you sent” UI.
- Search excludes anyone with any Friend row (pending or accepted) with you.
- Challenge always targets the **current open game** (server-side); UI does not pick a game id.
- Friend invite notifies via existing `NotificationService` — no FriendsView change required for that.

---

## 6. Verify

1. Restart API; confirm `/friends` appears in OpenAPI and `GET /friends` works when logged in.
2. Two users: A searches B → request; B sees pending → accept; both lists update.
3. Decline and remove paths clear the relationship; search can find them again after remove/decline.
4. Challenge with open game + balance → friend seated; failure cases show error string.
5. Friends page: loading/empty/error, no crash when logged out (or after 401 handling).

Optional follow-up (out of scope): Social pytest module; put `id`/`username` on Auth `/me` + AuthContext; online presence.
