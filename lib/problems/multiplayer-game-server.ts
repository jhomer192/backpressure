import type { Problem } from "./types";

export const multiplayerGameServer: Problem = {
  id: "multiplayer-game-server",
  title: "Design an authoritative multiplayer game server",
  blurb:
    "One server holds the true game state, ticking dozens of times a second, reconciling laggy clients and refusing to trust any of them.",
  prompt:
    "Design the server for a fast-paced real-time multiplayer game — think a competitive shooter or battle-royale match with dozens of players in a shared world. The server holds the authoritative game state, advances it on a fixed tick, takes each player's inputs, and streams the updated world back to everyone. It has to feel responsive despite network latency, stay consistent for all players, resist cheating, and serve players across the globe. Walk me through the server's tick loop, how a client's input becomes an authoritative action, and how you keep a laggy or lying client from ruining the game.",
  requirements: [
    "Maintain authoritative game state on the server, advanced on a fixed tick (e.g. 30–60 Hz), fed by player inputs",
    "Feel responsive despite tens of milliseconds of network latency — hits register, movement is smooth, without waiting a full round trip for every action",
    "Keep all players' views consistent with the single authoritative state, resolving conflicts (who shot whom first) deterministically",
    "Resist cheating: the server must not trust client-reported outcomes (position, hits, health, speed)",
    "Shard the world regionally so players connect to a nearby server, and scale to many concurrent matches",
    "The hard part: responsiveness demands the client act before the server confirms, but authority and anti-cheat demand the server have final say — reconciling these without visible rubber-banding is the whole game",
  ],
  scale:
    "Dozens of players per match (up to ~100 in battle royale); tick rate 30–60 Hz; per-player round-trip latency 20–150ms; hundreds of thousands of concurrent matches globally; state updates streamed to every client many times per second",
  referenceArchitecture:
    "Each match runs on a dedicated authoritative server process (allocated per match by a fleet/orchestration layer in the player's region) that owns the one true copy of the game state. It runs a fixed-timestep simulation loop: every tick it gathers the inputs that have arrived from each client (button presses, movement intents — inputs, not outcomes), advances the simulation deterministically by one step, and then serializes the new state and sends it to every client. Clients don't send 'I hit player X' or 'I am at position Y'; they send intents, and the server computes results — this is the anti-cheat foundation, because a client can lie about its inputs but the server validates them against the rules (you can't move faster than max speed, can't shoot through a wall, can't fire faster than the weapon allows), so a manipulated client can't manufacture impossible outcomes. Responsiveness under latency is solved by three coordinated techniques. Client-side prediction: the client applies its own inputs locally immediately (moves the player now) instead of waiting a round trip, then reconciles when the authoritative state arrives — if the server agrees, nothing visible happens; if it disagrees, the client corrects (the source of rubber-banding, minimized by good prediction). Entity interpolation: other players are rendered slightly in the past, smoothly interpolated between received snapshots, so their motion looks smooth despite arriving as discrete updates. Lag compensation: when the server processes a shot, it rewinds the world to the state the shooter actually saw at the moment they fired (accounting for their latency) to decide if the shot connected — so a well-aimed shot on a laggy connection still registers, resolving the 'I clearly hit them on my screen' problem, at the cost of occasionally being shot 'after' you rounded a corner. Bandwidth is managed by sending compact delta snapshots (only what changed since the client's last acknowledged tick) and by area-of-interest / relevancy culling (a player only receives updates about entities near them, not the whole map — critical at 100 players, and also an anti-cheat win because the client literally isn't told about enemies it shouldn't see, defeating wallhacks). The whole thing is sharded by match and region: matchmaking places players and allocates a server in the nearest data center to minimize latency, and each match is independent so scaling is 'run more match processes', orchestrated with autoscaling server fleets. Capacity: at 60 Hz with dozens of players, per-tick compute (physics, hit detection, relevancy) and per-client outbound bandwidth are the pressures; UDP (not TCP) is used because a dropped packet should be superseded by the next snapshot, not head-of-line-blocked by a retransmit — the protocol tolerates loss by design. Equally valid: lockstep/deterministic-input models (send only inputs, every client simulates identically — great for RTS, bandwidth-cheap, but one cheater or desync poisons everyone and latency = slowest player) versus this snapshot/state-authority model (better for fast action, more bandwidth); different tick rates; rollback netcode for fighting games. Non-negotiable: the server is authoritative and never trusts client-reported outcomes, and the prediction/interpolation/lag-comp trio hides latency without surrendering that authority.",
  rubric: [
    {
      key: "authority-anticheat",
      title: "Server authority & cheat resistance",
      weight: 30,
      criteria:
        "The server holds the authoritative state and never trusts client-reported outcomes — clients send inputs/intents and the server computes and validates results against the game rules (bounded speed, line-of-sight, fire rate), so a manipulated client can't fabricate impossible actions. A strong answer connects this directly to anti-cheat (why input-authority defeats a whole class of cheats) and adds relevancy culling as defense against information cheats (not sending a client data about enemies it shouldn't see, defeating wallhacks). An adequate answer says 'server is authoritative' but still has clients report hits/positions, or treats anti-cheat as a bolt-on scanner. The weakest let clients assert outcomes.",
    },
    {
      key: "latency-hiding",
      title: "Latency hiding: prediction, interpolation & lag compensation",
      weight: 30,
      criteria:
        "The core tension — clients must act before the server confirms, yet the server has final say — is reconciled with the standard trio: client-side prediction (act locally, reconcile on authoritative update), entity interpolation (render others slightly in the past for smoothness), and lag compensation (server rewinds to what the shooter saw to adjudicate hits). A strong answer explains what each solves, the visible cost of each (rubber-banding on misprediction; being shot 'behind cover' from lag comp) and how to minimize it. An adequate answer names prediction but is vague on reconciliation or omits lag compensation and can't explain why 'I hit them on my screen' fails without it. This is the dimension that separates someone who's built netcode from someone who's read about it.",
    },
    {
      key: "tick-consistency",
      title: "Tick loop & consistency",
      weight: 22,
      criteria:
        "A sound fixed-timestep simulation loop: gather inputs, advance the authoritative state deterministically by one tick, broadcast the result — with all players' views derived from that single state so conflicts (who fired first) resolve consistently rather than per-client. A strong answer reasons about tick rate as a tradeoff (responsiveness/precision vs compute and bandwidth), handling of inputs that arrive late or out of order, and why determinism/ordering matters. A weak answer has an event-driven free-for-all with no tick discipline or no single ordering authority, so two clients can disagree about outcomes.",
    },
    {
      key: "bandwidth-sharding",
      title: "State sync, bandwidth & regional sharding",
      weight: 18,
      criteria:
        "State is streamed efficiently — delta/snapshot updates rather than full state, area-of-interest culling so a client only hears about nearby entities, and a transport that tolerates loss (a dropped update is superseded by the next, so no head-of-line blocking) rather than a reliable-ordered transport for the hot path. Matches are sharded per-match and per-region with servers allocated near players to minimize latency, and scaling is 'more independent match processes' via a fleet. A weak answer broadcasts full world state to everyone over TCP and has no regional placement or per-match isolation story.",
    },
  ],
  seniorAdditions: [
    "A crisp comparison of authority models — snapshot/state-authority vs deterministic lockstep vs rollback netcode — and which genre each fits and why (RTS lockstep bandwidth win vs its desync/latency fragility; rollback for fighting games)",
    "Reconciliation quality: input buffering, prediction error correction that smooths rather than snaps, and the tradeoff of interpolation delay (more delay = smoother others but you see them further in the past)",
    "Server fleet orchestration: fast per-match allocation, warm capacity for matchmaking spikes, graceful match teardown, and cost of holding idle regional capacity",
    "Deeper anti-cheat: server-side statistical/behavioral detection, protecting against timing/speed hacks the input validation misses, and the arms race with memory-reading clients that relevancy culling only partly blocks",
    "Handling disconnects/reconnects and host migration, plus a demo/replay system (deterministic input log) that doubles as an anti-cheat review and debugging tool",
  ],
  followUps: [
    "A player with 150ms ping lines up a perfect shot and it visibly hits on their screen. Walk me through how (and whether) that hit registers on the server.",
    "A cheater modifies their client to report they're standing still while actually teleporting around. Why does or doesn't that work against your design?",
    "Client-side prediction says the player is at X, the server says Y. What does the player see, and how do you keep it from looking like teleporting?",
    "Would you use TCP or UDP for the state stream, and what specifically goes wrong with the other choice?",
    "You have 100 players on one map. How do you avoid sending every player the entire world 60 times a second — and how does your answer also help against wallhacks?",
  ],
};
