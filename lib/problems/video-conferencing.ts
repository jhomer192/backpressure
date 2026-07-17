import type { Problem } from "./types";

export const videoConferencing: Problem = {
  id: "video-conferencing",
  title: "Design Zoom (video conferencing)",
  blurb:
    "Route real-time audio/video among N participants when bandwidth is finite and the wrong topology makes the Nth person impossible.",
  prompt:
    "Design a video conferencing system like Zoom. Multiple people join a meeting and see and hear each other in real time — sub-second latency, so a conversation feels natural. Meetings range from a 1:1 call up to a few hundred participants, on networks that are unreliable: laptops on flaky wifi, phones on cellular, people in different countries. It should also support recording the meeting. Walk me through how the audio and video actually get from each participant to everyone else, and why you route it the way you do.",
  requirements: [
    "Real-time bidirectional audio and video among all participants with conversational (sub-second) latency",
    "Scale a single meeting from 2 participants up to hundreds",
    "Tolerate bad networks — jitter, packet loss, variable bandwidth — without the whole call falling apart",
    "Support recording a meeting for later playback",
    "The hard part: media is high-bitrate and continuous, so how you route it between N participants determines whether the system works at all — the naive topology collapses well before hundreds",
  ],
  scale:
    "Meetings from 2 to ~500 participants; each video stream is hundreds of kbps to a few Mbps; end-to-end latency budget under ~200–400ms for natural conversation; participants spread across regions and network conditions",
  referenceArchitecture:
    "The control plane (signaling) handles join/leave, authentication, and negotiating each participant's connection — codecs, encryption keys, and ICE candidates for NAT traversal, with STUN to discover public addresses and TURN relays for peers that can't connect directly. The data plane carries the media itself over UDP-based real-time transport (RTP/SRTP via WebRTC) because retransmitting late audio is worse than dropping it. The central design choice is topology. Full mesh (every peer sends its stream to every other) needs each client to upload N-1 copies — fine for 1:1 or tiny groups, but a participant's uplink dies around a handful of people. An MCU (multipoint control unit) decodes all streams server-side, composites them into one, and re-encodes a single stream per participant — cheap on the client and network but enormously expensive in server CPU and it adds transcode latency. An SFU (selective forwarding unit) is the usual answer at scale: each client uploads one stream to the server, and the server selectively forwards the relevant streams to each other participant without decoding — client uploads stay at one stream, the server does routing not transcoding, and combined with simulcast (each client sends several quality layers) or SVC the SFU forwards a layer matched to each receiver's bandwidth and current view. To survive bad networks the endpoints use jitter buffers to absorb timing variance, forward error correction and packet loss concealment, congestion control that adapts the send bitrate, and the SFU can drop to a lower simulcast layer for a struggling receiver without hurting others. Capacity: a 500-person meeting is impossible in mesh (500×499 streams) and painful in an MCU (decode+composite+encode 500 streams), but an SFU forwards on the order of N inbound and selectively fans out — and at large N you don't send everyone's video anyway, only the active speaker(s) plus thumbnails, which bounds fan-out. Recording is a server-side participant: either the SFU/MCU composites and encodes to storage, or streams are captured and mixed out of band. Equally valid: cascaded/geo-distributed SFUs so participants connect to a nearby edge and SFUs relay between regions to cut latency; MCU for constrained clients (dial-in, low-power devices); hybrid mesh-for-tiny, SFU-for-large. What matters is knowing why each topology wins in its regime.",
  rubric: [
    {
      key: "topology-tradeoff",
      title: "Media topology & the N-participant tradeoff",
      weight: 35,
      criteria:
        "Reasons explicitly about how media is routed among N participants and why the choice is the crux: names the mesh / server-mix / selective-forward family of options, shows quantitatively why client-side fan-out (each peer sending N-1 copies) breaks first, and picks a topology whose cost scales acceptably to hundreds. A great answer says which topology wins in which regime (1:1 vs small group vs hall) and what the server actually does in each — routes bytes vs decodes-and-re-encodes — and the latency/CPU consequences. An adequate answer picks one topology without justifying it against the others.",
    },
    {
      key: "impairment-handling",
      title: "Real-time network impairment handling",
      weight: 30,
      criteria:
        "Chooses a transport that favors timeliness over reliability (drop-not-retransmit for live media) and defends the call against jitter, packet loss, and variable bandwidth by mechanism: absorbing timing variance before playout, concealing or recovering lost packets, and adapting the sent quality to available bandwidth so one bad network degrades one participant, not the meeting. A strong answer ties this to the topology — e.g. sending multiple quality layers so the router can hand each receiver a stream it can actually sustain — rather than assuming uniform good networks.",
    },
    {
      key: "signaling-scale",
      title: "Signaling, connectivity & scaling",
      weight: 20,
      criteria:
        "Separates the control plane (join/leave, negotiation, keys) from the media data plane, and handles the reality that most participants are behind NAT/firewalls so direct connectivity needs address discovery and a relay fallback for peers that can't connect directly. Addresses scaling the media servers themselves — placing participants on nearby edges and relaying between regions to hold the latency budget — and bounding fan-out at large meetings by only distributing active speakers rather than every stream. A strong answer also treats the start of a scheduled meeting as a load event: hundreds of participants establishing connections and negotiating keys in the same few seconds stresses the signaling and relay tier, not the steady-state media path. Distinguished by geo/latency awareness, not just 'add more servers'.",
    },
    {
      key: "recording",
      title: "Recording & server-side media",
      weight: 15,
      criteria:
        "Recording is handled as a media consumer that composites/mixes the streams and encodes to durable storage, off the interactive path so it doesn't add latency to the live call. The answer reasons about where the mix happens given the chosen topology (an SFU forwards separate streams, so something must combine them) and the resource cost of encoding a recording. Distinguished by not hand-waving 'just save the video' when the live path never produced a single combined stream.",
    },
  ],
  seniorAdditions: [
    "Cascaded, geo-distributed SFUs so each participant hits a nearby edge and inter-region relay is minimized, keeping the sub-400ms budget for a globally distributed meeting",
    "Simulcast/SVC layer selection driven by each receiver's bandwidth and on-screen layout (full res for the pinned speaker, thumbnails for the gallery), plus active-speaker detection to bound what's forwarded",
    "End-to-end encryption of media (not just hop-by-hop) and the tension it creates with server-side recording/transcoding, and how to resolve it",
    "Bandwidth-estimation and congestion-control tuning, dominant-speaker switching, and graceful audio-only fallback when video can't be sustained",
    "Observability for real-time quality: per-participant loss/jitter/RTT telemetry, and automatic mitigation (bitrate drop, relay reroute) when a leg degrades",
  ],
  followUps: [
    "Walk me through the same call at 3 participants and at 300 — does your topology change, and exactly where does the naive one break?",
    "One participant is on terrible cellular. How do you keep their experience bad without making everyone else's bad too?",
    "Why not just use TCP so you never lose a packet?",
    "The meeting is end-to-end encrypted. How do you still produce a recording, and what does that cost you in security?",
    "Two participants are in Tokyo and one server is in Virginia. What's your latency problem and how do you fix it?",
  ],
};
