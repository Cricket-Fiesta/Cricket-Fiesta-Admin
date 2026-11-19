'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { PlayCircle, PlusCircle, Trophy, RefreshCw, CloudRain, Ban } from 'lucide-react';
import { supabase } from '@/lib/supabaseClient';
import { Match, Team } from '@/types/cricket';
import TeamLogo from '@/components/TeamLogo';

interface MatchWithTeams extends Match {
  team_a: Team;
  team_b: Team;
}

export default function MatchesPage() {
  const [matches, setMatches] = useState<MatchWithTeams[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchMatches = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('matches')
      .select('*, team_a:team_a_id(*), team_b:team_b_id(*)')
      .order('match_date', { ascending: false });

    if (!error && data) {
      setMatches(data as any);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchMatches();
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-blue-950 flex items-center gap-2">
            <PlayCircle className="w-6 h-6 text-blue-600" />
            Tournament Matches
          </h1>
          <p className="text-sm text-slate-600">Fixtures, live scoring console, and results</p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={fetchMatches}
            className="p-2.5 text-blue-700 hover:bg-blue-50 bg-white border border-blue-200 rounded-xl shadow-sm transition"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <Link
            href="/matches/new"
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-xl text-sm font-semibold shadow-sm transition"
          >
            <PlusCircle className="w-4 h-4" />
            New Match
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-16 text-slate-500">Loading matches...</div>
      ) : matches.length === 0 ? (
        <div className="bg-white border border-blue-100 rounded-2xl p-12 text-center space-y-4 shadow-sm">
          <div className="w-16 h-16 rounded-full bg-blue-50 flex items-center justify-center mx-auto text-blue-600">
            <Trophy className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-bold text-blue-950">No matches scheduled</h3>
          <p className="text-sm text-slate-600 max-w-sm mx-auto">
            Schedule a match between two registered teams to start scoring.
          </p>
          <Link
            href="/matches/new"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl text-sm shadow-sm"
          >
            <PlusCircle className="w-4 h-4" />
            Schedule Match
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {matches.map((match) => (
            <div
              key={match.id}
              className="bg-white border border-blue-100 rounded-2xl p-5 hover:border-blue-300 shadow-sm hover:shadow-md transition flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="flex items-center gap-4 sm:gap-6">
                  <div className="flex items-center gap-3 w-40">
                    <TeamLogo
                      name={match.team_a?.name || 'Team A'}
                      shortName={match.team_a?.short_name || 'A'}
                      logoUrl={match.team_a?.logo_url}
                      size={44}
                    />
                    <div>
                      <h4 className="font-bold text-blue-950 text-sm truncate">{match.team_a?.name}</h4>
                      <span className="text-xs text-blue-600 font-mono font-semibold">{match.team_a?.short_name}</span>
                    </div>
                  </div>

                  <div className="px-2.5 py-1 rounded-lg bg-blue-50 border border-blue-200 text-xs font-extrabold text-blue-700">
                    VS
                  </div>

                  <div className="flex items-center gap-3 w-40">
                    <TeamLogo
                      name={match.team_b?.name || 'Team B'}
                      shortName={match.team_b?.short_name || 'B'}
                      logoUrl={match.team_b?.logo_url}
                      size={44}
                    />
                    <div>
                      <h4 className="font-bold text-blue-950 text-sm truncate">{match.team_b?.name}</h4>
                      <span className="text-xs text-blue-600 font-mono font-semibold">{match.team_b?.short_name}</span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span className="font-extrabold text-blue-900 bg-blue-50 px-2 py-0.5 rounded-md">
                    Match #{match.match_number ?? '—'}
                  </span>
                  <span>•</span>
                  <span>{match.total_overs} Overs</span>
                  <span>•</span>
                  <span>Max {match.max_wickets || 10} Wickets</span>
                  {match.win_margin && (
                    <>
                      <span>•</span>
                      <span className="font-bold text-blue-700">{match.win_margin}</span>
                    </>
                  )}
                  {match.status_note && (match.status === 'paused' || match.status === 'suspended') && (
                    <>
                      <span>•</span>
                      <span className="font-semibold text-blue-800">{match.status_note}</span>
                    </>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-3">
                <span
                  className={`text-xs px-3 py-1 rounded-full font-bold uppercase tracking-wider inline-flex items-center gap-1 ${
                    match.status === 'live'
                      ? 'bg-blue-600 text-white animate-pulse'
                      : match.status === 'paused'
                      ? 'bg-blue-100 text-blue-800 border border-blue-300'
                      : match.status === 'suspended' || match.status === 'abandoned'
                      ? 'bg-slate-200 text-slate-700'
                      : match.status === 'completed'
                      ? 'bg-blue-950 text-white'
                      : 'bg-blue-50 text-blue-700 border border-blue-200'
                  }`}
                >
                  {match.status === 'paused' && <CloudRain className="w-3.5 h-3.5" />}
                  {(match.status === 'suspended' || match.status === 'abandoned') && <Ban className="w-3.5 h-3.5" />}
                  {match.status}
                </span>

                <Link
                  href={`/scorer/${match.id}`}
                  className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-sm"
                >
                  <PlayCircle className="w-4 h-4" />
                  Open Scorer
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
