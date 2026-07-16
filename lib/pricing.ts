// One place for the plan's copy. Entitlement is modeled as a flag/access_until
// so switching to a one-time pass later is a small change — keeping the price
// wording in one module means the marketing side of that switch is one edit too.

export const PRICE_AMOUNT = "$50";
export const PRICE_PERIOD = "month";
export const PRICE_LABEL = `${PRICE_AMOUNT}/${PRICE_PERIOD}`;

export const PLAN_INCLUDES = [
  "Unlimited mock interviews across every problem",
  "The interviewer reads your actual diagram and probes it by component",
  "Scored verdict per rubric dimension, with a pass / no-pass call",
  "What a senior would have added on top of your answer",
  "New problems as they're authored",
];
