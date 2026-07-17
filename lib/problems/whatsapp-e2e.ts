import type { Problem } from "./types";

export const whatsappE2e: Problem = {
  id: "whatsapp-e2e",
  title: "Design end-to-end encrypted messaging (WhatsApp)",
  blurb:
    "A server that routes messages it can never read: key exchange, group crypto, and multi-device sync.",
  prompt:
    "Design an end-to-end encrypted messaging system like WhatsApp or Signal. Users send 1:1 and group messages, and the core requirement is that the servers relaying and storing those messages cannot read their contents — only the intended recipients' devices can decrypt them. Users have multiple devices (phone, laptop, tablet) that must all stay in sync and all be able to send and receive. Messages sent to an offline recipient must be delivered when they come back online. Walk me through how you'd build it: how keys are exchanged and messages encrypted, how groups work, how multiple devices stay in sync, and what the server does and does not see.",
  requirements: [
    "1:1 and group messaging where the server cannot read message contents (end-to-end encrypted)",
    "Key exchange / session establishment so two devices that have never talked can derive shared secrets",
    "Multi-device: a user's phone, laptop, and tablet all send/receive and stay in sync",
    "Reliable delivery to offline recipients (store-and-forward of ciphertext), with ordering and acks",
    "Constraint: the server is untrusted for content — it routes and buffers ciphertext and metadata only, never plaintext or private keys",
  ],
  scale:
    "~2B users, ~100B messages/day, users on 2–4 devices each, groups up to ~1000 members, ciphertext-only server storage that is transient (buffered until delivered)",
  referenceArchitecture:
    "Every device generates its own long-lived identity keypair and publishes only PUBLIC keys to the server: an identity key plus a batch of one-time prekeys (a 'prekey bundle'). Private keys never leave the device. To start a session, a sender fetches the recipient device's prekey bundle from the server and runs an asynchronous key-agreement handshake (X3DH-style) to derive a shared secret WITHOUT the recipient being online; ongoing messages use a ratcheting protocol (Double Ratchet) that derives a fresh key per message, giving forward secrecy and post-compromise security. The server only ever sees ciphertext plus routing metadata (who to deliver to, timestamps) — it stores no plaintext and holds no private keys. Multi-device: each DEVICE is its own cryptographic endpoint with its own keys; a message to a user is encrypted separately for each of that user's devices (sender-side fanout to N device sessions), and a user's own devices are treated as additional session peers so a message you send also syncs (encrypted) to your other devices. New-device provisioning bootstraps trust from an existing device (e.g. QR-code key transfer) rather than the server vouching for identity. Groups: at ~1000 members, encrypting per-recipient-device (pairwise) is expensive, so use sender-keys — each sender distributes a symmetric sender-key to the group over pairwise-encrypted channels once, then broadcasts messages encrypted with it (one ciphertext fanned out), rotating the sender-key on membership changes so removed members lose access. Delivery: the server is a store-and-forward relay — it buffers ciphertext for offline devices, delivers on reconnect, orders per-conversation, and drops the ciphertext after acked delivery (transient storage). Delivery/read receipts and typing are themselves encrypted or metadata-only. Trust/verification: safety numbers / key fingerprints let users verify no man-in-the-middle, and key-change warnings surface when a peer's identity key changes. Capacity: 100B msgs/day ≈ ~1M msgs/sec of ciphertext relay — a routing and connection problem, not a storage one, since content is transient and unreadable to the server. Equally valid: server-side encrypted backups where the user holds the key, and different group schemes (pairwise vs sender-key vs tree-based MLS) with explicit trade-offs.",
  rubric: [
    {
      key: "e2e-crypto",
      title: "Encryption & key exchange",
      weight: 35,
      criteria:
        "Private keys never leave devices and the server only ever handles ciphertext plus routing metadata. Session setup uses an asynchronous key agreement from published public prekeys so a sender can message an offline recipient, and per-message key derivation (ratcheting) provides forward secrecy. The candidate is crisp about exactly what the server can and cannot see, and why compromising the server doesn't reveal message contents.",
    },
    {
      key: "multi-device",
      title: "Multi-device sync",
      weight: 25,
      criteria:
        "Each device is its own cryptographic endpoint with its own keys, and a message to a user is delivered/decryptable on all their devices — including syncing a user's own sent messages to their other devices — without the server ever holding a decryptable copy. The candidate handles secure provisioning of a new device (bootstrapping trust from an existing device, not the server) and the fanout cost of per-device encryption.",
    },
    {
      key: "groups",
      title: "Group messaging at scale",
      weight: 20,
      criteria:
        "Group encryption avoids naive per-message pairwise re-encryption to every member's device where it doesn't scale — e.g. a distributed group/sender key so a message is broadcast once — and membership changes rotate keys so removed members can't read future messages and (ideally) added members can't read past ones. The candidate reasons about the cost trade-off between pairwise and group-key schemes.",
    },
    {
      key: "delivery",
      title: "Store-and-forward delivery",
      weight: 20,
      criteria:
        "The server reliably buffers ciphertext for offline devices and delivers on reconnect with per-conversation ordering and acknowledgements, storing content only transiently (dropped after delivery). The candidate handles receipts/ordering as metadata or encrypted signals and keeps the untrusted-server property intact throughout delivery, including that stored data is useless if the server is breached.",
    },
  ],
  seniorAdditions: [
    "Safety-number / key-fingerprint verification and key-change warnings to defend against server-mediated MITM",
    "Post-compromise security and forward secrecy reasoning — why a stolen key doesn't unlock past or all future messages",
    "Sealed-sender / metadata minimization so the server learns as little as possible about who talks to whom",
    "Encrypted, user-key-held backups so history survives device loss without giving the server plaintext",
    "A tree-based group scheme (MLS) for very large groups where sender-keys' membership-change cost gets painful",
  ],
  followUps: [
    "The server is fully compromised and its database leaked — what exactly does the attacker learn?",
    "A user adds a brand-new laptop — how does it start decrypting messages without the server handing over keys?",
    "Someone is removed from a 1000-person group — how do you guarantee they can't read the next message?",
    "How does a sender message a recipient who has been offline for a week and has never talked to them before?",
    "A peer's identity key suddenly changes mid-conversation — what should happen and why does it matter?",
  ],
};
