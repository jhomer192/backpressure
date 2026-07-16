// Problem prompts + grading rubrics — one authored file per problem.
//
// This content IS the product's moat: the grading dimensions, the reference
// architecture, "what a senior would add", and the likely follow-ups. The model
// is a commodity; these rubrics are not.
//
// Problems are ordered easiest → hardest.

import { urlShortener } from "./url-shortener";
import { rateLimiter } from "./rate-limiter";
import { newsFeed } from "./news-feed";
import { chat } from "./chat";
import type { Problem } from "./types";

export type { Problem, RubricDimension } from "./types";

export const PROBLEMS: Problem[] = [urlShortener, rateLimiter, newsFeed, chat];

export const getProblem = (id: string) => PROBLEMS.find((p) => p.id === id);
