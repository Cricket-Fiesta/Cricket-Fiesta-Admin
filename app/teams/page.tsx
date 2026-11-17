'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { PlusCircle, ShieldCheck, RefreshCw, Upload, Loader2 } from 'lucide-react';
import { supabase } from '@/lib/supabaseClient';
import { uploadAsset } from '@/lib/storage';
import { Team } from '@/types/cricket';
import TeamLogo from '@/components/TeamLogo';

export default function TeamsPage() {
  const [teams, setTeams] = useState<Team[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploadingTeamId, setUploadingTeamId] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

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

  const handleQuickLogoUpload = async (team: Team, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadError(null);
    setUploadingTeamId(team.id);

    const result = await uploadAsset(file, 'teams', team.short_name || team.id);
    if (result.url) {
      const { error } = await supabase
        .from('teams')
        .update({ logo_url: result.url })
        .eq('id', team.id);

      if (error) {
        setUploadError(`DB update failed: ${error.message}`);
      } else {
        setTeams((prev) =>
          prev.map((t) => (t.id === team.id ? { ...t, logo_url: result.url } : t))
        );
      }
    } else {
      setUploadError(result.error || 'Logo upload failed');
    }

    setUploadingTeamId(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-blue-950 flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-blue-600" />
            Tournament Teams
          </h1>
          <p className="text-sm text-slate-600">Registered CSSA cricket teams and official logos</p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={fetchTeams}
            className="p-2.5 text-blue-700 hover:bg-blue-50 bg-white border border-blue-200 rounded-xl shadow-sm transition"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <Link
            href="/teams/new"
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-xl text-sm font-semibold shadow-sm transition"
          >
            <PlusCircle className="w-4 h-4" />
            Add Team
          </Link>
        </div>
      </div>

      {uploadError && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm font-medium">
          {uploadError}
        </div>
      )}

      {loading ? (
        <div className="text-center py-16 text-slate-500">Loading teams...</div>
      ) : teams.length === 0 ? (
        <div className="bg-white border border-blue-100 rounded-2xl p-12 text-center space-y-4 shadow-sm">
          <div className="w-16 h-16 rounded-full bg-blue-50 flex items-center justify-center mx-auto text-blue-600">
            <ShieldCheck className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-bold text-blue-950">No teams added yet</h3>
          <p className="text-sm text-slate-600 max-w-sm mx-auto">
            Get started by adding participating CSSA teams and uploading their team logos.
          </p>
          <Link
            href="/teams/new"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl text-sm shadow-sm"
          >
            <PlusCircle className="w-4 h-4" />
            Add First Team
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {teams.map((team) => (
            <div
              key={team.id}
              className="bg-white border border-blue-100 rounded-2xl p-5 flex items-center gap-4 hover:border-blue-300 shadow-sm hover:shadow-md transition"
            >
              <TeamLogo
                key={team.logo_url || team.id}
                name={team.name}
                shortName={team.short_name}
                logoUrl={team.logo_url}
                size={56}
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-blue-950 truncate text-base">{team.name}</h3>
                  <span className="text-xs px-2 py-0.5 rounded bg-blue-50 border border-blue-200 font-mono font-bold text-blue-700">
                    {team.short_name}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 mt-2">
                  <div className="flex items-center gap-1.5">
                    <div
                      className="w-3 h-3 rounded-full border border-blue-200"
                      style={{ backgroundColor: team.color_code || '#2563EB' }}
                    />
                    <span className="text-xs text-slate-500">
                      {team.logo_url ? 'Logo saved' : 'No logo'}
                    </span>
                  </div>

                  <label className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 px-2.5 py-1 rounded-lg cursor-pointer transition">
                    {uploadingTeamId === team.id ? (
                      <>
                        <Loader2 className="w-3 h-3 animate-spin" />
                        Uploading
                      </>
                    ) : (
                      <>
                        <Upload className="w-3 h-3" />
                        {team.logo_url ? 'Change' : 'Upload Logo'}
                      </>
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleQuickLogoUpload(team, e)}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
