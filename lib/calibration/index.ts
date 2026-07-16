// Golden-answer sets, keyed by problem. A problem without one is unproven — the
// rubric might grade perfectly or might pass garbage, and nobody knows which.

import { urlShortenerCalibration } from "./url-shortener";
import type { CalibrationSet } from "./types";

export type { CalibrationSet, GoldenCase, GoldenKind } from "./types";
export { graphOf } from "./types";

export const CALIBRATION_SETS: CalibrationSet[] = [urlShortenerCalibration];

export const getCalibrationSet = (problemId: string) =>
  CALIBRATION_SETS.find((s) => s.problemId === problemId);
