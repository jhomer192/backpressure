import type { Problem } from "./types";

export const secretsManager: Problem = {
  id: "secrets-manager",
  title: "Design a secrets manager",
  blurb:
    "Storing the keys to everything: encryption at rest that survives a stolen database, rotation without downtime, and an audit log you can't quietly erase.",
  prompt:
    "Design a service that stores and serves secrets — database passwords, API keys, private keys — for applications and humans across an organization. Secrets must be encrypted at rest such that stealing the storage layer isn't enough to read them, access must be finely controlled and fully auditable, and secrets must be rotatable without taking dependent systems down. Design the encryption and key management, the access-control and authentication model, how rotation works end to end, and how the audit trail stays trustworthy.",
  requirements: [
    "Store secrets encrypted at rest so a stolen database (without the keys) yields nothing usable",
    "Authenticate callers (services and humans) and authorize access at fine granularity per secret",
    "Support rotating a secret and the encryption keys without downtime for dependents",
    "Produce a tamper-evident audit log of every access and change",
    "Revoke access quickly and support short-lived / dynamically-issued credentials where possible",
  ],
  scale:
    "Hundreds of thousands of secrets across thousands of services and hundreds of humans; tens of thousands of secret reads/sec at peak (services fetch on startup and on rotation); audit events must be durably retained for years; compromise of any single component must not expose plaintext secrets.",
  referenceArchitecture:
    "Secrets are encrypted with envelope encryption: each secret (or group) is encrypted with a data encryption key (DEK), and the DEK is itself encrypted by a key encryption key (KEK) that lives in a separate, hardened key-management boundary (an HSM or KMS) and never leaves it in plaintext. The encrypted secret and the wrapped DEK sit in ordinary storage; reading a secret means fetching the ciphertext, asking the KMS to unwrap the DEK, decrypting, and serving — so stealing the database alone yields only ciphertext and wrapped keys, useless without the KEK held behind the KMS boundary. A root/master key protects the KEKs and is itself guarded (HSM-backed, possibly split via secret-sharing so no single operator can reconstruct it), and the whole service can be 'sealed' at rest so a cold-stolen system can't be started without a quorum of unseal shares. Authentication is identity-based and pluggable: humans via SSO/OIDC, machines via workload identity (signed platform identity, mTLS, or short-lived tokens) rather than a static bootstrap secret — solving the 'secret-zero' problem of how a service proves who it is without already holding a secret. Authorization is fine-grained policy: which identity may read/write/rotate which secret path, evaluated on every request, with least-privilege defaults. Rotation is the operationally hard part and has two layers: (1) rotating the secret's value (e.g. issuing a new DB password) requires a window where both old and new are valid so in-flight dependents don't break — either dependents pull the new value before the old is retired, or the system issues dynamic, short-lived credentials on demand so 'rotation' is just expiry and there's no long-lived secret to leak; (2) rotating encryption keys (KEK/DEK) is done by re-wrapping DEKs under a new KEK (cheap, no re-encryption of secret data) and lazily/rolling re-encrypting data keys, so key rotation doesn't require touching every ciphertext. Every read, write, rotation, and policy change is written to an append-only audit log that's tamper-evident — hash-chained entries and/or shipped to write-once external storage — so an attacker who breaches the service can't silently erase their tracks. Revocation must be fast: lease/token TTLs kept short so access naturally expires, plus explicit revocation that invalidates outstanding leases. Capacity: tens of thousands reads/sec is served by caching unwrapped DEKs briefly in memory (never persisting plaintext) and horizontally scaling stateless frontends, with the KMS unwrap as the guarded, rate-bounded operation. Equally valid: dynamic secrets (short-lived, generated per request) vs. stored static secrets with pull-based rotation, external KMS/HSM vs. an internal sealed key hierarchy, and per-secret vs. per-namespace DEKs — the design must be coherent about the blast radius each choice implies.",
  rubric: [
    {
      key: "encryption-keymgmt",
      title: "Encryption at rest & key hierarchy",
      weight: 30,
      criteria:
        "Encrypts secrets such that compromising the storage layer alone yields nothing usable — a layered key hierarchy where the key that protects the data lives behind a separate, harder-to-breach boundary and never sits in the same place as the ciphertext. The candidate reasons about where the root of trust lives and how it's protected (hardware boundary, sealing/unseal quorum, split trust), and understands why 'encrypt the column' with a key in the same database is not a real answer. Rotating encryption keys is possible without re-encrypting all data (re-wrap the intermediate keys).",
    },
    {
      key: "access-audit",
      title: "Authentication, authorization & audit trust",
      weight: 30,
      criteria:
        "Authenticates both humans and machines with identity that isn't itself a pre-shared static secret (confronting the 'how does a service prove who it is without a secret' bootstrap problem), and authorizes access per-secret at fine granularity with least privilege, evaluated on every request. Produces an audit trail of every access and change that is tamper-evident — an attacker who breaches the service cannot silently rewrite or delete history — rather than a log that lives in the same trust boundary it's meant to police.",
    },
    {
      key: "rotation",
      title: "Rotation & revocation without downtime",
      weight: 25,
      criteria:
        "Rotates a secret's value without breaking in-flight dependents — a validity overlap between old and new, dependents pulling the new value before the old retires, or short-lived/dynamic credentials that make rotation a non-event — and can revoke access fast (short TTLs plus explicit invalidation) rather than assuming rotation instantly propagates. Candidate reasons about the failure mode of a naive hard cutover and why long-lived static secrets are the thing to minimize.",
    },
    {
      key: "blast-radius",
      title: "Compromise blast radius & operational safety",
      weight: 15,
      criteria:
        "Reasons about what an attacker gets from compromising each component — a frontend, the database, an operator, a single key — and shows the design limits the blast radius rather than making any one breach total: plaintext isn't persisted, key scope is bounded, and no single operator can unilaterally unlock everything. Candidate connects short-lived credentials and least privilege to shrinking what a leaked secret can do.",
    },
  ],
  seniorAdditions: [
    "Dynamic secrets — generating short-lived, per-consumer credentials on demand (e.g. a DB user created for a lease and revoked at expiry) so there's no long-lived secret to steal in the first place",
    "A sealed-at-rest key hierarchy with Shamir-split unseal keys so recovering the master key requires a quorum of operators, defeating a single insider or a cold-storage theft",
    "Tamper-evident audit via hash-chaining plus shipping to append-only external storage, so log integrity survives full compromise of the service itself",
    "Solving secret-zero with platform/workload attestation (cloud instance identity, mTLS, signed tokens) instead of a bootstrap token that itself has to be protected",
    "Brief in-memory caching of unwrapped data keys with strict never-persist and rate-limited KMS unwrap, balancing read throughput against exposure window",
  ],
  followUps: [
    "An attacker dumps your entire secrets database. Walk me through exactly what they can and cannot read, and why.",
    "You rotate a database password. A service is mid-connection with the old one and another is about to fetch it. How do neither of them break?",
    "A service needs to authenticate to the secrets manager to get its secrets — but how does it authenticate without already having a secret?",
    "An attacker gains admin on the secrets service itself. Can they erase evidence of what they accessed? How do you make the answer 'no'?",
    "How do you make a leaked secret worth as little as possible to whoever leaked it?",
  ],
};
