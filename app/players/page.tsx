'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { PlusCircle, Users, RefreshCw } from 'lucide-react';
import { supabase } from '@/lib/supabaseClient';
import { Player, Team } from '@/types/cricket';
import PlayerAvatar from '@/components/PlayerAvatar';

interface PlayerWithTeam extends Player {
  teams?: Team;
}

export default function PlayersPage() {
  const [players, setPlayers] = useState<PlayerWithTeam[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchPlayers = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('players')
      .select('*, teams(id, name, short_name)')
      .order('name');

    if (!error && data) {
      setPlayers(data);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchPlayers();
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <Users className="w-6 h-6 text-purple-400" />
            Tournament Players
          </h1>
          <p className="text-sm text-slate-400">Registered cricket squads and player profiles with photos</p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={fetchPlayers}
            className="p-2 text-slate-400 hover:text-white bg-slate-900 border border-slate-800 rounded-xl"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <Link
            href="/players/new"
            className="flex items-center gap-2 bg-purple-600 hover:bg-purple-500 text-white px-4 py-2 rounded-xl text-sm font-semibold transition"
          >
            <PlusCircle className="w-4 h-4" />
            Add Player
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-16 text-slate-500">Loading players...</div>
      ) : players.length === 0 ? (
        <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-12 text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-slate-800 flex items-center justify-center mx-auto text-slate-500">
            <Users className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-bold text-white">No players registered yet</h3>
          <p className="text-sm text-slate-400 max-w-sm mx-auto">
            Add team members, squad players, and upload their individual profile photos.
          </p>
          <Link
            href="/players/new"
            className="inline-flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white font-medium rounded-xl text-sm"
          >
            <PlusCircle className="w-4 h-4" />
            Add First Player
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {players.map((player) => (
            <div
              key={player.id}
              className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center gap-3.5 hover:border-slate-700 transition"
            >
              <PlayerAvatar
                name={player.name}
                photoUrl={player.photo_url}
                size={52}
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <h3 className="font-semibold text-white truncate text-sm">{player.name}</h3>
                  {player.is_captain && (
                    <span className="text-[10px] font-bold bg-amber-500/20 text-amber-400 border border-amber-500/40 px-1 rounded">
                      C
                    </span>
                  )}
                  {player.is_wicket_keeper && (
                    <span className="text-[10px] font-bold bg-blue-500/20 text-blue-400 border border-blue-500/40 px-1 rounded">
                      WK
                    </span>
                  )}
                </div>
                <p className="text-xs text-purple-400 font-medium">{player.role}</p>
                <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-400">
                  {player.teams?.name ? (
                    <span className="truncate">{player.teams.name}</span>
                  ) : (
                    <span>No team</span>
                  )}
                  {player.jersey_number && (
                    <span className="font-mono text-slate-500">#{player.jersey_number}</span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
