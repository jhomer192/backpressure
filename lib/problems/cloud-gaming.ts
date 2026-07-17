import type { Problem } from "./types";

export const cloudGaming: Problem = {
  id: "cloud-gaming",
  title: "Design a cloud gaming service",
  blurb:
    "The game runs in a datacenter and the player's screen is a video stream — every millisecond of the round trip is felt in their thumbs.",
  prompt:
    "Design a cloud gaming service like GeForce NOW, Xbox Cloud Gaming, or Stadia. The game actually executes on a GPU server in your datacenter; the player's device just shows a video stream of the rendered frames and sends back their controller and keyboard input. When someone presses a button, that input has to travel to the server, change the game, be rendered, encoded, and streamed back — and it all has to feel local. Walk me through how a session gets a GPU, how frames get to the player, how input gets back, and how you keep the whole loop tight enough to be playable.",
  requirements: [
    "Allocate a GPU-backed game session to a player on demand and tear it down when they leave",
    "Render and encode frames on the server and stream them to the client continuously",
    "Capture player input on the client and deliver it to the running game with minimal delay",
    "Adapt video quality to the player's fluctuating network without stalling the game",
    "The constraint that makes it hard: this is a closed input→render→encode→network→decode→display loop and the WHOLE round trip must stay inside the human-perceptible budget (tens of ms), so nothing on the path can buffer generously the way ordinary video does",
  ],
  scale:
    "100k+ concurrent sessions at peak, each pinned to a GPU slice; 60fps target means a fresh frame every ~16ms; end-to-end input-to-photon budget on the order of tens of milliseconds; sessions are stateful and 1:1 with hardware, unlike stateless web requests",
  referenceArchitecture:
    "The defining fact is that a session is a stateful, hardware-pinned interactive loop, not a request. A player connects; a session-orchestration/matchmaking layer must place them on a GPU server that is (a) free, (b) has the right game/GPU class, and (c) is geographically close, because propagation delay is a hard floor on the loop and no software trick beats the speed of light — so edge/regional datacenter placement is the first lever. Once placed, the game process runs on the GPU, the framebuffer is captured and encoded by a hardware video encoder (NVENC or similar) into a low-latency codec stream, and pushed over a real-time transport to the client, which decodes and displays. Input flows the other way over the same low-latency channel and is injected into the game as if from a local controller. The transport must be latency-optimized, not throughput-optimized: you want a datagram/real-time channel that drops or skips rather than retransmits-and-stalls, because a late frame is worse than a lost one in an interactive loop — this is why ordinary segmented video (HLS/DASH) is disqualified; its buffering is fatal here. Adaptive bitrate is still needed but the control loop is tight and reactive: on congestion you drop resolution/bitrate immediately rather than buffering. Capacity is dominated by the GPU fleet: sessions are 1:1 with GPU slices, GPUs are expensive and finite, so utilization, fast session setup/teardown, and packing sessions onto hardware are the economic core — an idle allocated GPU is pure loss, and cold-start (boot game, load assets) must be hidden or pre-warmed. Encode/decode adds latency at both ends, so encoder settings trade quality for a lower frame-to-photon time. Equally valid variations: edge datacenters vs. fewer large regions (latency vs. utilization); WebRTC vs. a custom UDP protocol for transport; per-title dedicated VMs vs. containerized multi-tenant GPU slices; pre-warmed pools vs. pure on-demand boot.",
  rubric: [
    {
      key: "interactive-loop-latency",
      title: "The interactive loop & its latency budget",
      weight: 35,
      criteria:
        "The candidate treats the whole input→render→encode→transport→decode→display path as one closed loop with a fixed human-perceptible budget, and reasons about where each slice of the budget goes (propagation, encode, decode, frame pacing). They recognize propagation delay as a hard floor that forces geographic proximity, and that ordinary buffered video delivery is disqualified because its buffering blows the budget. A great answer quantifies the frame cadence and names which stage they'd cut first under pressure.",
    },
    {
      key: "transport-adaptation",
      title: "Low-latency transport & quality adaptation",
      weight: 25,
      criteria:
        "Frames move over a transport that favors freshness over reliability — dropping or skipping late data rather than retransmitting and stalling — by any mechanism, and the candidate can say why a late frame is worse than a dropped one here. Quality adapts reactively to network changes without introducing buffering, and the candidate contrasts this control loop with how throughput-optimized streaming would behave.",
    },
    {
      key: "session-gpu-allocation",
      title: "Session & GPU allocation",
      weight: 25,
      criteria:
        "Sessions are treated as stateful and hardware-pinned: the design places a player on a free, nearby, correctly-provisioned GPU, and handles setup, teardown, and what happens on disconnect. Strong answers confront GPU utilization economics — that an idle allocated GPU is pure loss — and address cold-start/pre-warming so a player isn't waiting on a game to boot.",
    },
    {
      key: "scale-reliability",
      title: "Fleet scale, placement & failure",
      weight: 15,
      criteria:
        "Capacity thinking centered on the finite, expensive GPU fleet: packing sessions onto hardware, regional/edge placement as a latency-vs-utilization tradeoff, and graceful behavior when a server dies mid-session or a region saturates. The candidate names what breaks first at peak and what a player actually experiences when their session's hardware fails.",
    },
  ],
  seniorAdditions: [
    "Pre-warmed pools of booted game instances per popular title to hide cold-start, balanced against the cost of idle GPUs",
    "Encoder tuning and per-frame pacing to shave frame-to-photon time, plus intra-refresh/slice encoding so a lost packet doesn't freeze the picture until the next keyframe",
    "Predictive/speculative input handling or client-side mitigation to mask the unavoidable propagation floor for fast-twitch games",
    "Regional capacity pre-provisioning and matchmaking that trades a few ms of latency for a session that actually starts, versus queueing the player",
    "Graceful degradation under fleet saturation — dropping resolution or refusing new sessions before existing ones brown out",
  ],
  followUps: [
    "A player in a different continent from any datacenter complains it feels laggy. What can you actually do, and what can you never fix?",
    "You quoted an input-to-display number. Break it down — where does each millisecond go between the button press and the pixel?",
    "Why can't you just use the same HLS/DASH pipeline as a video streaming service? What specifically breaks?",
    "Your GPU fleet hits 95% utilization at peak. A new player connects. Walk me through what happens.",
    "The server rendering someone's game crashes mid-match. What do they see, and how do you recover their session?",
  ],
};
