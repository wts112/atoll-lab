const MAX_RATE_MBPS = 8;
const RECOVERY_MBPS_PER_SECOND = 4;
const BASE_RTT_MS = 20;
const JITTER_MS = 25;
const JITTER_DURATION_MS = 3000;
const BUCKET_CAPACITY_MB = 2;

export interface QosState {
  elapsedMs: number;
  rateBudgetMbps: number;
  rttMs: number;
  jitterRemainingMs: number;
  tokensMb: number;
  sentMb: number;
  actualRateMbps: number;
  totalSentMb: number;
}

export function createQosState(): QosState {
  return {
    elapsedMs: 0,
    rateBudgetMbps: MAX_RATE_MBPS,
    rttMs: BASE_RTT_MS,
    jitterRemainingMs: 0,
    tokensMb: 0,
    sentMb: 0,
    actualRateMbps: 0,
    totalSentMb: 0,
  };
}

function nonNegative(value: number): number {
  return Number.isFinite(value) ? Math.max(0, value) : 0;
}

// Rates are MB/s (not megabits/s); dt is always expressed in milliseconds.
export function stepTokenBucket(
  tokensMb: number,
  rateBudgetMbps: number,
  requestedMb: number,
  dtMs: number,
): { tokensMb: number; sentMb: number } {
  const availableMb = Math.min(
    BUCKET_CAPACITY_MB,
    nonNegative(tokensMb) + nonNegative(rateBudgetMbps) * nonNegative(dtMs) / 1000,
  );
  const sentMb = Math.min(availableMb, nonNegative(requestedMb));
  return { tokensMb: availableMb - sentMb, sentMb };
}

export function injectJitter(state: QosState): QosState {
  return {
    ...state,
    rateBudgetMbps: state.rateBudgetMbps * 0.5,
    rttMs: BASE_RTT_MS + JITTER_MS,
    jitterRemainingMs: JITTER_DURATION_MS,
  };
}

export function advanceQos(state: QosState, dtMs: number): QosState {
  if (!Number.isFinite(dtMs) || dtMs <= 0) return state;

  const elapsedMs = Math.min(dtMs, 250);
  const seconds = elapsedMs / 1000;
  const rateBudgetMbps = Math.min(
    MAX_RATE_MBPS,
    state.rateBudgetMbps + RECOVERY_MBPS_PER_SECOND * seconds,
  );
  // Integrate the ramp and plateau separately so tick partitioning preserves sent bytes.
  const rampSeconds = Math.min(
    seconds,
    (MAX_RATE_MBPS - state.rateBudgetMbps) / RECOVERY_MBPS_PER_SECOND,
  );
  const refillMb = (state.rateBudgetMbps + rateBudgetMbps) * rampSeconds / 2
    + MAX_RATE_MBPS * (seconds - rampSeconds);
  const bucket = stepTokenBucket(
    state.tokensMb,
    refillMb / seconds,
    MAX_RATE_MBPS * seconds,
    elapsedMs,
  );
  const jitterRemainingMs = Math.max(0, state.jitterRemainingMs - elapsedMs);

  return {
    elapsedMs: state.elapsedMs + elapsedMs,
    rateBudgetMbps,
    rttMs: BASE_RTT_MS + JITTER_MS * jitterRemainingMs / JITTER_DURATION_MS,
    jitterRemainingMs,
    tokensMb: bucket.tokensMb,
    sentMb: bucket.sentMb,
    actualRateMbps: bucket.sentMb / seconds,
    totalSentMb: state.totalSentMb + bucket.sentMb,
  };
}
