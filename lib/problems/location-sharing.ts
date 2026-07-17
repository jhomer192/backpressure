import type { Problem } from "./types";

export const locationSharing: Problem = {
  id: "location-sharing",
  title: "Design live location sharing (Find My Friends)",
  blurb:
    "Millions of phones dribbling GPS updates, fanned out to friends in near real time, without draining the battery.",
  prompt:
    "Design a live location sharing feature like Find My Friends. A user can share their location with a set of friends; those friends see the user move on a map in near real time. Users are on phones with limited battery and metered data, and they control who can see them and when. Design the pipeline from a device reporting its location to that user's friends seeing the update.",
  requirements: [
    "A device reports its position; the user's friends see it update in near real time",
    "Users grant and revoke per-friend visibility, and can pause or stop sharing entirely",
    "Show a friend's last-known location immediately when you open the map, even if they haven't moved recently",
    "Respect device constraints — don't flatten the battery or burn the data plan",
    "The hard part: reconcile update freshness against battery/bandwidth cost, and fan a moving user's stream out to all their watchers with low delay",
  ],
  scale:
    "Hundreds of millions of users; a typical user shares with tens of friends but some with hundreds; many users are viewing a map at once during peak; location updates could naively arrive every few seconds per active device — that's an enormous sustained write and fanout rate.",
  referenceArchitecture:
    "Devices send location updates over a persistent connection to a stateful gateway/edge tier that terminates the connections and forwards updates inward. Each user's latest position is written to a fast last-known-location store keyed by user (so opening the map is a point read, not a scan), while the update is fanned out to whoever is currently watching that user. Fanout is best done on read/subscribe: when a viewer opens the map, they subscribe to the specific friends on screen, and the system routes those friends' updates to the viewer's connection via a pub/sub layer keyed by subject user — this avoids pushing every user's every move to tens of idle watchers. The central efficiency lever is that update frequency should be adaptive, decided largely on the device: report more often when moving fast or when someone is actively watching, far less (or not at all) when stationary or when no one is looking, and batch/coalesce updates to amortize radio wakeups — the biggest battery cost is waking the cellular radio, so fewer, batched transmissions beat a steady drip. Freshness is thus a product knob: 'near real time' for an actively-watched moving friend, minutes-stale for an idle one, and that's acceptable. Privacy is enforced server-side on the fanout path: a subscription is only honored if the target currently grants the viewer visibility, revocation must drop in-flight delivery promptly, and 'paused' must actually stop reporting. Capacity: naive 3-second reporting from hundreds of millions of devices is tens of millions of writes/sec — clearly the naive approach — which is exactly why adaptive frequency, on-device suppression of no-op updates, and subscribe-time fanout are load-bearing, not optional. Equally valid: a pull/polling model for viewers instead of push (simpler, higher latency), or MQTT-style topic brokering; the last-known store can be an in-memory KV or any low-latency store.",
  rubric: [
    {
      key: "fanout",
      title: "Real-time fanout & delivery",
      weight: 30,
      criteria:
        "A delivery path that gets a moving user's updates to their watchers with low delay, and — critically — spends work only on watchers who are actually looking. The key property is that delivery is scoped to active viewers rather than blindly pushing every move to every friend — whether achieved by subscribe-time fanout, viewer-driven pull, or filtered push. Can reason concretely about how an update is routed from one producer to its current set of consumers and where that routing state lives.",
    },
    {
      key: "efficiency",
      title: "Battery / bandwidth vs. freshness",
      weight: 25,
      criteria:
        "Treats update frequency as the central trade, not a fixed constant: reports adaptively based on motion and whether anyone is actively watching, suppresses redundant updates when stationary, and batches to reduce radio wakeups. Understands that 'freshness' is per-context — an idle friend can be minutes stale — and that a fixed high report rate is what makes the naive design fail.",
    },
    {
      key: "ingest-store",
      title: "Ingest & last-known state",
      weight: 25,
      criteria:
        "A write path that sustains the (post-optimization) update rate and a last-known-location store designed for the dominant access pattern — opening the map is a keyed point read of current positions, returning immediately even if the friend hasn't moved. Reasons about the massive write/fanout volume at this user count and why the store and connection tier must scale horizontally.",
    },
    {
      key: "privacy",
      title: "Privacy & access control",
      weight: 20,
      criteria:
        "Visibility is enforced on the delivery path, not just the UI: per-friend grants are checked before an update is delivered, revocation and 'pause/stop sharing' take effect promptly (including for in-flight or already-subscribed viewers), and a paused user genuinely stops emitting. Treats access control as a correctness and trust property, not an afterthought.",
    },
  ],
  seniorAdditions: [
    "Pushes the frequency decision onto the device using motion/activity signals and a server hint about whether anyone is currently watching, so idle users cost almost nothing",
    "Coalesces and batches updates to minimize cellular radio wakeups, and reasons explicitly about radio state being the dominant battery cost",
    "Handles connection churn and offline devices gracefully — last-known with a staleness/'as of' timestamp, resubscribe on reconnect, and graceful degradation to polling",
    "Makes revocation hard-correct: a removed friend stops receiving updates immediately, with no window where a cached subscription still leaks position",
    "Considers geofencing/ETA-style features and how sharing them changes the fanout and privacy surface",
  ],
  followUps: [
    "A user has 300 watchers and is driving. Where does that fan out, and what stops it from overwhelming a single node?",
    "How often does a stationary phone in someone's pocket report? Walk me through why.",
    "I revoke a friend's access while they're staring at my dot on the map. What exactly stops the next update from reaching them?",
    "Ten million devices reconnect at once after a network blip. What happens to your gateway tier?",
    "When I open the app, how does my friend's dot appear instantly if they haven't moved in an hour?",
  ],
};
