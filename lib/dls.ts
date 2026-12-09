/**
 * Duckworth-Lewis-Stern (DLS) Resource & Par Score Engine
 * Supports any tournament format (4 to 50 overs, custom balls-per-over & max wickets).
 */

export interface DlsState {
  enabled: boolean;
  originalOvers: number;
  inn1Resources: number; // % resources available/used by Team 1 (usually 100)
  inn2Resources: number; // % resources allocated to Team 2 (usually 100 unless shortened)
}

/**
 * Computes DLS percentage resources remaining (0..100) for given overs left & wickets lost.
 * Uses the standard exponential saturation curve calibrated for any N-over match and W-wicket squad.
 */
export function calculateDlsResourceRemaining(
  oversRemaining: number,
  originalOvers: number,
  wicketsLost: number,
  maxWickets: number = 10
): number {
  const safeOrig = Math.max(1, originalOvers);
  const safeMaxWkts = Math.max(1, maxWickets);
  const safeOversLeft = Math.max(0, Math.min(safeOrig, oversRemaining));
  const safeWkts = Math.max(0, Math.min(safeMaxWkts, wicketsLost));

  if (safeOversLeft <= 0 || safeWkts >= safeMaxWkts) return 0;

  const t = safeOversLeft / safeOrig; // fraction of overs remaining (0..1)
  const wFrac = safeWkts / safeMaxWkts; // fraction of wickets lost (0..1)

  // Exponential decay constant b=1.4 mirrors ICC standard curves (~66.7% at 50% overs left, 0 wickets)
  const b = 1.4;
  const oversFactor = (1 - Math.exp(-b * t)) / (1 - Math.exp(-b));

  // Wicket capacity factor: early wickets have smaller impact than middle/late wickets
  const wicketFactor = Math.max(0, 1 - 0.88 * Math.pow(wFrac, 1.25) - 0.12 * wFrac);

  const resourcePct = 100 * oversFactor * wicketFactor;
  return Number(Math.max(0, Math.min(100, resourcePct)).toFixed(2));
}

export function oversDecimalToBalls(overs: number, ballsPerOver: number = 6): number {
  const whole = Math.floor(overs);
  const partial = Math.round((overs - whole) * 10);
  return Math.max(0, whole * ballsPerOver + partial);
}

/**
 * Calculates the current live DLS Par Score during the 2nd innings.
 * Par Score is the score Team 2 would need to TIE Team 1 at this exact point.
 */
export function calculateDlsParScore(params: {
  team1Runs: number;
  currentOvers: number;
  currentWickets: number;
  currentTotalOvers: number;
  originalOvers: number;
  ballsPerOver?: number;
  maxWickets?: number;
  inn1Resources?: number;
  inn2Resources?: number;
}): {
  parScore: number;
  resourcesRemaining: number;
  resourcesUsed: number;
} {
  const bpo = params.ballsPerOver || 6;
  const maxWkts = params.maxWickets || 10;
  const r1 = params.inn1Resources && params.inn1Resources > 0 ? params.inn1Resources : 100;
  const r2 = params.inn2Resources && params.inn2Resources > 0 ? params.inn2Resources : 100;

  const ballsBowled = oversDecimalToBalls(params.currentOvers, bpo);
  const totalBallsNow = params.currentTotalOvers * bpo;
  const ballsRemainingNow = Math.max(0, totalBallsNow - ballsBowled);
  const oversRemainingNow = ballsRemainingNow / bpo;

  const resourcesRemaining = calculateDlsResourceRemaining(
    oversRemainingNow,
    params.originalOvers,
    params.currentWickets,
    maxWkts
  );

  const resourcesUsed = Math.max(0, Number((r2 - resourcesRemaining).toFixed(2)));
  const parScore = Math.floor(params.team1Runs * (resourcesUsed / r1));

  return {
    parScore,
    resourcesRemaining,
    resourcesUsed,
  };
}

/**
 * Calculates the revised DLS target & updated Team 2 resource allocation when overs are reduced due to rain.
 */
export function calculateDlsRevisedTarget(params: {
  team1Runs: number;
  currentInnings: 1 | 2;
  currentOvers: number;
  currentWickets: number;
  previousTotalOvers: number;
  newTotalOvers: number;
  originalOvers: number;
  ballsPerOver?: number;
  maxWickets?: number;
  inn1Resources?: number;
  inn2Resources?: number;
}): {
  revisedTarget: number;
  newInn1Resources: number;
  newInn2Resources: number;
  resourcesLost: number;
} {
  const bpo = params.ballsPerOver || 6;
  const maxWkts = params.maxWickets || 10;
  const r1Prev = params.inn1Resources && params.inn1Resources > 0 ? params.inn1Resources : 100;
  const r2Prev = params.inn2Resources && params.inn2Resources > 0 ? params.inn2Resources : 100;

  const ballsBowled = oversDecimalToBalls(params.currentOvers, bpo);
  const oversBowled = ballsBowled / bpo;

  const oversLeftBefore = Math.max(0, params.previousTotalOvers - oversBowled);
  const oversLeftAfter = Math.max(0, params.newTotalOvers - oversBowled);

  const resBefore = calculateDlsResourceRemaining(
    oversLeftBefore,
    params.originalOvers,
    params.currentWickets,
    maxWkts
  );
  const resAfter = calculateDlsResourceRemaining(
    oversLeftAfter,
    params.originalOvers,
    params.currentWickets,
    maxWkts
  );

  const resourcesLost = Math.max(0, Number((resBefore - resAfter).toFixed(2)));

  let newInn1Resources = r1Prev;
  let newInn2Resources = r2Prev;

  if (params.currentInnings === 1) {
    newInn1Resources = Math.max(1, Number((r1Prev - resourcesLost).toFixed(2)));
    newInn2Resources = calculateDlsResourceRemaining(
      params.newTotalOvers,
      params.originalOvers,
      0,
      maxWkts
    );
  } else {
    newInn2Resources = Math.max(1, Number((r2Prev - resourcesLost).toFixed(2)));
  }

  // G50 scaled cleanly to tournament over length (~8.5 runs/over baseline)
  const g50 = Math.max(25, Math.round(params.originalOvers * 8.5));

  let revisedTarget: number;
  if (newInn2Resources <= newInn1Resources) {
    revisedTarget = Math.floor(params.team1Runs * (newInn2Resources / newInn1Resources)) + 1;
  } else {
    revisedTarget =
      Math.floor(params.team1Runs + g50 * ((newInn2Resources - newInn1Resources) / 100)) + 1;
  }

  return {
    revisedTarget: Math.max(1, revisedTarget),
    newInn1Resources,
    newInn2Resources,
    resourcesLost,
  };
}
