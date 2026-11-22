import { describe, expect, it } from 'vitest';
import { advanceQos, createQosState, injectJitter, stepTokenBucket } from './qos';

function advanceFor(state: ReturnType<typeof createQosState>, durationMs: number) {
  let next = state;
  for (let elapsed = 0; elapsed < durationMs; elapsed += 100) {
    next = advanceQos(next, Math.min(100, durationMs - elapsed));
  }
  return next;
}

describe('AIMD and elapsed-time token bucket', () => {
  it('refills by elapsed seconds and consumes only the requested amount', () => {
    expect(stepTokenBucket(0, 8, 0.3, 100)).toEqual({ tokensMb: 0.5, sentMb: 0.3 });
    expect(stepTokenBucket(0, 8, 0.6, 200)).toEqual({ tokensMb: 1, sentMb: 0.6 });
  });

  it('caps stored tokens at 2 MB and never sends more than available', () => {
    expect(stepTokenBucket(1.9, 8, 0, 10_000)).toEqual({ tokensMb: 2, sentMb: 0 });
    expect(stepTokenBucket(0, 4, 8, 100)).toEqual({ tokensMb: 0, sentMb: 0.4 });
    expect(stepTokenBucket(2, 8, 9, 0)).toEqual({ tokensMb: 0, sentMb: 2 });
  });

  it('distinguishes a rate budget from MB sent during an elapsed interval', () => {
    const initial = createQosState();
    const next = advanceQos(initial, 100);
    expect(next.rateBudgetMbps).toBe(8);
    expect(next.sentMb).toBeCloseTo(0.8);
    expect(next.actualRateMbps).toBeCloseTo(8);
    expect(next.totalSentMb).toBeCloseTo(0.8);
    expect(initial.totalSentMb).toBe(0);
  });

  it('adds recovery per second rather than per tick', () => {
    const congested = injectJitter(createQosState());
    const oneStep = advanceQos(congested, 200);
    const twoSteps = advanceQos(advanceQos(congested, 100), 100);
    expect(oneStep.rateBudgetMbps).toBeCloseTo(4.8);
    expect(oneStep.rateBudgetMbps).toBeCloseTo(twoSteps.rateBudgetMbps);
    expect(oneStep.rttMs).toBeCloseTo(twoSteps.rttMs);
    expect(oneStep.totalSentMb).toBeCloseTo(twoSteps.totalSentMb);
  });

  it('halves once on congestion, falls within 1 s, and recovers within 3 s', () => {
    const initial = createQosState();
    const congested = injectJitter(initial);
    expect(congested.rateBudgetMbps).toBe(4);
    expect(congested.rttMs).toBe(45);
    const early = advanceFor(congested, 500);
    expect(early.rateBudgetMbps).toBeGreaterThan(4);
    expect(early.rateBudgetMbps).toBeLessThan(8);
    expect(early.actualRateMbps).toBeLessThan(8);
    const recovered = advanceFor(congested, 3000);
    expect(recovered.rateBudgetMbps).toBe(8);
    expect(recovered.rttMs).toBe(20);
  });

  it('restarts the jitter window on repeat injection without halving every tick', () => {
    const first = advanceFor(injectJitter(createQosState()), 500);
    const repeated = injectJitter(first);
    expect(repeated.rateBudgetMbps).toBeCloseTo(first.rateBudgetMbps * 0.5);
    expect(repeated.rttMs).toBe(45);
    const next = advanceQos(repeated, 100);
    expect(next.rateBudgetMbps).toBeCloseTo(repeated.rateBudgetMbps + 0.4);
    const recovered = advanceFor(repeated, 3000);
    expect(recovered.rateBudgetMbps).toBe(8);
    expect(recovered.rttMs).toBe(20);
  });

  it('ignores invalid dt and limits a resumed or delayed tick to 250 ms', () => {
    const congested = injectJitter(createQosState());
    for (const elapsed of [0, -100, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(advanceQos(congested, elapsed)).toEqual(congested);
    }
    const resumed = advanceQos(congested, 60_000);
    expect(resumed.elapsedMs).toBe(250);
    expect(resumed.rateBudgetMbps).toBe(5);
    expect(resumed.sentMb).toBeLessThanOrEqual(2);
  });
});
