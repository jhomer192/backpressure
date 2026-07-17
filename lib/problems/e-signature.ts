import type { Problem } from "./types";

export const eSignature: Problem = {
  id: "e-signature",
  title: "Design an e-signature service",
  blurb:
    "Route a document through multiple signers in order, bind each signature to an identity, and make the whole trail tamper-evident enough to hold up in court.",
  prompt:
    "Design an electronic signature service like DocuSign: a sender uploads a document, specifies who must sign it and in what order, and each party is invited to review and sign. When everyone has signed, the document is finalized. The system has to enforce the signing order, verify each signer really is who they claim, produce a tamper-evident record of exactly what was signed and by whom, and stand up as legally valid evidence if the agreement is ever disputed. Walk me through the signing workflow and how you make the final document provably untampered.",
  requirements: [
    "Manage a signing workflow: upload a document, define signer roles and a signing order, invite parties, collect signatures, finalize",
    "Enforce signing order and rules (some parties in sequence, some in parallel; required fields per signer)",
    "Verify each signer's identity to an appropriate assurance level (email possession up to strong ID verification)",
    "Produce a tamper-evident record: detect any post-signing alteration of the document, and bind each signature to a specific document version and signer",
    "Maintain a complete, tamper-evident audit trail (who did what, when, from where) sufficient for legal validity",
    "The hard part: 'legally valid' isn't a feature you add at the end — it's a chain of cryptographic and evidentiary properties that must hold across the whole workflow",
  ],
  scale:
    "Millions of documents/month; typically 2–10 signers each; documents retained for years to decades for legal/compliance reasons; audit records and finalized documents must remain verifiable long after signing",
  referenceArchitecture:
    "A document, once uploaded, is stored immutably and identified by a cryptographic hash of its exact bytes — this hash is the anchor for everything, because a signature is meaningfully a signature over a specific hash, and any change to the document changes the hash and thus invalidates the binding (this is the whole tamper-evidence mechanism). The sender defines an envelope: the document plus an ordered set of recipients with roles (signer, approver, cc), required fields, and a routing order. A workflow engine advances the envelope through states — it invites the next recipient(s) per the order (sequential steps wait; parallel recipients fire together), and only when a step completes does it unlock the next, so signing order is enforced by the state machine rather than by trust. Each signer is authenticated to an assurance level appropriate to the transaction: at minimum, possession of a unique, expiring access link sent to a verified email/SMS; stronger tiers add knowledge-based questions, government-ID document verification, or a digital certificate — the level is a policy per envelope, and the method used is recorded as evidence. When a signer signs, the system captures their consent (intent to sign electronically, a legal requirement), records the act, and cryptographically binds it: the signed document (or each signature) is protected by a digital signature/PKI so that the finalized artifact carries a verifiable cryptographic seal — a tampered byte breaks verification. Every action — viewed, signed, declined, delegated, IP/timestamp, auth method used — is appended to an audit trail that is itself tamper-evident: entries are hash-chained (each entry commits to the previous, so you can't alter or remove a past event without breaking the chain), and finalized documents plus their trail are time-stamped (ideally via a trusted timestamp authority) to prove existence-at-a-time. On completion, all parties receive the sealed final document with an embedded certificate of completion (the audit summary). Legal validity is the emergent property of these pieces together: proven signer intent and consent, identity assurance proportional to risk, an unalterable bind between a signer and the exact bytes they saw, and an independently-verifiable trail and timestamp — which is what e-signature law (ESIGN/UETA, eIDAS in the EU) actually requires as evidence. Architecturally it's a workflow/state-machine service over a durable document store (immutable/WORM object storage with versioning), a metadata/audit database, an identity-verification integration tier, a PKI/signing service (often backed by an HSM to protect signing keys), and a notification service for invitations and reminders. Capacity is modest (millions/month is low QPS) — the difficulty is correctness, evidentiary integrity, and decades-long verifiability, not throughput. Equally valid: sealing each signature independently vs sealing the final document once; different identity tiers; qualified/advanced electronic signatures with per-signer certificates (eIDAS) vs a platform-witnessed signature model. Non-negotiable: signatures bind to a document hash so tampering is detectable, order is enforced structurally, identity assurance is explicit and recorded, and the audit trail is tamper-evident — legal validity falls out of those, it isn't sprinkled on top.",
  rubric: [
    {
      key: "tamper-evidence",
      title: "Tamper-evidence & signature binding",
      weight: 30,
      criteria:
        "Any post-signing alteration is detectable because signatures bind to the exact bytes signed — the candidate anchors on hashing the document and sealing it cryptographically (digital signature/PKI), so a changed byte breaks verification. A strong answer explains that a signature is meaningfully over a document hash, handles versioning (a signer signs a specific version), and can state how a verifier independently confirms integrity later. An adequate answer stores the document and 'marks it signed' with an image of a signature but has no cryptographic binding, so tampering is undetectable. This is the property everything else rests on.",
    },
    {
      key: "audit-legal",
      title: "Tamper-evident audit trail & legal validity",
      weight: 26,
      criteria:
        "A complete, append-only, tamper-evident audit trail (hash-chained or equivalently unalterable) recording every action with actor, time, and context, plus trusted timestamping to prove existence-at-a-time — and the candidate connects these concrete properties to what legal validity actually requires (recorded intent/consent to sign electronically, an evidentiary record that survives dispute). A strong answer treats 'legal validity' as emergent from evidentiary properties, not a checkbox, and reasons about decades-long verifiability. A weak answer logs events to an ordinary mutable table and asserts legality without the evidentiary chain.",
    },
    {
      key: "workflow-order",
      title: "Signing workflow & order enforcement",
      weight: 22,
      criteria:
        "A workflow/state-machine that enforces the signing order structurally — sequential steps gate the next, parallel recipients proceed together, required fields per signer are enforced — rather than relying on signers to behave. A strong answer handles the real branches: decline, delegation/reassignment, expiration, reminders, and correcting/voiding an envelope, all as first-class states, and ensures a later signer can't sign before an earlier one. A weak answer emails everyone at once and has no mechanism actually preventing out-of-order or incomplete signing.",
    },
    {
      key: "identity-assurance",
      title: "Identity verification & assurance levels",
      weight: 22,
      criteria:
        "Each signer's identity is established to an assurance level appropriate to the transaction, and the method used is recorded as evidence — the candidate distinguishes tiers (link/email possession, SMS/OTP, knowledge-based, government-ID/biometric, per-signer digital certificate) and reasons about matching assurance to risk and about capturing legally-required consent. A strong answer notes that the chosen level is itself part of the evidentiary record and how it integrates without leaking the identity data. A weak answer treats 'they clicked the emailed link' as sufficient for every case and never records how identity was established.",
    },
  ],
  seniorAdditions: [
    "Long-term validation: preserving signatures so they remain verifiable for decades even as certificates expire or algorithms weaken (LTV signatures, re-timestamping, archival of validation material)",
    "HSM-backed signing keys and clear key custody — platform-held keys vs per-signer qualified certificates (eIDAS advanced/qualified signatures) and the legal/UX tradeoffs of each",
    "Explicit mapping to legal frameworks (ESIGN/UETA, eIDAS) and how the design produces exactly the evidence a court needs — consent, attribution, integrity, and a defensible identity method",
    "Handling document correction/void/re-issue after partial signing without destroying the evidentiary chain, and delegation/notary/witness flows",
    "Regional data residency and privacy for the identity-verification data (ID scans, biometrics) which is far more sensitive than the documents, plus retention/deletion policy tension with legal-hold requirements",
  ],
  followUps: [
    "After all parties sign, someone edits one number in the PDF. How does anyone detect that, and what exactly broke?",
    "Signer C receives the envelope and signs before signer A, whose signature was supposed to come first. What in your design made that impossible?",
    "This agreement is disputed in court five years from now. What do you hand the court, and why is it convincing?",
    "How much identity proof is enough? Contrast signing an NDA with signing a mortgage — and where does that decision get recorded?",
    "The certificate used to seal a document expires in three years, but the contract must be verifiable for twenty. How do you keep it provable?",
  ],
};
