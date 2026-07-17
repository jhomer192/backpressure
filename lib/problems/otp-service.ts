import type { Problem } from "./types";

export const otpService: Problem = {
  id: "otp-service",
  title: "Design an OTP service",
  blurb:
    "Generate one-time codes, deliver them over SMS/email/app, and verify them — while shutting down brute force and replay.",
  prompt:
    "Design a one-time-password (OTP) service: other systems call it to send a user a short code (over SMS, email, or an app push) and later to verify the code the user typed back. It's used for login, transaction confirmation, and step-up auth, so it has to deliver reliably across channels, verify quickly, and be genuinely hard to brute-force or replay. Design generation, multi-channel delivery, verification, and the rate limiting that keeps it safe.",
  requirements: [
    "Generate a one-time code tied to a user/action and a delivery channel",
    "Deliver the code over multiple channels (SMS, email, app push) with fallback",
    "Verify a submitted code correctly, exactly once, within a validity window",
    "Resist brute-force guessing, replay, and code reuse",
    "Rate-limit both sending (to stop bombing) and verifying (to stop guessing)",
    "Constraint: ~20k OTP sends/sec at peak, short-lived codes, delivery over unreliable third-party providers",
  ],
  scale:
    "~20k sends/sec peak with spikier bursts, codes valid for a few minutes, multiple third-party delivery providers of varying reliability per channel",
  referenceArchitecture:
    "A send request arrives keyed by (user, purpose, channel). The service generates a code from a cryptographically secure random source (not a predictable sequence), stores a hashed form of it — never plaintext — alongside the target identifier, purpose, expiry, and an attempt counter in a fast store with a short TTL so it self-expires. Delivery is decoupled: the code is enqueued to a per-channel delivery pipeline that calls third-party providers (SMS gateway, email provider, push service); because those providers are unreliable, the design supports retries, provider failover, and channel fallback (e.g. SMS fails → try a second SMS provider or fall back to email), with delivery status tracked out of band. Verification looks up the stored record, compares a hash of the submitted code in constant time, and on success atomically marks it consumed so it can't be reused (single-use); on failure it increments the attempt counter and enforces a hard cap, invalidating the code after N wrong tries. Two rate limits matter: send-side limiting per user/number stops OTP-bombing and controls provider cost, and verify-side limiting plus the attempt cap makes online brute force infeasible given a short code and short lifetime. Capacity: the security comes from short code lifetime × low attempt cap, not code length — a 6-digit code is fine if only a few guesses are allowed before lockout within a few minutes. 20k sends/sec is dominated by the delivery fan-out and provider latency, so the store write and code-gen are cheap while the async delivery layer absorbs bursts and provider slowness. Idempotency keys prevent a retried send from minting a second code and confusing verification. Equally valid: TOTP/app-generated codes that need no delivery at all for the app channel, signed stateless codes as an alternative to server-stored ones, and a provider-routing layer that picks the cheapest/most-reliable route per destination.",
  rubric: [
    {
      key: "generation-storage",
      title: "Code generation & storage",
      weight: 20,
      criteria:
        "Codes are unpredictable (drawn from a secure random source, not a guessable sequence) and stored so a leak of the datastore doesn't reveal live codes (hashed, never plaintext), with a short self-expiring lifetime. The candidate reasons that security comes from short validity plus a low attempt cap rather than sheer code length, and ties each code to a specific user/purpose/channel.",
    },
    {
      key: "delivery",
      title: "Multi-channel delivery & reliability",
      weight: 25,
      criteria:
        "Delivery is decoupled from the request path and resilient to unreliable third-party providers: retries, provider failover, and cross-channel fallback, with delivery treated as best-effort-with-tracking rather than assumed to succeed. The candidate reasons about handling provider latency/outages under burst without dropping or duplicating codes, and why sending is async.",
    },
    {
      key: "verification-safety",
      title: "Verification correctness & anti-abuse",
      weight: 35,
      criteria:
        "Verification consumes a code exactly once (no replay/reuse), enforces expiry, and caps attempts so a code is burned after a few wrong guesses — making online brute force infeasible for a short code. The candidate reasons quantitatively about guess probability (code space vs attempt cap vs lifetime), handles the race of concurrent verifies atomically, and avoids leaking timing information.",
    },
    {
      key: "rate-limiting",
      title: "Rate limiting & scale",
      weight: 20,
      criteria:
        "Both directions are limited: send-side to stop OTP-bombing and control provider cost, and verify-side to reinforce the attempt cap, and the design absorbs bursty send volume at the stated scale via the async delivery layer. The candidate distinguishes the two limits' purposes and reasons about idempotency so retried sends don't mint duplicate codes.",
    },
  ],
  seniorAdditions: [
    "Provider routing that picks the cheapest/most-reliable delivery route per destination and shifts away from a degraded provider automatically",
    "TOTP / app-generated codes for the app channel, removing delivery from the loop entirely for those users",
    "OTP-bombing defenses beyond simple rate limits (per-number cooldowns, suspicious-pattern detection, cost circuit-breakers)",
    "Idempotent send semantics and a clear story for the 'user requests a new code before the old expires' case",
    "Deliverability monitoring and alerting per provider/region so a silent SMS outage is caught fast",
  ],
  followUps: [
    "It's a 6-digit code. Isn't that trivially brute-forced? Walk me through exactly why it is or isn't, with numbers.",
    "Two verify requests for the same code arrive at the same instant, one correct. What guarantees the code is consumed exactly once?",
    "An SMS provider starts silently dropping messages during a spike. How does your system notice and keep users able to log in?",
    "An attacker hammers 'send' to bomb a victim's phone. What stops it, and how do you avoid also blocking the legitimate user?",
    "A user requests a second code while the first is still valid. What's the correct behavior on verification for each code?",
  ],
};
