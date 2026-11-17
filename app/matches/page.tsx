'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { PlayCircle, PlusCircle, Trophy, RefreshCw } from 'lucide-react';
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
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <PlayCircle className="w-6 h-6 text-emerald-400" />
            Tournament Matches
          </h1>
          <p className="text-sm text-slate-400">Fixtures, live scoring console, and results</p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={fetchMatches}
            className="p-2 text-slate-400 hover:text-white bg-slate-900 border border-slate-800 rounded-xl"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <Link
            href="/matches/new"
            className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 rounded-xl text-sm font-semibold transition"
          >
            <PlusCircle className="w-4 h-4" />
            New Match
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-16 text-slate-500">Loading matches...</div>
      ) : matches.length === 0 ? (
        <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-12 text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-slate-800 flex items-center justify-center mx-auto text-slate-500">
            <Trophy className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-bold text-white">No matches scheduled</h3>
          <p className="text-sm text-slate-400 max-w-sm mx-auto">
            Schedule a match between two registered teams to start scoring.
          </p>
          <Link
            href="/matches/new"
            className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-medium rounded-xl text-sm"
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
              className="bg-slate-900 border border-slate-800 rounded-2xl p-5 hover:border-slate-700 transition flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="flex items-center gap-4 sm:gap-6">
                {/* Team A */}
                <div className="flex items-center gap-3 w-40">
                  <TeamLogo
                    name={match.team_a?.name || 'Team A'}
                    shortName={match.team_a?.short_name || 'A'}
                    logoUrl={match.team_a?.logo_url}
                    size={44}
                  />
                  <div>
                    <h4 className="font-bold text-white text-sm truncate">{match.team_a?.name}</h4>
                    <span className="text-xs text-slate-400 font-mono">{match.team_a?.short_name}</span>
                  </div>
                </div>

                <div className="px-2 py-1 rounded bg-slate-800 text-xs font-bold text-slate-400">
                  VS
                </div>

                {/* Team B */}
                <div className="flex items-center gap-3 w-40">
                  <TeamLogo
                    name={match.team_b?.name || 'Team B'}
                    shortName={match.team_b?.short_name || 'B'}
                    logoUrl={match.team_b?.logo_url}
                    size={44}
                  />
                  <div>
                    <h4 className="font-bold text-white text-sm truncate">{match.team_b?.name}</h4>
                    <span className="text-xs text-slate-400 font-mono">{match.team_b?.short_name}</span>
                  </div>
                </div>
              </div>

              {/* Status and Action */}
              <div className="flex items-center gap-4">
                <span
                  className={`text-xs px-2.5 py-1 rounded-full font-bold uppercase tracking-wider ${
                    match.status === 'live'
                      ? 'bg-red-500/20 text-red-400 border border-red-500/40 animate-pulse'
                      : match.status === 'completed'
                      ? 'bg-slate-800 text-slate-400'
                      : 'bg-blue-500/20 text-blue-400'
                  }`}
                >
                  {match.status}
                </span>

                <Link
                  href={`/scorer/${match.id}`}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow"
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
