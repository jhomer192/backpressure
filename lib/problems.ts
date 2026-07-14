// Problem prompts. For P1 this is a hardcoded list; in P4 these move to
// content/problems/<id>/ alongside their grading rubrics (the real moat).

export type Problem = {
  id: string;
  title: string;
  prompt: string;
  requirements: string[];
  scale: string;
};

export const PROBLEMS: Problem[] = [
  {
    id: "url-shortener",
    title: "Design a URL shortener",
    prompt:
      "Design a service like TinyURL: it takes a long URL and returns a short alias, and redirects anyone who visits the short link to the original URL.",
    requirements: [
      "Generate a unique short code for each long URL",
      "Redirect short → long with very low latency",
      "Short codes should be hard to guess",
      "Track click counts per short URL (nice to have)",
    ],
    scale: "~100M new URLs/month, read-heavy (~100:1 reads:writes)",
  },
];

export const getProblem = (id: string) => PROBLEMS.find((p) => p.id === id);
