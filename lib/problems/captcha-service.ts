import type { Problem } from "./types";

export const captchaService: Problem = {
  id: "captcha-service",
  title: "Design a CAPTCHA service",
  blurb:
    "Generate challenges bots can't solve but humans can — verify statelessly, resist abuse, and don't lock out real users.",
  prompt:
    "Design a CAPTCHA service like reCAPTCHA or hCaptcha: other sites embed it to tell humans apart from bots before a sensitive action (signup, login, checkout). It issues a challenge, verifies the response, and hands the calling site a signal it can trust. It has to stay hard for automated solvers, easy and accessible for real people, and cheap to verify at very high volume. Design challenge generation, verification, and the abuse-tracking that keeps it honest.",
  requirements: [
    "Issue a challenge to a client and verify the client's response",
    "Give the integrating site a trustworthy human/bot signal it can check server-side",
    "Resist automated solvers, replay, and answer-sharing across clients",
    "Keep false rejects low and remain accessible (including non-visual users)",
    "Track and adapt to abuse signals over time",
    "Constraint: ~100k verifications/sec globally, verification must be fast and hard to forge",
  ],
  scale:
    "~100k verification requests/sec at peak, embedded across many third-party sites worldwide, challenges range from passive risk scoring to interactive puzzles",
  referenceArchitecture:
    "A site embeds a client widget that talks to the CAPTCHA service. On load, the service gathers passive signals (behavioral/interaction telemetry, request fingerprint, IP reputation, history) and computes a risk score; low-risk sessions pass with no visible puzzle, high-risk ones are escalated to an interactive challenge. When a challenge is issued, the service mints a challenge with a server-side-known expected answer, but crucially does not trust the client with anything unforgeable: on solve, the client returns a response plus an opaque token, and the service issues a short-lived, signed, single-use verification token bound to this site and session. The integrating site's backend then calls a verify endpoint (server-to-server) with that token; the service checks the signature, that it hasn't been redeemed before (single-use, so a solved challenge can't be replayed or shared), that it's unexpired, and that it matches the requesting site, and returns pass/fail plus a score. State that must be shared (issued-challenge records, token redemption) lives in a fast distributed store with short TTLs; the signing key lets tokens be verified without a central lookup where possible, while redemption still needs a consulted store to enforce single-use. Abuse tracking runs continuously: solve rates, timing distributions, IP/ASN and fingerprint clustering feed the risk model, and challenge difficulty adapts per-signal so a suspected solver farm gets harder/rate-limited challenges while ordinary users mostly see nothing. Accessibility is first-class: an audio or non-visual alternative for every visual challenge, and the passive-score path means most real users never face a puzzle at all, keeping false-reject rate low. Capacity: 100k verifications/sec is dominated by the token-check path — signature verification is cheap and stateless, redemption/replay checks need a low-latency shared store, and challenge generation is the heavier but rarer path since most sessions pass passively. Equally valid: proof-of-work challenges to raise attacker cost, privacy-preserving attestation tokens, and pushing signature verification to the edge.",
  rubric: [
    {
      key: "challenge-design",
      title: "Challenge generation & difficulty",
      weight: 25,
      criteria:
        "Challenges are hard for automated solvers yet solvable by humans, and difficulty adapts to risk rather than being one-size-fits-all — most legitimate sessions clear with little or no friction while suspicious ones are escalated. The candidate reasons about the arms race (solver farms, ML solvers) and why a static challenge degrades, and treats challenge generation as risk-driven rather than uniform.",
    },
    {
      key: "verification-integrity",
      title: "Verification & anti-forgery",
      weight: 30,
      criteria:
        "The signal handed to the integrating site cannot be forged, replayed, or shared: verification is a server-to-server check of a short-lived, single-use, site-bound token, and a solved challenge can't be redeemed twice or on another site. The candidate identifies exactly what state must be shared to enforce single-use (redemption tracking) versus what can be verified statelessly (signatures), and why trusting the client alone is fatal.",
    },
    {
      key: "abuse-resistance",
      title: "Abuse tracking & bot resistance",
      weight: 25,
      criteria:
        "Abuse is detected and countered continuously — behavioral/reputation/fingerprint signals feed a risk assessment that raises difficulty or rate-limits suspected automation, rather than relying solely on the puzzle. The candidate reasons about clustering attacker traffic, adapting to evolving solvers, and the trade of aggressiveness against false rejects.",
    },
    {
      key: "accessibility-latency",
      title: "Accessibility, false-reject & scale",
      weight: 20,
      criteria:
        "The design keeps real humans from being locked out: a low false-reject rate, a non-visual/accessible alternative for every challenge, and a fast verification path at the stated throughput. The candidate treats accessibility as a requirement not an afterthought, and reasons about which path (passive score vs interactive puzzle) carries most traffic and how that keeps latency and friction low.",
    },
  ],
  seniorAdditions: [
    "Passive/invisible scoring so the majority of real users never see a puzzle, reserving friction for risky sessions",
    "Proof-of-work or cost-imposing challenges to make large-scale automated solving economically painful",
    "Privacy-preserving design (attestation tokens, minimal cross-site tracking) given the service sees traffic across many sites",
    "Feedback loop from integrating sites (did the 'human' later behave like a bot?) to retrain the risk model",
    "Regional and per-site tuning of difficulty and thresholds, with rollback if a change spikes false rejects",
  ],
  followUps: [
    "The integrating site gets a token back. Exactly what stops an attacker from solving one challenge and reusing that token for a thousand signups?",
    "Signature verification is stateless, but single-use enforcement isn't. What state do you actually need, and how does it survive 100k checks a second?",
    "A solver farm passes your visual challenges with cheap human labor. What in your design still makes their attack expensive?",
    "Your risk model starts failing real users during a traffic spike. How do you notice, and what's your escape hatch?",
    "How do you serve a blind user who can't do an image challenge, without opening an easy hole for bots?",
  ],
};
