import type { Problem } from "./types";

export const backupSystem: Problem = {
  id: "backup-system",
  title: "Design a backup system",
  blurb:
    "Incremental, deduplicated backups that restore to any point in time — and that you can actually trust to come back.",
  prompt:
    "Design a backup system for a fleet of machines — think a service that protects laptops and servers, storing their data so it can be restored after loss, corruption, or ransomware. It should back up on a schedule without re-uploading everything each time, let a user restore the state of their data as it was at a chosen moment in the past, keep the stored data encrypted, and be able to prove a backup is actually intact and restorable. Walk me through how a backup is captured and stored, and how a point-in-time restore works.",
  requirements: [
    "Capture backups on a schedule without re-transferring unchanged data — incremental after the first full backup",
    "Deduplicate redundant data so identical content across time and across machines isn't stored twice",
    "Support point-in-time restore: reconstruct a machine's data exactly as it was at any retained snapshot",
    "Encrypt data so the storage provider never sees plaintext, and manage keys so restore is still possible",
    "Verify integrity — detect silent corruption in stored data and confirm a backup is genuinely restorable",
    "The hard part: incrementals and dedup make every snapshot a web of shared references, so retention/deletion must never orphan data a live snapshot still needs",
  ],
  scale:
    "Millions of protected devices, each 100GB–1TB; daily backups with per-machine change rates of a few percent/day; retention spanning years (e.g. daily for 30 days, monthly for a year); petabytes to exabytes of stored data after dedup",
  referenceArchitecture:
    "An agent on each machine splits files into variable-length chunks using content-defined chunking (a rolling hash sets boundaries, so an insertion shifts only the local chunk rather than every downstream boundary). Each chunk is identified by a content hash (e.g. SHA-256) — this is the unit of dedup. The agent computes the chunk list for the current state, asks the backend which chunk hashes it already has, and uploads only the missing ones; a snapshot is then just a manifest listing the ordered chunk hashes (plus file metadata) that reconstruct the machine at that moment. This makes every backup incremental and globally deduplicated for free: unchanged chunks are already present, and identical content across machines (OS files, shared libraries) is stored once. Chunks land in an object/blob store; manifests and the chunk-hash index live in a metadata database. Point-in-time restore is 'fetch the manifest for snapshot T, then pull its chunks and reassemble' — every snapshot is logically a full backup even though physically incremental, because it references all chunks it needs regardless of when they were uploaded. Encryption is client-side: the agent encrypts chunks before upload so the provider stores only ciphertext (zero-knowledge). To keep dedup working under encryption, use convergent/content-derived keys (encrypt a chunk with a key derived from its own plaintext hash) so identical plaintext yields identical ciphertext and still dedups — with the known privacy caveat that it leaks equality of chunks; a per-account key is the more private, less-dedup-friendly alternative. Master keys are wrapped by a user secret/passphrase or a KMS so the operator can't read data but the user can still restore. Integrity has two layers: each chunk is verified against its content hash on read (detecting bit-rot/silent corruption), and periodic scrubbing re-hashes stored chunks in the background; restore-testing periodically reassembles a sample snapshot end-to-end to prove it's actually restorable, not just present. The subtle core is lifecycle: because snapshots share chunks, you can't delete a chunk just because one snapshot expired — deletion is reference-counting or mark-and-sweep garbage collection over the chunk graph, and getting this wrong either orphans data a live snapshot needs (silent unrestorable backups) or leaks storage forever. Capacity: a few percent daily change on 1TB is tens of GB of new chunks/day/machine before cross-machine dedup, so the chunk index (billions of hashes) is the scaling pressure — it's sharded by hash prefix, and a membership check fronts uploads. Equally valid: fixed-block vs content-defined chunking (simpler, worse dedup under insertions); forward vs reverse incrementals; synthetic fulls to bound restore chain length; per-file vs per-block granularity. Non-negotiable: incrementals never orphan referenced data, and 'we have the bytes' is proven by verification, not assumed.",
  rubric: [
    {
      key: "incremental-dedup",
      title: "Incremental capture & deduplication",
      weight: 30,
      criteria:
        "Backups are incremental by construction — only changed/new data crosses the wire — and redundant data is deduplicated so identical content isn't stored twice across time or across machines. A strong answer identifies content-addressed chunking as the mechanism that gives both properties at once, reasons about chunk boundaries (why content-defined beats fixed-block when data is inserted, not just appended), and sizes the resulting chunk index as the real scaling problem. An adequate answer does 'only back up changed files' at file granularity without global dedup or awareness of the insertion problem. Weakest answers re-upload full copies or dedup only within a single machine.",
    },
    {
      key: "point-in-time-restore",
      title: "Point-in-time restore & snapshot model",
      weight: 25,
      criteria:
        "Any retained moment can be reconstructed exactly, and the candidate explains how a physically-incremental chain still yields a logically-complete snapshot at each point — i.e. a snapshot references every piece it needs regardless of when that piece was captured. Distinguished by reasoning about restore cost: chain length, whether restoring an old point requires replaying many increments, and mechanisms to bound it (synthetic fulls, reverse increments). An adequate answer restores 'the latest' or a full plus deltas but is fuzzy on restoring an arbitrary intermediate point cheaply.",
    },
    {
      key: "encryption-keys",
      title: "Encryption & key management",
      weight: 20,
      criteria:
        "Data is unreadable to the storage provider (client-side/zero-knowledge encryption), and key management still permits legitimate restore — the candidate addresses where the key lives, how a user recovers data without the operator being able to read it, and the tension between end-to-end encryption and deduplication (that naive per-user encryption kills cross-user dedup, and content-derived keys preserve dedup at a stated privacy cost). A weak answer says 'encrypt at rest' with provider-held keys and misses that this defeats the zero-knowledge goal, or ignores the dedup/encryption conflict entirely.",
    },
    {
      key: "integrity-lifecycle",
      title: "Integrity verification & retention lifecycle",
      weight: 25,
      criteria:
        "The design proves backups are intact and restorable rather than assuming it: content-hash verification and background scrubbing to catch silent corruption/bit-rot, and ideally periodic end-to-end restore testing. Critically, it handles the deletion hazard created by shared references — expiring a snapshot must not orphan data another snapshot still needs, addressed via reference counting or mark-and-sweep GC over the chunk graph. A senior connects retention policy (tiered daily/monthly, legal holds) to that GC. A weak answer treats delete as 'remove the snapshot's files' and would corrupt other snapshots, or has no corruption detection at all.",
    },
  ],
  seniorAdditions: [
    "Immutable/append-only backups and versioned object locks so ransomware or a compromised agent can't delete or overwrite existing backups (defense against the backup itself being the attack target)",
    "Synthetic full backups generated server-side by re-referencing chunks, bounding restore chain length without re-uploading, and reasoning about restore-time SLAs for large machines",
    "A dedicated verification pipeline: continuous scrub cadence sized to storage volume, plus randomized restore drills that actually reassemble snapshots to catch metadata/GC bugs before a real restore does",
    "Handling the chunk-index hot path at scale — sharding by hash prefix, a probabilistic membership prefilter to avoid index lookups on uploads, and the garbage-collection safety problem (never delete a chunk racing with a snapshot that just referenced it)",
    "Application-consistent snapshots (quiescing databases / VSS-style flush) so a restored backup isn't a torn, mid-write state, and per-file-system change journals to find changed data without rescanning everything",
  ],
  followUps: [
    "A snapshot from 30 days ago expires. Walk me through exactly what gets deleted — and how you're sure you don't delete a chunk that this week's backup still points at.",
    "The same chunk is encrypted by two different users. If you want it stored once, what did you just leak, and when is that unacceptable?",
    "A restore fails halfway because one chunk is corrupt on disk. How would you have known before the customer did?",
    "A file has one byte inserted at the front. With your chunking scheme, how much data gets re-uploaded — and why is the answer 'almost none' only for the right scheme?",
    "Ransomware compromises a machine and its backup agent's credentials. What stops it from wiping the backups too?",
  ],
};
