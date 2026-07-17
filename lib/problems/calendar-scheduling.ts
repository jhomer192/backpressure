import type { Problem } from "./types";

export const calendarScheduling: Problem = {
  id: "calendar-scheduling",
  title: "Design a calendar / scheduling system (like Calendly)",
  blurb:
    "Computing free/busy across calendars and booking a slot that two people can never double-fill — while time itself refuses to cooperate.",
  prompt:
    "Design a scheduling system: users own calendars full of events, they publish their availability, and other people book time with them. Given someone's calendars, the system must show when they're free, let an invitee pick an open slot, and create an event on both sides that invites and notifies everyone. It has to handle recurring events, people in different timezones, and two invitees racing for the last open slot.",
  requirements: [
    "Compute a user's free/busy availability by merging events across all of their calendars",
    "Let an invitee book an open slot; two people must never end up booked into the same slot",
    "Support recurring events (e.g. 'every weekday at 9am until December') and exceptions to a series",
    "Handle timezones and daylight-saving transitions correctly for organizer and invitees",
    "Send invites and collect RSVPs; a decline should free the slot",
  ],
  scale:
    "Hundreds of millions of users, billions of events, calendars with decades of recurring history; availability lookups are far more frequent than bookings, and a popular host may get many concurrent booking attempts for the same slot",
  referenceArchitecture:
    "Store events in a partitioned database keyed by owner/calendar so one user's events are colocated and cheap to scan for a time window. Recurring events are stored as a rule (start, recurrence pattern, until/count) PLUS a small set of override/exception records — never as materialized instances, which would explode storage and make 'edit this one occurrence' and 'edit all future' intractable; instances are expanded on read within the queried window. Store all timestamps in UTC with the originating IANA timezone id (not a fixed offset) so DST is resolved at expansion time; 'wall-clock recurring' events (9am local) must re-resolve the offset per occurrence. Availability is a merge of busy intervals across the user's calendars over a window — computed on demand and cacheable since it's read-heavy, with invalidation on write. Booking is the hard part: it must be atomic against concurrent attempts on the same slot — a conditional/transactional write (unique constraint on host+slot, compare-and-set, or a short-lived hold/lock) so exactly one wins and the loser is told to pick again; a naive read-availability-then-insert double-books. Invites/RSVPs are async: writing the event fans out notifications through a queue, and a decline emits an update that frees the slot. Equally valid: CalDAV-style modeling, an interval tree / segment index for availability, a reservation table with TTL holds instead of a DB unique constraint, or per-host serialized booking through a single-writer partition.",
  rubric: [
    {
      key: "recurrence-timezone",
      title: "Recurrence & timezone modeling",
      weight: 30,
      criteria:
        "Recurring events are stored as a rule (pattern plus until/count) alongside a small set of exception/override records and expanded on read within the queried window — never materialized into one row per occurrence — and the candidate can explain edit-this-one vs edit-all-following and how an unbounded or decades-long series stays cheap. Timezones are stored as a zone identity (a named IANA zone), not a fixed UTC offset, and re-resolved per occurrence, so a 9am-local recurring meeting stays at 9am local across a DST transition and correctly handles the skipped or duplicated wall-clock hour. A weak answer materializes instances or bakes in an offset and silently drifts an hour after a clock change.",
    },
    {
      key: "booking-concurrency",
      title: "Conflict-free booking under concurrency",
      weight: 30,
      criteria:
        "Booking the last open slot is atomic against concurrent attempts through an actual serialization mechanism — a conditional/compare-and-set write, a uniqueness constraint on host+slot, a short-lived hold, or a single-writer-per-host partition — so exactly one racer wins and the candidate can state precisely what the loser experiences (told to pick again) rather than a silent overwrite. The tell of a strong answer is naming why the naive read-availability-then-insert path races and where the race window sits; a weak answer checks availability and inserts as two separate steps and calls it done.",
    },
    {
      key: "availability",
      title: "Availability computation & read path",
      weight: 20,
      criteria:
        "Free/busy is computed by merging overlapping busy intervals across a user's calendars over a bounded window, treated as the hot read path — cached or precomputed with invalidation on write, since availability reads vastly outnumber bookings — and never answered by scanning a user's entire event history. A strong answer keeps recurrence expansion bounded (a horizon or windowed materialization) so a decades-old series doesn't make one lookup expensive, and can extend the interval merge to find a common open slot across many attendees without doing N independent full scans.",
    },
    {
      key: "invites-scale",
      title: "Invites/RSVP & scale",
      weight: 20,
      criteria:
        "Invite fan-out and notifications are off the booking critical path (async) so the booking write stays fast, RSVP state is modeled as one source of truth across both sides of an event — so a decline actually frees the slot and an update/cancellation propagates rather than the organizer's and invitee's copies diverging — and storage is partitioned by owner so a single user's calendar reads stay local at the stated scale. Idempotency on the booking/invite path (a retried request doesn't create two events or two invites) marks a strong answer.",
    },
  ],
  seniorAdditions: [
    "Short-lived reservation holds (TTL) so a slot mid-checkout isn't offered to others, with automatic release if the booking is abandoned",
    "Idempotency keys on booking so a retried/duplicated request doesn't create two events or two invites",
    "A bounded expansion horizon plus a materialized 'next-N-occurrences' cache for hot recurring calendars to keep availability reads fast",
    "Explicit handling of the RFC 5545 / iCalendar edge cases: EXDATE exceptions, RRULE COUNT vs UNTIL, and events that span a DST gap or overlap hour",
    "Cross-calendar consistency: an event's organizer and invitees see a single source of truth, so an update or cancellation propagates rather than diverging",
  ],
  followUps: [
    "A host has 50 open slots and 200 people hit 'book' in the same second across those slots. Walk me through what your booking path does — and where it could still double-book.",
    "Someone edits the 500th occurrence of a daily standup that started in 2015 and has no end date. How is that stored and how do you render April 2027 without touching 4,000 rows?",
    "A recurring meeting is set for 9am New York time. The invitee is in London. Clocks change in the US but not yet in the UK. What time does the invitee see, and how does your model get it right?",
    "Availability is cached and someone accepts a meeting that fills a slot. How stale can another person's free/busy view be, and what breaks if they book against stale data?",
    "How would you support querying free/busy across 20 people at once to find a common open slot without doing 20 full scans?",
  ],
};
