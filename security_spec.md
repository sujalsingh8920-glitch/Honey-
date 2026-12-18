# Security Specification — UNKNOWN AI

## 1. Data Invariants
1. **Strict Ownership**: Every user profile (`/users/{userId}`), conversation (`/users/{userId}/conversations/{conversationId}`), message (`/users/{userId}/conversations/{conversationId}/messages/{messageId}`), and persistent memory record (`/users/{userId}/memories/{memoryId}`) is strictly owned by `request.auth.uid == userId`, with `request.auth.token.email_verified == true`.
2. **Master Gate Relational Integrity**: Every `ChatMessage` must reference an existing parent `Conversation` belonging to `request.auth.uid` (or be created atomically in the same batch using `existsAfter`), and its `conversationId` and `ownerId` fields must match the path variables.
3. **Immutable Fields**: `uid`, `id`, `ownerId`, `conversationId`, and `createdAt` cannot be modified after creation.
4. **Temporal Integrity**: `createdAt` and `updatedAt` must equal `request.time` (server timestamp).
5. **Bounded Payload Sizes**: All IDs match `^[a-zA-Z0-9_\-]+$` (`<= 128` chars), conversation titles `<= 160` chars, message contents `<= 32000` chars, memory keys `<= 80` chars, memory values `<= 500` chars, and strict `keys().hasAll(...)` / `keys().hasOnly(...)` prevent shadow fields.

## 2. The "Dirty Dozen" Adversarial Payloads
1. Unauthenticated read/write to `/users/uid1/conversations/conv1` -> `PERMISSION_DENIED`
2. Unverified email user writing to `/users/uid1` -> `PERMISSION_DENIED`
3. Cross-user read/list/write/delete on `/users/otherUid/conversations` or `/users/otherUid/memories` -> `PERMISSION_DENIED`
4. Identity spoofing: creating a `Conversation` or `MemoryItem` with `ownerId: "victimUid"` under `/users/attackerUid/...` -> `PERMISSION_DENIED`
5. Shadow field injection: adding `isAdmin: true` or `isVerified: true` to `UserProfile`, `Conversation`, or `MemoryItem` -> `PERMISSION_DENIED`
6. Path ID poisoning: using a 200-char or `..` invalid `conversationId` or `memoryId` -> `PERMISSION_DENIED`
7. Client timestamp spoofing: setting `createdAt` to a past/future client timestamp instead of `request.time` -> `PERMISSION_DENIED`
8. Immortal field mutation: changing `ownerId` or `createdAt` during `Conversation` or `MemoryItem` update -> `PERMISSION_DENIED`
9. Oversized payload DoS: submitting a `ChatMessage` with `content` > 32,000 chars or `MemoryItem` with `value` > 500 chars -> `PERMISSION_DENIED`
10. Orphaned message creation: writing a `ChatMessage` under a non-existent `conversationId` -> `PERMISSION_DENIED`
11. Invalid enum poisoning: setting `role: "system"`, `languageMode: "xx"`, or `category: "admin"` -> `PERMISSION_DENIED`
12. Unlisted field update: modifying `messageCount` negatively (`-1`) or mutating fields outside allowed update actions -> `PERMISSION_DENIED`
