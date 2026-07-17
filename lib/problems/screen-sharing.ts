import type { Problem } from "./types";

export const screenSharing: Problem = {
  id: "screen-sharing",
  title: "Design real-time screen sharing",
  blurb:
    "One presenter's screen, many watchers, low latency — and the content is mostly static text until suddenly it isn't.",
  prompt:
    "Design the screen-sharing feature of a product like Zoom, Google Meet, or Teams. A presenter shares their screen — a slide deck, an IDE, a video — and everyone else in the meeting sees it live with low delay. Presence should show who's watching and who's presenting, quality should adapt to each viewer's connection, and optionally a viewer can be granted remote control of the presenter's machine. Walk me through capture, encoding, distribution to the participants, and how you keep it responsive.",
  requirements: [
    "Capture a presenter's screen and stream it live to all other participants with low latency",
    "Show presence — who is in the session, who is presenting, who has focus",
    "Adapt quality per viewer to their individual network and device",
    "Optionally allow a participant to take remote control (inject input on the presenter's machine)",
    "The constraint that makes it interesting: screen content is bursty and mixed — long stretches of near-static high-detail text punctuated by sudden full-screen motion (scrolling, video) — so a one-size-fits-all video pipeline is either blurry on text or wasteful on the still frames",
  ],
  scale:
    "Millions of concurrent meetings; typical session small (a handful to low-hundreds of participants) but a long tail of large webinars (thousands+ viewers); sub-second glass-to-glass latency target for interactivity; presenter uplink is often the bottleneck",
  referenceArchitecture:
    "This sits between a video call and a broadcast, and the right architecture depends on session size. The presenter's screen is captured and encoded, but screen content has a different statistical profile than a webcam: mostly static frames with crisp text, occasionally bursts of motion. So the encoder wants content-aware behavior — high detail and low frame rate when the screen is still (or even damage-region/delta updates that only resend changed rectangles), switching to higher frame rate and lower per-frame detail when motion kicks in. Distribution: for small interactive meetings the standard is a Selective Forwarding Unit — the presenter sends one encoded stream up to a media server, which forwards it to each participant, choosing per-viewer what quality to relay (using simulcast/scalable layers) so a viewer on a weak connection gets a lighter stream without forcing the presenter to re-encode. This keeps latency sub-second because there's no segmenting/buffering. For the large-webinar tail, the same low-latency forwarding fabric doesn't scale to thousands cheaply, so you tier it — cascade SFUs, or fall back to a segmented/CDN delivery model for pure viewers, accepting more latency for the non-interactive audience. Presence and signaling ride a separate lightweight real-time channel (session membership, who's presenting, floor control) — this is a state-fan-out problem, not a media one, and should never be coupled to the media path. Remote control is a low-bandwidth, latency-sensitive, and security-critical side channel: viewer input events are sent back to the presenter's agent and injected, gated by an explicit grant, with the presenter able to revoke instantly. Capacity: presenter uplink and the media server's forwarding fan-out dominate; adapting per-viewer quality is what keeps a weak link from degrading everyone. Equally valid variations: SFU vs. MCU (mixing) vs. P2P mesh for tiny calls; simulcast vs. SVC for per-viewer adaptation; delta/damage-region screen capture vs. full-frame video encoding; CDN fallback for large read-only audiences.",
  rubric: [
    {
      key: "content-aware-capture",
      title: "Content-aware capture & encoding",
      weight: 25,
      criteria:
        "The candidate recognizes screen content is bursty and mixed — static high-detail text versus sudden motion — and adapts the capture/encode accordingly rather than treating it as a uniform video feed: trading frame rate for detail when static, and/or sending only changed regions. A great answer explains why a naive fixed webcam-style pipeline is either blurry on text or wasteful on still frames.",
    },
    {
      key: "low-latency-distribution",
      title: "Low-latency distribution & fan-out",
      weight: 30,
      criteria:
        "The live stream reaches every participant with sub-second latency through a forwarding fabric that avoids buffering/segmenting on the interactive path, and per-viewer relaying so one participant is served independently of the others — by any mechanism. Strong answers show that the distribution model must change with session size, tiering or falling back for the large-audience tail rather than pretending one fabric scales from 3 to 3,000.",
    },
    {
      key: "per-viewer-adaptation",
      title: "Per-viewer quality adaptation",
      weight: 20,
      criteria:
        "Each viewer's quality adapts to their own network/device without forcing the presenter to re-encode per viewer or dragging everyone down to the weakest link — via layered/multi-quality streams or equivalent. The candidate reasons about the presenter uplink as a likely bottleneck and what a viewer on a poor connection actually experiences.",
    },
    {
      key: "presence-control",
      title: "Presence, signaling & remote control",
      weight: 25,
      criteria:
        "Presence and signaling are handled as a real-time state-fan-out concern kept off the media path (membership, who's presenting, floor control). Remote control is treated as a distinct low-bandwidth but security-critical channel — explicit grant, instant revocation, input injection gated by authorization. The candidate keeps these concerns separate rather than tangling media and control.",
    },
  ],
  seniorAdditions: [
    "Damage-region / dirty-rectangle capture that only transmits changed parts of the screen, dramatically cutting bandwidth for mostly-static content",
    "Cascaded/tiered media servers plus a CDN fallback for the read-only webinar tail, so the same feature scales from a 3-person call to a 10,000-viewer broadcast",
    "Scalable-video (layered) encoding so the presenter sends once and the server drops layers per viewer, versus the presenter running simulcast encodes",
    "A hardened remote-control path — scoped, time-limited grants, audit of injected input, and instant presenter override — since it's a live foothold on someone's machine",
    "Bandwidth estimation and congestion control per receiver so quality tracks the real link rather than a fixed guess",
  ],
  followUps: [
    "The presenter switches from a static slide to playing a full-screen video. What changes in your pipeline the instant that happens?",
    "One viewer is on terrible hotel wifi. How do you keep their experience bad without making everyone else's bad too?",
    "The meeting grows from 5 people to a 5,000-person webinar. At what point does your distribution model have to change, and to what?",
    "A viewer is granted remote control. Walk me through the security around that — what could go wrong and what stops it?",
    "Where's the bottleneck when a presenter on a weak uplink shares to 200 people — and what do you do about it?",
  ],
};
