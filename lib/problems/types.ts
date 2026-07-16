// Shape of an authored problem. Lives apart from index.ts so individual problem
// files can import the types without a circular import back through the barrel.

export type RubricDimension = {
  key: string;
  title: string;
  weight: number; // weights across a problem's dimensions sum to 100
  criteria: string; // what a strong answer demonstrates on this dimension
};

export type Problem = {
  id: string;
  title: string;
  // One-line hook for the problem index.
  blurb: string;
  prompt: string;
  requirements: string[];
  scale: string;
  // Grading + coaching content (kept server-side conceptually; fine to ship to
  // the client for now — there are no answers to leak, only criteria).
  referenceArchitecture: string;
  rubric: RubricDimension[];
  seniorAdditions: string[];
  followUps: string[];
};
