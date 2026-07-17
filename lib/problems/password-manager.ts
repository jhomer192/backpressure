import type { Problem } from "./types";

export const passwordManager: Problem = {
  id: "password-manager",
  title: "Design a password manager",
  blurb:
    "A zero-knowledge vault the server can never read — client-side crypto, cross-device sync, and sharing without leaking keys.",
  prompt:
    "Design a password manager like 1Password or Bitwarden: users store secrets (passwords, notes, cards) in a vault that syncs across their devices and can be shared with other people. The central promise is zero-knowledge — even if the server and its database are fully compromised, the attacker learns nothing usable about the secrets. Design the encryption model, the sync, the sharing, and how it survives a breach.",
  requirements: [
    "Store a user's secrets in a vault that syncs across all their devices",
    "Zero-knowledge: the server never has access to plaintext or the keys to it",
    "Encryption and decryption happen on the client",
    "Let a user securely share specific items with another user",
    "Survive full server/database compromise without exposing secrets",
    "Constraint: millions of users, offline access required, a forgotten master password is unrecoverable by design",
  ],
  scale:
    "Millions of users, many devices each, vaults from tens to thousands of items, sync must work with intermittent connectivity and offline edits",
  referenceArchitecture:
    "Everything sensitive is encrypted on the client before it ever reaches the server. The user's master password never leaves the device; it's run through a slow key-derivation function (with a per-user salt and high work factor) to derive keys locally. A common design: the derived key protects a randomly-generated symmetric vault key, and each vault item is encrypted under that vault key — so the server stores only ciphertext blobs plus non-secret metadata (item ids, timestamps, versions) it needs to sync. Authentication is separated from encryption so proving 'I'm this user' to the server doesn't hand the server the decryption key (e.g. an augmented PAKE, or an auth hash distinct from the encryption key). Sync: the server is a dumb encrypted-blob store with per-item versioning; clients push/pull ciphertext, and conflicts from offline edits are resolved on the client (last-writer-wins per item or a merge) since the server can't read contents to merge them. Offline access works because the vault is decryptable locally with the master password — no server round-trip needed to read secrets. Sharing uses asymmetric crypto: each user has a public/private keypair (private key itself encrypted under their own key material), and sharing an item means re-encrypting that item's key to the recipient's public key, so the server relays an encrypted key it cannot open. Breach resilience: because the server holds only ciphertext, salts, and auth verifiers, a full dump yields data whose only attack is offline brute force of each user's master password — which the slow KDF and a strong master password make infeasible; there's no server-side secret whose theft unlocks everyone. The flip side, stated explicitly, is that a forgotten master password is unrecoverable (optional recovery is an explicit, user-consented escrow/recovery-key mechanism, not a server backdoor). Capacity: the server side is a modest metadata + blob sync service (millions of users is not heavy throughput); the hard parts are all cryptographic correctness and key management, not scale. Equally valid: envelope encryption with periodic vault-key rotation, secret-sharing-based account recovery, and a separate device-authorization/attestation flow.",
  rubric: [
    {
      key: "zero-knowledge-model",
      title: "Zero-knowledge encryption model",
      weight: 35,
      criteria:
        "Plaintext and the keys to it exist only on the client — the server holds ciphertext and non-secret metadata, and the candidate can trace exactly why the server can never derive the plaintext. Key derivation from the master password uses a deliberately slow function with per-user salt, and authentication is separated from the encryption key so logging in doesn't reveal the ability to decrypt. The candidate reasons about the key hierarchy (master-derived key wrapping a vault key wrapping items) rather than 'encrypt with the password'.",
    },
    {
      key: "sync",
      title: "Cross-device sync & offline",
      weight: 20,
      criteria:
        "Vaults sync across devices through a store that only ever sees ciphertext, with per-item versioning and client-side conflict resolution — since the server can't read contents to merge them. The candidate handles offline edits and reconciliation, and explains how offline read access works without a server round-trip. They keep sync correctness independent of the server understanding the data.",
    },
    {
      key: "sharing",
      title: "Secure sharing",
      weight: 20,
      criteria:
        "Sharing an item with another user is done so the server relays a key it cannot itself open — typically by re-encrypting the item's key to the recipient's public key. The candidate reasons about establishing/trusting recipient public keys, revoking shared access, and why the server can facilitate sharing without ever being able to decrypt the shared secret.",
    },
    {
      key: "breach-recovery",
      title: "Breach resilience & recovery trade-offs",
      weight: 25,
      criteria:
        "A full server/database compromise yields only ciphertext whose sole attack is offline brute force of each master password — defeated by the slow KDF and a strong master password — with no server-side master secret that unlocks everyone. The candidate confronts the recovery trade-off head-on: a forgotten master password is unrecoverable by design unless an explicit, user-consented recovery mechanism (escrow/recovery key) is added, and that mechanism is not a server backdoor.",
    },
  ],
  seniorAdditions: [
    "Envelope encryption with vault-key rotation, so a suspected compromise can rotate keys without re-encrypting via the server seeing plaintext",
    "Account recovery via secret-sharing or a recovery key, with an honest account of what trust it introduces",
    "Device authorization/attestation so a new device must be approved by an existing one",
    "Defense against a malicious server tampering with ciphertext or metadata (authenticated encryption, signed vault state)",
    "Protecting against weak master passwords (strength enforcement, breach-list checks) since that's the one remaining attack surface",
  ],
  followUps: [
    "The entire database is stolen. Walk me through precisely what the attacker can and cannot do with it.",
    "The server can't read the data, but two devices edited the same item offline. How do you sync and resolve that?",
    "A user shares one login with a coworker. Trace the keys: how does the coworker decrypt it while the server never can?",
    "A user forgets their master password. What are your honest options, and what does each one cost in security?",
    "How do you log a user in — proving who they are to the server — without giving the server anything that could decrypt their vault?",
  ],
};
