'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, PlayCircle, CheckCircle2, RotateCcw } from 'lucide-react';
import { supabase } from '@/lib/supabaseClient';
import { Match, Team, Delivery, ScorecardSummary } from '@/types/cricket';
import TeamLogo from '@/components/TeamLogo';
import ScoringPad from '@/components/ScoringPad';

export default function ScorerPage() {
  const params = useParams();
  const matchId = params.matchId as string;

  const [match, setMatch] = useState<Match | null>(null);
  const [teamA, setTeamA] = useState<Team | null>(null);
  const [teamB, setTeamB] = useState<Team | null>(null);
  const [scorecard, setScorecard] = useState<ScorecardSummary | null>(null);
  const [recentBalls, setRecentBalls] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Load match details & scorecard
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

        const [tA, tB, sc] = await Promise.all([
          supabase.from('teams').select('*').eq('id', matchData.team_a_id).single(),
          supabase.from('teams').select('*').eq('id', matchData.team_b_id).single(),
          supabase.from('scorecards').select('*').eq('match_id', matchId).maybeSingle(),
        ]);

        if (tA.data) setTeamA(tA.data);
        if (tB.data) setTeamB(tB.data);

        if (sc.data) {
          setScorecard(sc.data);
          if (sc.data.recent_balls) {
            setRecentBalls(sc.data.recent_balls.split(',').filter(Boolean));
          }
        } else {
          // Initialize new scorecard
          const initialScore: ScorecardSummary = {
            match_id: matchId,
            current_innings: 1,
            batting_team_id: matchData.team_a_id,
            bowling_team_id: matchData.team_b_id,
            runs: 0,
            wickets: 0,
            overs: 0.0,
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

  // Scoring a ball
  const handleScoreBall = async (payload: {
    batterRuns: number;
    extraRuns: number;
    extraType: 'wide' | 'no_ball' | 'bye' | 'leg_bye' | null;
    isWicket: boolean;
    wicketType?: string;
  }) => {
    if (!scorecard || !match) return;
    setSubmitting(true);

    try {
      const runsAdded = payload.batterRuns + payload.extraRuns;
      const isLegalBall = payload.extraType !== 'wide' && payload.extraType !== 'no_ball';

      // Calculate overs
      let currentOvers = scorecard.overs;
      let totalLegalBalls = Math.floor(currentOvers) * 6 + Math.round((currentOvers % 1) * 10);
      if (isLegalBall) {
        totalLegalBalls += 1;
      }
      const newOvers = Math.floor(totalLegalBalls / 6) + (totalLegalBalls % 6) / 10;

      // Ball tag for recent balls
      let ballTag = runsAdded.toString();
      if (payload.isWicket) ballTag = 'W';
      else if (payload.extraType === 'wide') ballTag = `${runsAdded}wd`;
      else if (payload.extraType === 'no_ball') ballTag = `${runsAdded}nb`;
      else if (payload.extraType === 'bye') ballTag = `${runsAdded}b`;
      else if (payload.extraType === 'leg_bye') ballTag = `${runsAdded}lb`;

      const updatedRecent = [...recentBalls, ballTag].slice(-12);
      setRecentBalls(updatedRecent);

      const updatedScorecard: ScorecardSummary = {
        ...scorecard,
        runs: scorecard.runs + runsAdded,
        wickets: scorecard.wickets + (payload.isWicket ? 1 : 0),
        overs: newOvers,
        striker_runs: scorecard.striker_runs + payload.batterRuns,
        striker_balls: scorecard.striker_balls + (isLegalBall ? 1 : 0),
        recent_balls: updatedRecent.join(','),
      };

      setScorecard(updatedScorecard);

      // Record delivery
      await supabase.from('deliveries').insert([
        {
          match_id: matchId,
          innings_id: matchId, // placeholder or match-innings id
          over_number: Math.floor(newOvers),
          ball_number: totalLegalBalls % 6 || 6,
          batter_runs: payload.batterRuns,
          extra_runs: payload.extraRuns,
          extra_type: payload.extraType,
          is_wicket: payload.isWicket,
          wicket_type: payload.wicketType || null,
        },
      ]);

      // Update or insert summary scorecard
      await supabase.from('scorecards').upsert(updatedScorecard);

      // Ensure match status is 'live'
      if (match.status !== 'live') {
        await supabase.from('matches').update({ status: 'live' }).eq('id', matchId);
        setMatch((prev) => (prev ? { ...prev, status: 'live' } : null));
      }
    } catch (err) {
      console.error('Error saving score:', err);
    } finally {
      setSubmitting(false);
    }
  };

  // Undo Ball
  const handleUndo = async () => {
    if (!recentBalls.length) return;
    setSubmitting(true);
    try {
      // Fetch and delete last delivery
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

        // Adjust local score
        const totalSub = (lastDelivery.batter_runs || 0) + (lastDelivery.extra_runs || 0);
        const subWicket = lastDelivery.is_wicket ? 1 : 0;

        if (scorecard) {
          const updatedScorecard: ScorecardSummary = {
            ...scorecard,
            runs: Math.max(0, scorecard.runs - totalSub),
            wickets: Math.max(0, scorecard.wickets - subWicket),
            recent_balls: newRecent.join(','),
          };
          setScorecard(updatedScorecard);
          await supabase.from('scorecards').upsert(updatedScorecard);
        }
      }
    } catch (err) {
      console.error('Error undoing ball:', err);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div className="text-center py-20 text-slate-500">Loading scoring console...</div>;
  }

  const battingTeam = scorecard?.batting_team_id === teamA?.id ? teamA : teamB;
  const bowlingTeam = scorecard?.batting_team_id === teamA?.id ? teamB : teamA;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <Link
          href="/matches"
          className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Matches
        </Link>
        <span className="text-xs px-3 py-1 rounded-full font-bold uppercase tracking-wider bg-red-500/20 text-red-400 border border-red-500/40 animate-pulse">
          LIVE SCORING
        </span>
      </div>

      {/* Main Live Score Display */}
      <div className="bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950/40 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-6 pb-6 border-b border-slate-800">
          <div className="flex items-center gap-4">
            <TeamLogo
              name={battingTeam?.name || 'Batting Team'}
              shortName={battingTeam?.short_name || 'BAT'}
              logoUrl={battingTeam?.logo_url}
              size={64}
            />
            <div>
              <span className="text-xs text-emerald-400 font-semibold tracking-wide uppercase">
                Batting (Innings {scorecard?.current_innings || 1})
              </span>
              <h2 className="text-2xl font-extrabold text-white">{battingTeam?.name}</h2>
              <span className="text-xs text-slate-400">vs {bowlingTeam?.name}</span>
            </div>
          </div>

          <div className="text-center sm:text-right">
            <div className="text-5xl font-black text-white tracking-tight">
              {scorecard?.runs ?? 0}
              <span className="text-emerald-400">/{scorecard?.wickets ?? 0}</span>
            </div>
            <div className="text-sm font-semibold text-slate-400 mt-1">
              Overs: <span className="text-white font-mono">{scorecard?.overs.toFixed(1) ?? '0.0'}</span> / {match?.total_overs || 20}
            </div>
          </div>
        </div>

        {/* Recent Balls Strip */}
        <div className="pt-4 flex items-center justify-between gap-4">
          <span className="text-xs text-slate-400 font-semibold uppercase">Recent Balls:</span>
          <div className="flex items-center gap-1.5 overflow-x-auto py-1">
            {recentBalls.length === 0 ? (
              <span className="text-xs text-slate-500 italic">No balls bowled in this session</span>
            ) : (
              recentBalls.map((b, idx) => (
                <span
                  key={idx}
                  className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold font-mono ${
                    b === 'W'
                      ? 'bg-red-600 text-white'
                      : b.includes('4')
                      ? 'bg-blue-600 text-white'
                      : b.includes('6')
                      ? 'bg-purple-600 text-white'
                      : 'bg-slate-800 text-slate-200 border border-slate-700'
                  }`}
                >
                  {b}
                </span>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Interactive Scoring Keypad */}
      <ScoringPad
        onScoreBall={handleScoreBall}
        onUndo={handleUndo}
        isSubmitting={submitting}
      />
    </div>
  );
}
