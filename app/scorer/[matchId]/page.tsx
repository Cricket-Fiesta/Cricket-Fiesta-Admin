'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  CloudRain,
  Play,
  Ban,
  SlidersHorizontal,
  Trophy,
  ArrowRightLeft,
  CheckCircle2,
  PauseCircle,
  Coins,
} from 'lucide-react';
import { supabase } from '@/lib/supabaseClient';
import { Match, Team, ScorecardSummary } from '@/types/cricket';
import TeamLogo from '@/components/TeamLogo';
import ScoringPad from '@/components/ScoringPad';

function oversToBalls(overs: number, ballsPerOver: number = 6): number {
  const wholeOvers = Math.floor(overs);
  const partialBalls = Math.round((overs - wholeOvers) * 10);
  return wholeOvers * ballsPerOver + partialBalls;
}

function ballsToOvers(balls: number, ballsPerOver: number = 6): number {
  const safeBalls = Math.max(0, balls);
  return Number((Math.floor(safeBalls / ballsPerOver) + (safeBalls % ballsPerOver) / 10).toFixed(1));
}

export default function ScorerPage() {
  const params = useParams();
  const matchId = params.matchId as string;

  const [match, setMatch] = useState<Match | null>(null);
  const [teamA, setTeamA] = useState<Team | null>(null);
  const [teamB, setTeamB] = useState<Team | null>(null);
  const [scorecard, setScorecard] = useState<ScorecardSummary | null>(null);
  const [recentBalls, setRecentBalls] = useState<string[]>([]);
  const [firstInningsSummary, setFirstInningsSummary] = useState<{
    teamName: string;
    runs: number;
    wickets: number;
    overs: number;
  } | null>(null);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);

  // Modals
  const [showPauseModal, setShowPauseModal] = useState(false);
  const [pauseReason, setPauseReason] = useState('Rain Delay');

  const [showSuspendModal, setShowSuspendModal] = useState(false);
  const [suspendReason, setSuspendReason] = useState('Match Suspended due to Rain');

  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [editOvers, setEditOvers] = useState(10);
  const [editMaxWickets, setEditMaxWickets] = useState(10);
  const [editTarget, setEditTarget] = useState<string>('');

  // Toss State
  const [tossWinnerId, setTossWinnerId] = useState<string>('');
  const [tossDecision, setTossDecision] = useState<'bat' | 'bowl' | ''>('');

  // Helpers to resolve teams based on toss
  const getTossWinnerTeam = () => {
    if (!tossWinnerId) return null;
    return tossWinnerId === teamA?.id ? teamA : teamB;
  };

  const getTossLoserTeam = () => {
    if (!tossWinnerId) return null;
    return tossWinnerId === teamA?.id ? teamB : teamA;
  };

  const getBattingFirstTeam = () => {
    if (!tossWinnerId || !tossDecision) return null;
    const winner = getTossWinnerTeam();
    const loser = getTossLoserTeam();
    return tossDecision === 'bat' ? winner : loser;
  };

  const getBowlingFirstTeam = () => {
    if (!tossWinnerId || !tossDecision) return null;
    const winner = getTossWinnerTeam();
    const loser = getTossLoserTeam();
    return tossDecision === 'bat' ? loser : winner;
  };

  // Safe helper to update matches table (gracefully handles optional columns)
  const updateMatchRecord = async (updates: Record<string, unknown>) => {
    let { error } = await supabase.from('matches').update(updates).eq('id', matchId);
    if (error && (error.message.includes('status_note') || error.message.includes('max_wickets'))) {
      const cleaned = { ...updates };
      delete cleaned.status_note;
      delete cleaned.max_wickets;
      const retry = await supabase.from('matches').update(cleaned).eq('id', matchId);
      error = retry.error;
    }
    return error;
  };

  useEffect(() => {
    async function loadMatchData() {
      setLoading(true);
      const { data: matchData } = await supabase
        .from('matches')
        .select('*')
        .eq('id', matchId)
        .single();

      if (matchData) {
        setMatch(matchData);
        setEditOvers(matchData.total_overs || 20);
        setEditMaxWickets(matchData.max_wickets || 10);
        if (matchData.toss_won_by) {
          setTossWinnerId(matchData.toss_won_by);
        }
        if (matchData.elected_to) {
          setTossDecision(matchData.elected_to as 'bat' | 'bowl');
        }

        const [tA, tB, sc, inn1] = await Promise.all([
          supabase.from('teams').select('*').eq('id', matchData.team_a_id).single(),
          supabase.from('teams').select('*').eq('id', matchData.team_b_id).single(),
          supabase.from('scorecards').select('*').eq('match_id', matchId).maybeSingle(),
          supabase
            .from('innings')
            .select('*')
            .eq('match_id', matchId)
            .eq('innings_number', 1)
            .maybeSingle(),
        ]);

        if (tA.data) setTeamA(tA.data);
        if (tB.data) setTeamB(tB.data);

        if (inn1.data) {
          const innTeam =
            inn1.data.batting_team_id === tA.data?.id ? tA.data : tB.data;
          setFirstInningsSummary({
            teamName: innTeam?.name || 'Team 1',
            runs: inn1.data.total_runs,
            wickets: inn1.data.total_wickets,
            overs: Number(inn1.data.total_overs_bowled || 0),
          });
        }

        if (sc.data) {
          setScorecard(sc.data);
          if (sc.data.target_runs) {
            setEditTarget(String(sc.data.target_runs));
          }
          let loadedBalls = sc.data.recent_balls
            ? sc.data.recent_balls.split(',').filter(Boolean)
            : [];

          const matchBpo = matchData.balls_per_over || 6;
          // Self-heal: If recent_balls was truncated by the old 12-ball cap, recover full delivery history
          const expectedBalls = oversToBalls(sc.data.overs, matchBpo);
          if (loadedBalls.length < expectedBalls) {
            try {
              const { data: allDels } = await supabase
                .from('deliveries')
                .select('*')
                .eq('match_id', matchId)
                .order('created_at', { ascending: true });

              if (allDels && allDels.length > 0) {
                const inn1Balls = inn1.data?.total_overs_bowled
                  ? oversToBalls(Number(inn1.data.total_overs_bowled), matchBpo)
                  : 0;
                const currentInningsDels =
                  sc.data.current_innings === 2 ? allDels.slice(inn1Balls) : allDels;

                if (currentInningsDels.length > loadedBalls.length) {
                  const reconstructed = currentInningsDels.map((del) => {
                    const totalRuns = (del.batter_runs || 0) + (del.extra_runs || 0);
                    if (del.is_wicket) return 'W';
                    if (del.extra_type === 'wide') return `${del.extra_runs || 1}wd`;
                    if (del.extra_type === 'no_ball') return `${del.extra_runs || 1}nb`;
                    if (del.extra_type === 'bye') return `${del.extra_runs || 1}b`;
                    if (del.extra_type === 'leg_bye') return `${del.extra_runs || 1}lb`;
                    return totalRuns.toString();
                  });

                  loadedBalls = reconstructed;
                  await supabase
                    .from('scorecards')
                    .update({ recent_balls: reconstructed.join(',') })
                    .eq('match_id', matchId);
                }
              }
            } catch (healErr) {
              console.warn('Delivery timeline heal notice:', healErr);
            }
          }

          setRecentBalls(loadedBalls);
        } else {
          const initialScore: ScorecardSummary = {
            match_id: matchId,
            current_innings: 1,
            batting_team_id: matchData.team_a_id,
            bowling_team_id: matchData.team_b_id,
            runs: 0,
            wickets: 0,
            overs: 0.0,
            target_runs: null,
            striker_runs: 0,
            striker_balls: 0,
            non_striker_runs: 0,
            non_striker_balls: 0,
            bowler_overs: 0.0,
            bowler_maidens: 0,
            bowler_runs: 0,
            bowler_wickets: 0,
            recent_balls: '',
          };
          setScorecard(initialScore);
        }
      }
      setLoading(false);
    }

    if (matchId) {
      loadMatchData();
    }
  }, [matchId]);

  const ballsPerOver = match?.balls_per_over || 6;
  const totalOvers = match?.total_overs || 20;
  const maxBalls = totalOvers * ballsPerOver;
  const maxWickets = match?.max_wickets || 10;

  const battingTeam = scorecard?.batting_team_id === teamA?.id ? teamA : teamB;
  const bowlingTeam = scorecard?.batting_team_id === teamA?.id ? teamB : teamA;

  const currentBallsBowled = scorecard ? oversToBalls(scorecard.overs, ballsPerOver) : 0;
  const isInnings1Complete =
    scorecard?.current_innings === 1 &&
    (currentBallsBowled >= maxBalls || (scorecard?.wickets ?? 0) >= maxWickets);

  const isMatchPaused = match?.status === 'paused';
  const isMatchSuspended = match?.status === 'suspended' || match?.status === 'abandoned';
  const isMatchCompleted = match?.status === 'completed';

  // Determine why scoring pad should be locked (if any)
  let lockedReason: string | null = null;
  if (isMatchCompleted) {
    lockedReason = `Match Completed — ${match?.win_margin || 'Result finalized'}`;
  } else if (isMatchSuspended) {
    lockedReason = `Match Suspended — ${match?.status_note || 'Resume match to continue scoring'}`;
  } else if (isMatchPaused) {
    lockedReason = `Match Paused (${match?.status_note || 'Rain Delay'}) — Click "Resume Match" when play restarts`;
  } else if (isInnings1Complete) {
    lockedReason = `1st Innings Completed! Target is ${(scorecard?.runs ?? 0) + 1} runs. Click "Start 2nd Innings" below to switch teams.`;
  }

  // Record a ball + auto check Innings 1 end & Innings 2 Winner!
  const handleScoreBall = async (payload: {
    batterRuns: number;
    extraRuns: number;
    extraType: 'wide' | 'no_ball' | 'bye' | 'leg_bye' | null;
    isWicket: boolean;
    wicketType?: string;
  }) => {
    if (!scorecard || !match || lockedReason) return;
    setSubmitting(true);
    setStatusFeedback(null);

    try {
      const runsAdded = payload.batterRuns + payload.extraRuns;
      const isLegalBall = payload.extraType !== 'wide' && payload.extraType !== 'no_ball';

      const prevBalls = oversToBalls(scorecard.overs, ballsPerOver);
      const newTotalBalls = isLegalBall ? prevBalls + 1 : prevBalls;
      const newOvers = ballsToOvers(newTotalBalls, ballsPerOver);
      const newRuns = scorecard.runs + runsAdded;
      const newWickets = scorecard.wickets + (payload.isWicket ? 1 : 0);

      let ballTag = runsAdded.toString();
      if (payload.isWicket) ballTag = 'W';
      else if (payload.extraType === 'wide') ballTag = `${runsAdded}wd`;
      else if (payload.extraType === 'no_ball') ballTag = `${runsAdded}nb`;
      else if (payload.extraType === 'bye') ballTag = `${runsAdded}b`;
      else if (payload.extraType === 'leg_bye') ballTag = `${runsAdded}lb`;

      const updatedRecent = [...recentBalls, ballTag];
      setRecentBalls(updatedRecent);

      let newTarget = scorecard.target_runs ?? null;

      // Check 1st innings completion
      const reachedEndOfInnings = newTotalBalls >= maxBalls || newWickets >= maxWickets;
      if (scorecard.current_innings === 1 && reachedEndOfInnings) {
        newTarget = newRuns + 1;
        setEditTarget(String(newTarget));
      }

      const updatedScorecard: ScorecardSummary = {
        ...scorecard,
        runs: newRuns,
        wickets: newWickets,
        overs: newOvers,
        target_runs: newTarget,
        striker_runs: scorecard.striker_runs + payload.batterRuns,
        striker_balls: scorecard.striker_balls + (isLegalBall ? 1 : 0),
        recent_balls: updatedRecent.join(','),
      };

      setScorecard(updatedScorecard);

      // Save ball delivery with accurate 0-indexed over number & ball number
      const currentOverIndex = Math.floor(prevBalls / ballsPerOver);
      const ballInOver = (prevBalls % ballsPerOver) + 1;

      await supabase.from('deliveries').insert([
        {
          match_id: matchId,
          over_number: currentOverIndex,
          ball_number: ballInOver,
          batter_runs: payload.batterRuns,
          extra_runs: payload.extraRuns,
          extra_type: payload.extraType,
          is_wicket: payload.isWicket,
          wicket_type: payload.wicketType || null,
        },
      ]);

      // Upsert live scorecard
      await supabase.from('scorecards').upsert(updatedScorecard);

      // Handle 1st innings completion summary save
      if (scorecard.current_innings === 1 && reachedEndOfInnings) {
        setFirstInningsSummary({
          teamName: battingTeam?.name || 'Team 1',
          runs: newRuns,
          wickets: newWickets,
          overs: newOvers,
        });

        await supabase.from('innings').delete().eq('match_id', matchId).eq('innings_number', 1);
        await supabase.from('innings').insert([
          {
            match_id: matchId,
            innings_number: 1,
            batting_team_id: scorecard.batting_team_id,
            bowling_team_id: scorecard.bowling_team_id,
            total_runs: newRuns,
            total_wickets: newWickets,
            total_overs_bowled: newOvers,
            is_completed: true,
          },
        ]);

        const note = `Innings Break — Target ${newTarget} runs`;
        await updateMatchRecord({ status: 'live', status_note: note });
        setMatch((prev) => (prev ? { ...prev, status: 'live', status_note: note } : null));
        setStatusFeedback(
          `1st Innings ended (${newWickets >= maxWickets ? 'All Out' : 'Overs Completed'}). Target set to ${newTarget} runs!`
        );
      }
      // Handle 2nd innings auto-winner decision!
      else if (scorecard.current_innings === 2 && scorecard.target_runs) {
        const target = scorecard.target_runs;
        let matchFinished = false;
        let winnerTeamId: string | null = null;
        let winMargin = '';

        if (newRuns >= target) {
          // Chasing team won!
          matchFinished = true;
          winnerTeamId = scorecard.batting_team_id;
          const wicketsRemaining = Math.max(1, maxWickets - newWickets);
          winMargin = `${battingTeam?.name || 'Batting Team'} won by ${wicketsRemaining} wicket${
            wicketsRemaining === 1 ? '' : 's'
          }`;
        } else if (reachedEndOfInnings) {
          // All out or overs completed before target
          matchFinished = true;
          if (newRuns === target - 1) {
            winnerTeamId = null;
            winMargin = 'Match Tied';
          } else {
            winnerTeamId = scorecard.bowling_team_id;
            const runDiff = target - 1 - newRuns;
            winMargin = `${bowlingTeam?.name || 'Bowling Team'} won by ${runDiff} run${
              runDiff === 1 ? '' : 's'
            }`;
          }
        }

        if (matchFinished) {
          await supabase.from('innings').delete().eq('match_id', matchId).eq('innings_number', 2);
          await supabase.from('innings').insert([
            {
              match_id: matchId,
              innings_number: 2,
              batting_team_id: scorecard.batting_team_id,
              bowling_team_id: scorecard.bowling_team_id,
              total_runs: newRuns,
              total_wickets: newWickets,
              total_overs_bowled: newOvers,
              is_completed: true,
            },
          ]);

          await updateMatchRecord({
            status: 'completed',
            winner_team_id: winnerTeamId,
            win_margin: winMargin,
            status_note: null,
          });
          setMatch((prev) =>
            prev
              ? {
                  ...prev,
                  status: 'completed',
                  winner_team_id: winnerTeamId || undefined,
                  win_margin: winMargin,
                  status_note: null,
                }
              : null
          );
          setStatusFeedback(`Match Finished! ${winMargin}`);

          // Automatically advance winner to downstream playoff fixture (Semi-Final / Final)
          if (winnerTeamId && match) {
            try {
              const { data: futureMatches } = await supabase
                .from('matches')
                .select('*')
                .eq('status', 'upcoming');

              if (futureMatches) {
                const mNum = match.match_number;
                const matchRef = `(match ${mNum})`.toLowerCase();
                const qfRef = `quarter-final ${mNum}`.toLowerCase();
                const sfRef = `semi-final ${mNum}`.toLowerCase();

                for (const fm of futureMatches) {
                  if (fm.team_a_id && fm.team_b_id) continue;
                  const note = (fm.status_note || '').toLowerCase();

                  const updates: any = {};
                  if (!fm.team_a_id) {
                    const slotA = (note.split('[')[1]?.split(']')[0]?.split(' vs ')[0] || '').toLowerCase();
                    if (slotA.includes(matchRef) || slotA.includes(qfRef) || slotA.includes(sfRef)) {
                      updates.team_a_id = winnerTeamId;
                    }
                  }
                  if (!fm.team_b_id) {
                    const slotB = (note.split('[')[1]?.split(']')[0]?.split(' vs ')[1] || '').toLowerCase();
                    if (slotB.includes(matchRef) || slotB.includes(qfRef) || slotB.includes(sfRef)) {
                      updates.team_b_id = winnerTeamId;
                    }
                  }

                  if (Object.keys(updates).length > 0) {
                    await supabase.from('matches').update(updates).eq('id', fm.id);
                  }
                }
              }
            } catch (advErr) {
              console.warn('Scorer playoff auto-advance notice:', advErr);
            }
          }
        } else if (match.status !== 'live') {
          await updateMatchRecord({ status: 'live', status_note: null });
          setMatch((prev) => (prev ? { ...prev, status: 'live', status_note: null } : null));
        }
      } else if (match.status !== 'live') {
        await updateMatchRecord({ status: 'live', status_note: null });
        setMatch((prev) => (prev ? { ...prev, status: 'live', status_note: null } : null));
      }
    } catch (err) {
      console.error('Error saving score:', err);
    } finally {
      setSubmitting(false);
    }
  };

  // Switch from 1st Innings to 2nd Innings
  const handleStartSecondInnings = async () => {
    if (!scorecard || !match) return;
    setSubmitting(true);
    try {
      const target = scorecard.target_runs || scorecard.runs + 1;

      // Ensure 1st innings summary is saved
      setFirstInningsSummary({
        teamName: battingTeam?.name || 'Team 1',
        runs: scorecard.runs,
        wickets: scorecard.wickets,
        overs: scorecard.overs,
      });

      await supabase.from('innings').delete().eq('match_id', matchId).eq('innings_number', 1);
      await supabase.from('innings').insert([
        {
          match_id: matchId,
          innings_number: 1,
          batting_team_id: scorecard.batting_team_id,
          bowling_team_id: scorecard.bowling_team_id,
          total_runs: scorecard.runs,
          total_wickets: scorecard.wickets,
          total_overs_bowled: scorecard.overs,
          is_completed: true,
        },
      ]);

      // Swap teams & reset for 2nd Innings
      const secondInningsCard: ScorecardSummary = {
        ...scorecard,
        current_innings: 2,
        batting_team_id: scorecard.bowling_team_id,
        bowling_team_id: scorecard.batting_team_id,
        runs: 0,
        wickets: 0,
        overs: 0.0,
        target_runs: target,
        striker_runs: 0,
        striker_balls: 0,
        non_striker_runs: 0,
        non_striker_balls: 0,
        bowler_overs: 0.0,
        bowler_maidens: 0,
        bowler_runs: 0,
        bowler_wickets: 0,
        recent_balls: '',
      };

      setScorecard(secondInningsCard);
      setRecentBalls([]);
      setEditTarget(String(target));

      await supabase.from('scorecards').upsert(secondInningsCard);
      await updateMatchRecord({
        current_innings: 2,
        status: 'live',
        status_note: null,
      });
      setMatch((prev) =>
        prev ? { ...prev, current_innings: 2, status: 'live', status_note: null } : null
      );
      setStatusFeedback(
        `2nd Innings started! ${bowlingTeam?.name || 'Team 2'} needs ${target} runs in ${totalOvers} overs.`
      );
    } catch (err) {
      console.error('Error starting 2nd innings:', err);
    } finally {
      setSubmitting(false);
    }
  };

  // Undo last ball (properly restores overs, runs, wickets & re-opens if accidentally ended)
  const handleUndo = async () => {
    if (!recentBalls.length || !scorecard) return;
    setSubmitting(true);
    setStatusFeedback(null);
    try {
      const { data: lastDelivery } = await supabase
        .from('deliveries')
        .select('*')
        .eq('match_id', matchId)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (lastDelivery) {
        await supabase.from('deliveries').delete().eq('id', lastDelivery.id);

        const newRecent = recentBalls.slice(0, -1);
        setRecentBalls(newRecent);

        const totalSub = (lastDelivery.batter_runs || 0) + (lastDelivery.extra_runs || 0);
        const subWicket = lastDelivery.is_wicket ? 1 : 0;
        const wasLegal =
          lastDelivery.extra_type !== 'wide' && lastDelivery.extra_type !== 'no_ball';

        const prevBalls = oversToBalls(scorecard.overs, ballsPerOver);
        const restoredBalls = wasLegal ? Math.max(0, prevBalls - 1) : prevBalls;
        const restoredOvers = ballsToOvers(restoredBalls, ballsPerOver);

        const updatedScorecard: ScorecardSummary = {
          ...scorecard,
          runs: Math.max(0, scorecard.runs - totalSub),
          wickets: Math.max(0, scorecard.wickets - subWicket),
          overs: restoredOvers,
          target_runs: scorecard.current_innings === 1 ? null : scorecard.target_runs,
          recent_balls: newRecent.join(','),
        };
        setScorecard(updatedScorecard);
        await supabase.from('scorecards').upsert(updatedScorecard);

        // If match was just marked completed on that ball, reopen to live
        if (match?.status === 'completed') {
          await updateMatchRecord({
            status: 'live',
            winner_team_id: null,
            win_margin: null,
            status_note: null,
          });
          setMatch((prev) =>
            prev
              ? {
                  ...prev,
                  status: 'live',
                  winner_team_id: undefined,
                  win_margin: undefined,
                  status_note: null,
                }
              : null
          );
        }
      }
    } catch (err) {
      console.error('Error undoing ball:', err);
    } finally {
      setSubmitting(false);
    }
  };

  // Confirm Toss & Start Match
  const handleConfirmTossAndStart = async () => {
    if (!tossWinnerId || !tossDecision) {
      alert('Please select who won the toss and whether they elected to Bat or Bowl.');
      return;
    }
    const firstBatting = getBattingFirstTeam();
    const firstBowling = getBowlingFirstTeam();
    if (!firstBatting || !firstBowling) return;

    setSubmitting(true);
    try {
      await updateMatchRecord({
        status: 'live',
        toss_won_by: tossWinnerId,
        elected_to: tossDecision,
        current_innings: 1,
        status_note: null,
      });

      const initialScore: ScorecardSummary = {
        match_id: matchId,
        current_innings: 1,
        batting_team_id: firstBatting.id,
        bowling_team_id: firstBowling.id,
        runs: 0,
        wickets: 0,
        overs: 0.0,
        target_runs: null,
        striker_runs: 0,
        striker_balls: 0,
        non_striker_runs: 0,
        non_striker_balls: 0,
        bowler_overs: 0.0,
        bowler_maidens: 0,
        bowler_runs: 0,
        bowler_wickets: 0,
        recent_balls: '',
      };

      await supabase.from('scorecards').upsert(initialScore);

      setScorecard(initialScore);
      setMatch((prev) =>
        prev
          ? {
              ...prev,
              status: 'live',
              toss_won_by: tossWinnerId,
              elected_to: tossDecision,
              current_innings: 1,
              status_note: null,
            }
          : null
      );

      setStatusFeedback(
        `Match is now LIVE! ${getTossWinnerTeam()?.name} won toss and elected to ${tossDecision}.`
      );
    } catch (err) {
      console.error('Error starting match with toss:', err);
      alert('Failed to start match. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  // Pause match (Rain Delay / Break)
  const handleConfirmPause = async () => {
    setSubmitting(true);
    const reason = pauseReason.trim() || 'Rain Delay';
    await updateMatchRecord({ status: 'paused', status_note: reason });
    setMatch((prev) => (prev ? { ...prev, status: 'paused', status_note: reason } : null));
    setShowPauseModal(false);
    setStatusFeedback(`Match paused: ${reason}`);
    setSubmitting(false);
  };

  // Resume match
  const handleResumeMatch = async () => {
    setSubmitting(true);
    await updateMatchRecord({ status: 'live', status_note: null });
    setMatch((prev) => (prev ? { ...prev, status: 'live', status_note: null } : null));
    setStatusFeedback('Match resumed! Scoring unlocked.');
    setSubmitting(false);
  };

  // Suspend / Abandon match
  const handleConfirmSuspend = async () => {
    setSubmitting(true);
    const reason = suspendReason.trim() || 'Match Suspended due to Rain';
    await updateMatchRecord({
      status: 'suspended',
      status_note: reason,
      win_margin: reason,
    });
    setMatch((prev) =>
      prev ? { ...prev, status: 'suspended', status_note: reason, win_margin: reason } : null
    );
    setShowSuspendModal(false);
    setStatusFeedback(`Match suspended: ${reason}`);
    setSubmitting(false);
  };

  // Save updated overs / max wickets / DLS target
  const handleSaveSettings = async () => {
    if (!match || !scorecard) return;
    setSubmitting(true);
    const safeOvers = Math.max(1, editOvers);
    const safeWickets = Math.max(1, editMaxWickets);

    await updateMatchRecord({
      total_overs: safeOvers,
      max_wickets: safeWickets,
    });

    setMatch((prev) =>
      prev ? { ...prev, total_overs: safeOvers, max_wickets: safeWickets } : null
    );

    if (scorecard.current_innings === 2 && editTarget.trim()) {
      const parsedTarget = parseInt(editTarget);
      if (!isNaN(parsedTarget) && parsedTarget > 0) {
        const updatedCard = { ...scorecard, target_runs: parsedTarget };
        setScorecard(updatedCard);
        await supabase.from('scorecards').upsert(updatedCard);
      }
    }

    setShowSettingsModal(false);
    setStatusFeedback(`Updated rules: ${safeOvers} Overs, Max ${safeWickets} Wickets.`);
    setSubmitting(false);
  };

  const timelineScrollRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (timelineScrollRef.current) {
      timelineScrollRef.current.scrollTo({
        left: timelineScrollRef.current.scrollWidth,
        behavior: 'smooth',
      });
    }
  }, [recentBalls.length]);

  // Helper to determine if a ball tag counts as legal (6 legal balls complete an over)
  const isLegalBallTag = (tag: string) => !tag.includes('wd') && !tag.includes('nb');

  // Group recent balls into chronological overs based on cricket rules (legal balls per over)
  const scorerOverGroups = React.useMemo(() => {
    if (!recentBalls || recentBalls.length === 0) return [];

    const groups: { overNumber: number; balls: string[] }[] = [];
    let currentOverNumber = 1;
    let currentOverBalls: string[] = [];
    let legalBallsInOver = 0;

    for (const tag of recentBalls) {
      currentOverBalls.push(tag);
      if (isLegalBallTag(tag)) {
        legalBallsInOver++;
      }
      if (legalBallsInOver === ballsPerOver) {
        groups.push({
          overNumber: currentOverNumber,
          balls: currentOverBalls,
        });
        currentOverNumber++;
        currentOverBalls = [];
        legalBallsInOver = 0;
      }
    }

    if (currentOverBalls.length > 0) {
      groups.push({
        overNumber: currentOverNumber,
        balls: currentOverBalls,
      });
    }

    return groups;
  }, [recentBalls, ballsPerOver]);

  if (loading) {
    return <div className="text-center py-20 text-slate-500">Loading scoring console...</div>;
  }

  const runsNeeded =
    scorecard?.current_innings === 2 && scorecard.target_runs
      ? Math.max(0, scorecard.target_runs - scorecard.runs)
      : null;
  const ballsRemaining = Math.max(0, maxBalls - currentBallsBowled);
  const reqRunRate =
    runsNeeded !== null && ballsRemaining > 0
      ? ((runsNeeded / ballsRemaining) * 6).toFixed(2)
      : '0.00';

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/matches"
          className="inline-flex items-center gap-2 text-sm font-semibold text-blue-700 hover:text-blue-900"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Matches
        </Link>

        <div className="flex items-center gap-2">
          <span className="text-xs px-3 py-1 rounded-full font-bold bg-white border border-blue-200 text-blue-900">
            {match?.match_number ? `Match #${match.match_number} • ` : ''}{totalOvers} Overs ({ballsPerOver}b/ov) • Max {maxWickets} Wickets
          </span>
          <span
            className={`text-xs px-3 py-1 rounded-full font-bold uppercase tracking-wider ${
              isMatchCompleted
                ? 'bg-blue-950 text-white'
                : isMatchSuspended
                ? 'bg-slate-700 text-white'
                : isMatchPaused
                ? 'bg-blue-100 text-blue-800 border border-blue-300'
                : 'bg-blue-600 text-white animate-pulse'
            }`}
          >
            {match?.status || 'LIVE'}
          </span>
        </div>
      </div>

      {/* Feedback Toast */}
      {statusFeedback && (
        <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 text-sm font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-blue-600 flex-shrink-0" />
          {statusFeedback}
        </div>
      )}

      {/* MANDATORY Toss Screen before starting match */}
      {match?.status === 'upcoming' ? (
        <div className="bg-white border-2 border-blue-200 rounded-3xl p-6 sm:p-10 shadow-lg space-y-6">
          <div className="text-center space-y-2 border-b border-blue-100 pb-5">
            <span className="text-xs font-black text-blue-700 bg-blue-50 border border-blue-200 px-3.5 py-1.5 rounded-full uppercase tracking-wider inline-flex items-center gap-1.5 shadow-sm">
              <Coins className="w-3.5 h-3.5 text-blue-600" />
              Pre-Match Toss Setup
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-blue-950">
              Match #{match.match_number ?? 1} • Who Won the Toss?
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 max-w-lg mx-auto">
              Match cannot be started until the coin toss winner and their batting or bowling decision are selected.
            </p>
          </div>

          <div className="space-y-6 max-w-xl mx-auto">
            {/* Step 1: Select Toss Winner */}
            <div>
              <label className="block text-xs font-extrabold uppercase tracking-wider text-blue-950 mb-2.5">
                Step 1: Who won the toss? *
              </label>
              <div className="grid grid-cols-2 gap-3.5">
                {/* Team A Button */}
                <button
                  type="button"
                  onClick={() => setTossWinnerId(teamA?.id || '')}
                  className={`p-4 rounded-2xl border-2 transition flex flex-col items-center gap-2.5 text-center ${
                    tossWinnerId === teamA?.id
                      ? 'border-blue-600 bg-blue-50 ring-2 ring-blue-300 shadow-md'
                      : 'border-slate-200 bg-white hover:border-blue-300'
                  }`}
                >
                  <TeamLogo
                    name={teamA?.name || 'Team A'}
                    shortName={teamA?.short_name || 'A'}
                    logoUrl={teamA?.logo_url}
                    size={52}
                  />
                  <div>
                    <h4 className="font-extrabold text-blue-950 text-sm sm:text-base">{teamA?.name}</h4>
                    <span className="text-xs text-blue-600 font-mono font-semibold">
                      {teamA?.short_name}
                    </span>
                  </div>
                </button>

                {/* Team B Button */}
                <button
                  type="button"
                  onClick={() => setTossWinnerId(teamB?.id || '')}
                  className={`p-4 rounded-2xl border-2 transition flex flex-col items-center gap-2.5 text-center ${
                    tossWinnerId === teamB?.id
                      ? 'border-blue-600 bg-blue-50 ring-2 ring-blue-300 shadow-md'
                      : 'border-slate-200 bg-white hover:border-blue-300'
                  }`}
                >
                  <TeamLogo
                    name={teamB?.name || 'Team B'}
                    shortName={teamB?.short_name || 'B'}
                    logoUrl={teamB?.logo_url}
                    size={52}
                  />
                  <div>
                    <h4 className="font-extrabold text-blue-950 text-sm sm:text-base">{teamB?.name}</h4>
                    <span className="text-xs text-blue-600 font-mono font-semibold">
                      {teamB?.short_name}
                    </span>
                  </div>
                </button>
              </div>
            </div>

            {/* Step 2: Elected to Bat or Bowl */}
            <div>
              <label className="block text-xs font-extrabold uppercase tracking-wider text-blue-950 mb-2.5">
                Step 2: Elected to (Bat or Bowl)? *
              </label>
              <div className="grid grid-cols-2 gap-3.5">
                <button
                  type="button"
                  onClick={() => setTossDecision('bat')}
                  className={`py-3.5 px-4 rounded-xl border-2 transition flex items-center justify-center gap-2 font-black text-sm ${
                    tossDecision === 'bat'
                      ? 'border-blue-600 bg-blue-600 text-white shadow-md'
                      : 'border-slate-200 bg-white text-blue-950 hover:border-blue-300'
                  }`}
                >
                  🏏 Bat First
                </button>
                <button
                  type="button"
                  onClick={() => setTossDecision('bowl')}
                  className={`py-3.5 px-4 rounded-xl border-2 transition flex items-center justify-center gap-2 font-black text-sm ${
                    tossDecision === 'bowl'
                      ? 'border-blue-600 bg-blue-600 text-white shadow-md'
                      : 'border-slate-200 bg-white text-blue-950 hover:border-blue-300'
                  }`}
                >
                  ⚾ Bowl First
                </button>
              </div>
            </div>

            {/* Dynamic Summary Preview */}
            {tossWinnerId && tossDecision ? (
              <div className="p-4 rounded-2xl bg-blue-50 border border-blue-200 text-center space-y-1.5 shadow-sm">
                <p className="text-sm font-black text-blue-950">
                  🪙 {getTossWinnerTeam()?.name} won the toss and elected to {tossDecision} first.
                </p>
                <p className="text-xs text-blue-700 font-semibold">
                  1st Innings: <strong className="text-blue-950 font-bold">{getBattingFirstTeam()?.name}</strong> will bat • <strong className="text-blue-950 font-bold">{getBowlingFirstTeam()?.name}</strong> will bowl
                </p>
              </div>
            ) : (
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-center text-xs text-slate-500 font-medium">
                ⚠️ Select both the Toss Winner and Bat/Bowl decision above to enable match start.
              </div>
            )}

            {/* Action Button: Strictly Disabled until both chosen */}
            <div className="pt-2">
              <button
                type="button"
                disabled={!tossWinnerId || !tossDecision || submitting}
                onClick={handleConfirmTossAndStart}
                className="w-full py-4 px-6 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed text-white font-black text-base rounded-2xl shadow-md transition flex items-center justify-center gap-2.5"
              >
                <Play className="w-5 h-5 fill-current" />
                {submitting
                  ? 'Starting Match...'
                  : !tossWinnerId || !tossDecision
                  ? 'Select Toss & Decision to Start Match'
                  : 'Confirm Toss & Start Match'}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Main Live Score Display */}
          <div className="bg-gradient-to-br from-blue-800 via-blue-700 to-blue-600 rounded-3xl p-6 sm:p-8 shadow-lg text-white space-y-5">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-6 pb-5 border-b border-blue-500/40">
              <div className="flex items-center gap-4">
                <TeamLogo
                  name={battingTeam?.name || 'Batting Team'}
                  shortName={battingTeam?.short_name || 'BAT'}
                  logoUrl={battingTeam?.logo_url}
                  size={64}
                  className="border-white"
                />
                <div>
                  <span className="text-xs text-blue-100 font-semibold tracking-wide uppercase">
                    Batting • Innings {scorecard?.current_innings || 1}
                  </span>
                  <h2 className="text-2xl font-extrabold text-white">{battingTeam?.name}</h2>
                  <span className="text-xs text-blue-200">vs {bowlingTeam?.name}</span>
                  {match?.toss_won_by && match?.elected_to && (
                    <div className="inline-flex items-center gap-1.5 bg-blue-900/60 border border-blue-400/40 px-2.5 py-0.5 rounded-full text-[11px] text-blue-100 mt-1.5 font-medium">
                      <span>🪙</span>
                      <span>
                        {(match.toss_won_by === teamA?.id ? teamA?.name : teamB?.name)} won toss & elected to {match.elected_to}
                      </span>
                    </div>
                  )}
                </div>
              </div>

          <div className="text-center sm:text-right">
            <div className="text-5xl font-black text-white tracking-tight">
              {scorecard?.runs ?? 0}
              <span className="text-blue-200">/{scorecard?.wickets ?? 0}</span>
            </div>
            <div className="text-sm font-semibold text-blue-100 mt-1">
              Overs:{' '}
              <span className="text-white font-mono">
                {scorecard?.overs.toFixed(1) ?? '0.0'}
              </span>{' '}
              / {totalOvers}
            </div>
          </div>
        </div>

        {/* 2nd Innings Target Strip */}
        {scorecard?.current_innings === 2 && scorecard.target_runs && (
          <div className="bg-blue-900/50 border border-blue-400/30 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
            <div>
              <span className="text-blue-200">Target: </span>
              <strong className="text-white font-extrabold">{scorecard.target_runs}</strong>
              {firstInningsSummary && (
                <span className="text-blue-200 ml-2">
                  ({firstInningsSummary.teamName}: {firstInningsSummary.runs}/
                  {firstInningsSummary.wickets} in {firstInningsSummary.overs.toFixed(1)} ov)
                </span>
              )}
            </div>
            {!isMatchCompleted && runsNeeded !== null && (
              <div className="font-bold text-white">
                Need {runsNeeded} run{runsNeeded === 1 ? '' : 's'} in {ballsRemaining} ball
                {ballsRemaining === 1 ? '' : 's'} • RRR: {reqRunRate}
              </div>
            )}
          </div>
        )}

        {/* Over Timeline Strip (Over by Over with Divider & Horizontal Scroll) */}
        <div className="pt-3 border-t border-blue-500/30 space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-blue-100 font-extrabold uppercase tracking-wider text-[11px] flex items-center gap-1.5">
              <span>Over Timeline</span>
              <span className="text-[10px] text-blue-300 font-normal lowercase">(swipe &rarr;)</span>
            </span>
            <span className="text-blue-200 text-xs font-semibold">
              <strong className="text-white font-mono">{scorecard?.overs.toFixed(1) ?? '0.0'}</strong> ovs bowled ({recentBalls.length} balls)
            </span>
          </div>

          {scorerOverGroups.length === 0 ? (
            <p className="text-xs text-blue-200 italic py-1">No balls bowled in this innings yet</p>
          ) : (
            <div ref={timelineScrollRef} className="w-full overflow-x-auto pb-2 pt-1 scroll-smooth">
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-max">
                {scorerOverGroups.map((group, gIdx) => (
                  <React.Fragment key={group.overNumber}>
                    {/* Over Box */}
                    <div
                      className={`flex flex-col items-center gap-1 flex-shrink-0 px-2 py-1.5 rounded-xl transition ${
                        gIdx === scorerOverGroups.length - 1 && !isMatchCompleted
                          ? 'bg-blue-900/60 border border-blue-400/40 ring-1 ring-blue-300/30'
                          : 'bg-blue-900/20 border border-blue-500/20'
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] text-blue-200 font-bold uppercase tracking-wider">
                          Ov {group.overNumber}
                        </span>
                        {gIdx === scorerOverGroups.length - 1 && !isMatchCompleted && (
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" title="Active Over" />
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        {group.balls.map((b, idx) => (
                          <span
                            key={idx}
                            className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold font-mono shadow-sm flex-shrink-0 ${
                              b === 'W'
                                ? 'bg-red-600 text-white border border-red-300 shadow-red-500/50'
                                : b.includes('6')
                                ? 'bg-white text-blue-900 border-2 border-white'
                                : b.includes('4')
                                ? 'bg-blue-500 text-white border border-blue-300'
                                : b.includes('wd') || b.includes('nb') || b.includes('b') || b.includes('lb')
                                ? 'bg-amber-500 text-white border border-amber-300 text-[10px]'
                                : 'bg-blue-800/80 text-white border border-blue-400/50'
                            }`}
                          >
                            {b}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Over Divider Line | between overs */}
                    {gIdx < scorerOverGroups.length - 1 && (
                      <div className="w-[1.5px] h-8 bg-blue-300/40 my-auto mx-1 flex-shrink-0" />
                    )}
                  </React.Fragment>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 1st Innings Completed Banner -> Switch to 2nd Innings */}
      {isInnings1Complete && !isMatchCompleted && !isMatchSuspended && (
        <div className="bg-white border-2 border-blue-600 rounded-2xl p-6 shadow-md flex flex-col sm:flex-row items-center justify-between gap-4">
          <div>
            <span className="text-xs font-extrabold uppercase tracking-wider text-blue-600">
              1st Innings Auto-Completed
            </span>
            <h3 className="text-xl font-black text-blue-950 mt-0.5">
              Target for {bowlingTeam?.name}: {(scorecard?.runs ?? 0) + 1} Runs
            </h3>
            <p className="text-sm text-slate-600 mt-1">
              {battingTeam?.name} finished on {scorecard?.runs}/{scorecard?.wickets} in{' '}
              {scorecard?.overs.toFixed(1)} overs. Ready to switch teams for 2nd Innings!
            </p>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={handleStartSecondInnings}
            className="inline-flex items-center gap-2 px-5 py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-md transition whitespace-nowrap disabled:opacity-50"
          >
            <ArrowRightLeft className="w-4 h-4" />
            Start 2nd Innings
          </button>
        </div>
      )}

      {/* Match Result Banner (Auto-Decided Winner) */}
      {isMatchCompleted && (
        <div className="bg-gradient-to-r from-blue-900 to-blue-700 text-white rounded-2xl p-6 shadow-md flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-white text-blue-700 flex items-center justify-center flex-shrink-0">
              <Trophy className="w-6 h-6" />
            </div>
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-blue-200">
                Match Completed
              </span>
              <h3 className="text-xl font-black text-white">
                {match?.win_margin || 'Match Finished'}
              </h3>
            </div>
          </div>
          <Link
            href="/matches"
            className="px-4 py-2 bg-white hover:bg-blue-50 text-blue-700 font-bold text-sm rounded-xl transition"
          >
            Back to Fixtures
          </Link>
        </div>
      )}

      {/* Paused / Rain Delay / Suspended Banner */}
      {(isMatchPaused || isMatchSuspended) && (
        <div className="bg-white border-2 border-blue-300 rounded-2xl p-5 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center flex-shrink-0">
              {isMatchSuspended ? <Ban className="w-5 h-5" /> : <CloudRain className="w-5 h-5" />}
            </div>
            <div>
              <h4 className="font-extrabold text-blue-950">
                {isMatchSuspended ? 'Match Suspended' : 'Match Paused'}
              </h4>
              <p className="text-sm text-slate-600">
                {match?.status_note || (isMatchSuspended ? 'Play suspended' : 'Rain Delay')}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={handleResumeMatch}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm rounded-xl shadow-sm transition"
          >
            <Play className="w-4 h-4 fill-white" />
            Resume Match
          </button>
        </div>
      )}

      {/* Match Control Bar: Pause (Rain Delay), Suspend, Adjust Overs/Wickets, Manual Switch */}
      {!isMatchCompleted && (
        <div className="bg-white border border-blue-100 rounded-2xl p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Match Controls
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {isMatchPaused || isMatchSuspended ? (
              <button
                type="button"
                disabled={submitting}
                onClick={handleResumeMatch}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white transition"
              >
                <Play className="w-3.5 h-3.5 fill-white" />
                Resume Play
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting}
                onClick={() => setShowPauseModal(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 transition"
              >
                <CloudRain className="w-3.5 h-3.5 text-blue-600" />
                Rain Delay / Pause
              </button>
            )}

            {!isMatchSuspended && (
              <button
                type="button"
                disabled={submitting}
                onClick={() => setShowSuspendModal(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-white hover:bg-blue-50 text-blue-950 border border-blue-200 transition"
              >
                <Ban className="w-3.5 h-3.5 text-blue-700" />
                Suspend Match
              </button>
            )}

            <button
              type="button"
              disabled={submitting}
              onClick={() => setShowSettingsModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-white hover:bg-blue-50 text-blue-700 border border-blue-200 transition"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Overs / Wickets
            </button>

            {scorecard?.current_innings === 1 && !isInnings1Complete && !isMatchSuspended && (
              <button
                type="button"
                disabled={submitting}
                onClick={handleStartSecondInnings}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-white hover:bg-blue-50 text-blue-700 border border-blue-200 transition"
              >
                <ArrowRightLeft className="w-3.5 h-3.5" />
                End 1st Innings
              </button>
            )}
          </div>
        </div>
      )}

      {/* Interactive Scoring Keypad */}
      <ScoringPad
        onScoreBall={handleScoreBall}
        onUndo={handleUndo}
        isSubmitting={submitting}
        lockedReason={lockedReason}
        canUndo={recentBalls.length > 0 && !isMatchPaused && !isMatchSuspended}
      />
        </>
      )}

      {/* Pause / Rain Delay Modal */}
      {showPauseModal && (
        <div className="fixed inset-0 bg-blue-950/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-blue-200 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <h4 className="text-lg font-extrabold text-blue-950 flex items-center gap-2">
              <PauseCircle className="w-5 h-5 text-blue-600" />
              Pause Match (Rain / Delay)
            </h4>
            <p className="text-xs text-slate-600">
              Select a reason. Audience phones will immediately show this delay notice.
            </p>
            <div className="flex flex-wrap gap-2">
              {['Rain Delay', 'Bad Light', 'Wet Outfield', 'Drinks Break', 'Innings Break'].map(
                (preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setPauseReason(preset)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition ${
                      pauseReason === preset
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-blue-50 text-blue-800 border-blue-200 hover:bg-blue-100'
                    }`}
                  >
                    {preset}
                  </button>
                )
              )}
            </div>
            <input
              type="text"
              value={pauseReason}
              onChange={(e) => setPauseReason(e.target.value)}
              placeholder="Custom delay reason..."
              className="w-full bg-white border border-blue-200 rounded-xl px-3.5 py-2.5 text-sm text-blue-950 focus:outline-none focus:border-blue-600"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowPauseModal(false)}
                className="px-4 py-2 rounded-xl text-sm font-semibold bg-blue-50 text-blue-800 hover:bg-blue-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmPause}
                className="px-5 py-2 rounded-xl text-sm font-bold bg-blue-600 text-white hover:bg-blue-700"
              >
                Pause Match
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Suspend / Abandon Modal */}
      {showSuspendModal && (
        <div className="fixed inset-0 bg-blue-950/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-blue-200 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <h4 className="text-lg font-extrabold text-blue-950 flex items-center gap-2">
              <Ban className="w-5 h-5 text-blue-800" />
              Suspend / Abandon Match
            </h4>
            <p className="text-xs text-slate-600">
              Use this if the match cannot continue (e.g. heavy rain). You can still resume later if needed.
            </p>
            <div className="flex flex-wrap gap-2">
              {[
                'Match Suspended due to Rain',
                'Match Abandoned — No Result',
                'Ground Unfit for Play',
              ].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setSuspendReason(preset)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition ${
                    suspendReason === preset
                      ? 'bg-blue-950 text-white border-blue-950'
                      : 'bg-blue-50 text-blue-800 border-blue-200 hover:bg-blue-100'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
            <input
              type="text"
              value={suspendReason}
              onChange={(e) => setSuspendReason(e.target.value)}
              placeholder="Suspension reason..."
              className="w-full bg-white border border-blue-200 rounded-xl px-3.5 py-2.5 text-sm text-blue-950 focus:outline-none focus:border-blue-600"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowSuspendModal(false)}
                className="px-4 py-2 rounded-xl text-sm font-semibold bg-blue-50 text-blue-800 hover:bg-blue-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmSuspend}
                className="px-5 py-2 rounded-xl text-sm font-bold bg-blue-950 text-white hover:bg-blue-900"
              >
                Confirm Suspend
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Match Settings Modal (Overs / Wickets / Rain-Shortened Target) */}
      {showSettingsModal && (
        <div className="fixed inset-0 bg-blue-950/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-blue-200 rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-2xl">
            <h4 className="text-lg font-extrabold text-blue-950 flex items-center gap-2">
              <SlidersHorizontal className="w-5 h-5 text-blue-600" />
              Adjust Match Limits
            </h4>
            <p className="text-xs text-slate-600">
              Adjust overs, max wickets, or rain-revised target (DLS) anytime.
            </p>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-blue-950 mb-1">
                  Total Overs per Innings
                </label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={editOvers}
                  onChange={(e) => setEditOvers(Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-full bg-white border border-blue-200 rounded-xl px-3.5 py-2 text-sm font-bold text-blue-950"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-blue-950 mb-1">
                  Max Wickets (All Out)
                </label>
                <input
                  type="number"
                  min={1}
                  max={15}
                  value={editMaxWickets}
                  onChange={(e) => setEditMaxWickets(Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-full bg-white border border-blue-200 rounded-xl px-3.5 py-2 text-sm font-bold text-blue-950"
                />
              </div>
              {scorecard?.current_innings === 2 && (
                <div>
                  <label className="block text-xs font-semibold text-blue-950 mb-1">
                    Revised Target Runs (Optional)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={editTarget}
                    onChange={(e) => setEditTarget(e.target.value)}
                    className="w-full bg-white border border-blue-200 rounded-xl px-3.5 py-2 text-sm font-bold text-blue-950"
                  />
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowSettingsModal(false)}
                className="px-4 py-2 rounded-xl text-sm font-semibold bg-blue-50 text-blue-800 hover:bg-blue-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveSettings}
                className="px-5 py-2 rounded-xl text-sm font-bold bg-blue-600 text-white hover:bg-blue-700"
              >
                Save Rules
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
