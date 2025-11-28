export const INTERVALS_SECONDS: Record<number, number> = {
  1: 10 * 60,           // 10 Min
  2: 60 * 60,           // 1 Std
  3: 24 * 60 * 60,      // 1 Tag
  4: 7 * 24 * 60 * 60,  // 7 Tage
  5: 30 * 24 * 60 * 60, // 30 Tage
};
import { INTERVALS_SECONDS } from "./intervals";

export function computeNextStatusOnAnswer(currentStatus: number, correct: boolean) {
  if (!correct) {
    return { newStatus: 1, nextDeltaSec: INTERVALS_SECONDS[1] };
  }
  const newStatus = Math.min(5, Math.max(1, currentStatus + 1));
  return { newStatus, nextDeltaSec: INTERVALS_SECONDS[newStatus] };
}
