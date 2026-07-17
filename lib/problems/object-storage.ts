import type { Problem } from "./types";

export const objectStorage: Problem = {
  id: "object-storage",
  title: "Design an object store (like S3)",
  blurb:
    "Promise eleven nines of durability over commodity disks that fail constantly, and keep the metadata index honest at a trillion objects.",
  prompt:
    "Design an object storage service like Amazon S3. Clients PUT objects — arbitrary blobs from a few bytes to terabytes — under a key, and later GET them back by that key. The headline promise is durability: once we acknowledge a write, we must essentially never lose that data, on the order of eleven nines. Objects can be huge, so uploads need to handle that, and clients care about what they see immediately after a write. Walk me through how the data is stored durably, how you find an object again, and what consistency you offer.",
  requirements: [
    "PUT an object under a key and GET it back later by that key",
    "Provide extremely high durability (target ~11 nines) so acknowledged data is effectively never lost",
    "Support very large objects, including uploading them in parts",
    "Define the consistency model — what a client sees immediately after a successful write",
    "The constraint that makes it hard: hardware fails constantly at exabyte scale, yet you must guarantee durability AND keep a metadata index over trillions of objects fast",
  ],
  scale:
    "Exabytes of data, trillions of objects, objects from bytes to terabytes, constant background disk/node/rack failures, high request rates across many regions",
  referenceArchitecture:
    "Separate the data plane (the bytes) from the metadata plane (the index), because they have opposite characteristics: the index is many tiny mutable records, the data is few-but-huge immutable blobs. Metadata maps key → object location(s), size, checksum, version; it's a massive distributed key-value/index sharded across many nodes (by key hash or key range) and must itself be replicated and fast — it's the lookup on every request. The data plane stores object bytes across a fleet of storage nodes spread over many failure domains (disks, hosts, racks, and ideally availability zones). Durability comes from redundancy across those domains, and the core choice is replication vs. erasure coding: N-way replication (e.g. 3 copies in 3 zones) is simple and read-fast but 3x storage overhead; erasure coding (e.g. split into k data + m parity fragments, tolerate m losses) gets comparable or better durability at ~1.4x overhead, which at exabyte scale is a colossal cost saving — so large objects are typically erasure-coded. Either way, 11 nines is a math argument: given per-device annual failure rates and how fast you can DETECT and RE-REPLICATE a lost fragment before enough others fail, you compute the durability and pick redundancy accordingly — continuous background scrubbing (checksums to catch bit rot) and fast repair are what actually earn the nines, not the copy count alone. Large uploads use multipart: the client uploads parts independently (parallel, resumable), each part checksummed, and a final 'complete' assembles them and commits the metadata — the object becomes visible atomically on completion. Consistency: modern object stores offer read-after-write consistency for new objects, achieved by making the metadata commit the single authoritative point that flips an object from absent to present (the GET reads the same index the PUT updated). Capacity: the metadata index scaling to trillions of keys and the redundancy overhead on exabytes are the two cost centers. Equally valid alternatives: replication vs. erasure coding (and hybrids — replicate small/hot objects, EC large/cold ones); hash-sharded vs. range-sharded metadata; strong vs. eventual consistency for overwrites/deletes even when new-object reads are strong.",
  rubric: [
    {
      key: "durability",
      title: "Durability strategy & math",
      weight: 35,
      criteria:
        "Data survives constant hardware failure via redundancy spread across independent failure domains, and the candidate treats 11 nines as something you compute — from failure rates, detection, and repair speed — not just assert. A great answer weighs replication vs. erasure coding on the storage-overhead/durability/speed axes and names background scrubbing and fast re-replication as what earns the nines.",
    },
    {
      key: "metadata-index",
      title: "Metadata index at scale",
      weight: 25,
      criteria:
        "The key→location index is a separate, partitioned, replicated plane engineered for trillions of small records on the critical path of every request, distinct from where the bytes live. Strong answers reason about how it's sharded, that it's itself a durability/availability concern, and why co-locating it with the data would be wrong.",
    },
    {
      key: "consistency",
      title: "Consistency model",
      weight: 20,
      criteria:
        "The candidate states a precise consistency model (e.g. read-after-write for new objects) and explains the mechanism that achieves it — typically a single authoritative commit point that flips visibility — rather than hand-waving 'it's consistent.' Great answers distinguish new-object writes from overwrites/deletes, say where eventual consistency remains, and address what two clients concurrently writing the same key are guaranteed (last-writer-wins by commit order, not a torn or blended object).",
    },
    {
      key: "multipart-datapath",
      title: "Multipart upload & data path",
      weight: 20,
      criteria:
        "Very large objects are uploaded in independent, resumable, individually-checked parts and committed so the object appears atomically, and end-to-end integrity (checksums) is verified. Strong answers reason about parallelism, failure/resume of a single part, and integrity across the whole path rather than a single monolithic PUT.",
    },
  ],
  seniorAdditions: [
    "A hybrid redundancy policy — replicate small/hot objects for read speed, erasure-code large/cold objects for cost — chosen per object class",
    "Continuous background scrubbing that reads and re-verifies checksums to catch silent bit rot, plus prioritized repair when a failure domain drops",
    "Cross-region/zone placement and correlated-failure awareness so redundancy survives a whole rack or AZ loss, not just single disks",
    "Lifecycle policies and tiering to colder/cheaper media for infrequently accessed objects, with the durability math re-derived per tier",
    "Handling the metadata hot-key/partition problem — a single bucket or key prefix getting hammered — and versioning/soft-delete so an overwrite or delete is recoverable",
  ],
  followUps: [
    "Defend your '11 nines' with actual reasoning — what makes it eleven and not nine, given disks fail every day?",
    "Why erasure coding over three copies, or vice versa? Show me the storage-overhead-versus-durability tradeoff you're making.",
    "I PUT an object and immediately GET it. What guarantees I see it — and what changes if I'm overwriting an existing key instead?",
    "A whole rack of storage nodes dies. Walk me through what happens to the fragments that were on it and how you avoid data loss.",
    "You have a trillion objects. How is the metadata index partitioned, and what happens when one partition gets far hotter than the rest?",
  ],
};
