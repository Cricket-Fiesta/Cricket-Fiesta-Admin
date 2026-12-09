import { DlsState } from './dls';

export interface ParsedMatchRules {
  cleanNote: string | null;
  ballsPerOver?: number;
  maxWickets?: number;
  dls?: DlsState;
}

const RULE_TAG_REGEX = /\s*\[bpo=(\d+)(?:,w=(\d+))?\]\s*/i;
const DLS_TAG_REGEX = /\s*\[dls=1(?:,o1=(\d+))?(?:,r1=([\d.]+))?(?:,r2=([\d.]+))?\]\s*/i;

/**
 * Extracts encoded match rule metadata ([bpo=4,w=6]) and DLS state ([dls=1,o1=10,r1=100,r2=100])
 * from status_note so custom rules and DLS Par state sync across Admin & User apps in Supabase.
 */
export function parseMatchRules(statusNote?: string | null): ParsedMatchRules {
  if (!statusNote) return { cleanNote: null };

  const ruleMatch = statusNote.match(RULE_TAG_REGEX);
  const ballsPerOver = ruleMatch ? parseInt(ruleMatch[1], 10) : undefined;
  const maxWickets = ruleMatch && ruleMatch[2] ? parseInt(ruleMatch[2], 10) : undefined;

  const dlsMatch = statusNote.match(DLS_TAG_REGEX);
  const dls: DlsState | undefined = dlsMatch
    ? {
        enabled: true,
        originalOvers: dlsMatch[1] ? parseInt(dlsMatch[1], 10) : 10,
        inn1Resources: dlsMatch[2] ? parseFloat(dlsMatch[2]) : 100,
        inn2Resources: dlsMatch[3] ? parseFloat(dlsMatch[3]) : 100,
      }
    : undefined;

  const cleaned = statusNote
    .replace(RULE_TAG_REGEX, ' ')
    .replace(DLS_TAG_REGEX, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();

  return {
    cleanNote: cleaned || null,
    ballsPerOver: ballsPerOver && !isNaN(ballsPerOver) && ballsPerOver > 0 ? ballsPerOver : undefined,
    maxWickets: maxWickets && !isNaN(maxWickets) && maxWickets > 0 ? maxWickets : undefined,
    dls,
  };
}

/**
 * Encodes balls-per-over, max-wickets, and optional DLS state cleanly alongside any human-readable status_note.
 */
export function encodeMatchRules(
  note: string | null | undefined,
  rules: {
    ballsPerOver?: number | null;
    maxWickets?: number | null;
    dls?: DlsState | null;
  }
): string | null {
  const parsed = parseMatchRules(note);
  const cleanNote = parsed.cleanNote;
  const bpo = rules.ballsPerOver ?? parsed.ballsPerOver;
  const wkts = rules.maxWickets ?? parsed.maxWickets;
  const dls = rules.dls !== undefined ? rules.dls : parsed.dls;

  const parts: string[] = [];
  if (cleanNote) parts.push(cleanNote);

  if (bpo || wkts) {
    const safeBpo = bpo && bpo > 0 ? bpo : 6;
    parts.push(wkts && wkts > 0 ? `[bpo=${safeBpo},w=${wkts}]` : `[bpo=${safeBpo}]`);
  }

  if (dls?.enabled) {
    const o1 = Math.max(1, Math.round(dls.originalOvers || 10));
    const r1 = Number((dls.inn1Resources || 100).toFixed(1));
    const r2 = Number((dls.inn2Resources || 100).toFixed(1));
    parts.push(`[dls=1,o1=${o1},r1=${r1},r2=${r2}]`);
  }

  return parts.length > 0 ? parts.join(' ') : null;
}

export function getMatchBallsPerOver(match?: {
  balls_per_over?: number | null;
  status_note?: string | null;
} | null): number {
  if (!match) return 6;
  if (match.balls_per_over && match.balls_per_over > 0) return match.balls_per_over;
  return parseMatchRules(match.status_note).ballsPerOver || 6;
}

export function getMatchMaxWickets(match?: {
  max_wickets?: number | null;
  status_note?: string | null;
} | null): number {
  if (!match) return 10;
  if (match.max_wickets && match.max_wickets > 0) return match.max_wickets;
  return parseMatchRules(match.status_note).maxWickets || 10;
}

export function getMatchDlsState(match?: { status_note?: string | null } | null): DlsState | null {
  if (!match) return null;
  return parseMatchRules(match.status_note).dls || null;
}
