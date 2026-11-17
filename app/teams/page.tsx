'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { PlusCircle, ShieldCheck, RefreshCw } from 'lucide-react';
import { supabase } from '@/lib/supabaseClient';
import { Team } from '@/types/cricket';
import TeamLogo from '@/components/TeamLogo';

export default function TeamsPage() {
  const [teams, setTeams] = useState<Team[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchTeams = async () => {
    setLoading(true);
    const { data, error } = await supabase.from('teams').select('*').order('name');
    if (!error && data) {
      setTeams(data);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchTeams();
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-blue-400" />
            Tournament Teams
          </h1>
          <p className="text-sm text-slate-400">Registered campus cricket teams and official logos</p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={fetchTeams}
            className="p-2 text-slate-400 hover:text-white bg-slate-900 border border-slate-800 rounded-xl"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <Link
            href="/teams/new"
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-xl text-sm font-semibold transition"
          >
            <PlusCircle className="w-4 h-4" />
            Add Team
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-16 text-slate-500">Loading teams...</div>
      ) : teams.length === 0 ? (
        <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-12 text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-slate-800 flex items-center justify-center mx-auto text-slate-500">
            <ShieldCheck className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-bold text-white">No teams added yet</h3>
          <p className="text-sm text-slate-400 max-w-sm mx-auto">
            Get started by adding participating campus teams and uploading their team logos.
          </p>
          <Link
            href="/teams/new"
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white font-medium rounded-xl text-sm"
          >
            <PlusCircle className="w-4 h-4" />
            Add First Team
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {teams.map((team) => (
            <div
              key={team.id}
              className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex items-center gap-4 hover:border-slate-700 transition"
            >
              <TeamLogo
                name={team.name}
                shortName={team.short_name}
                logoUrl={team.logo_url}
                size={56}
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-white truncate text-base">{team.name}</h3>
                  <span className="text-xs px-2 py-0.5 rounded bg-slate-800 font-mono text-slate-300">
                    {team.short_name}
                  </span>
                </div>
                <div className="flex items-center gap-2 mt-1">
                  <div
                    className="w-3 h-3 rounded-full"
                    style={{ backgroundColor: team.color_code || '#2563EB' }}
                  />
                  <span className="text-xs text-slate-400">Team Color</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
