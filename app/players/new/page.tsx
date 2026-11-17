'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Save, Users } from 'lucide-react';
import { supabase } from '@/lib/supabaseClient';
import { Team } from '@/types/cricket';
import ImageUploader from '@/components/ImageUploader';

export default function NewPlayerPage() {
  const router = useRouter();
  const [teams, setTeams] = useState<Team[]>([]);
  const [teamId, setTeamId] = useState('');
  const [name, setName] = useState('');
  const [jerseyNumber, setJerseyNumber] = useState('');
  const [role, setRole] = useState<'Batsman' | 'Bowler' | 'All-Rounder' | 'Wicket-Keeper'>('Batsman');
  const [battingStyle, setBattingStyle] = useState('Right-hand bat');
  const [bowlingStyle, setBowlingStyle] = useState('');
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [isCaptain, setIsCaptain] = useState(false);
  const [isWicketKeeper, setIsWicketKeeper] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    async function loadTeams() {
      const { data } = await supabase.from('teams').select('*').order('name');
      if (data && data.length > 0) {
        setTeams(data);
        setTeamId(data[0].id);
      }
    }
    loadTeams();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !teamId) {
      setErrorMsg('Please enter player name and select a team.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    const { error } = await supabase.from('players').insert([
      {
        name: name.trim(),
        team_id: teamId,
        jersey_number: jerseyNumber ? parseInt(jerseyNumber) : null,
        role,
        batting_style: battingStyle,
        bowling_style: bowlingStyle || null,
        photo_url: photoUrl,
        is_captain: isCaptain,
        is_wicket_keeper: isWicketKeeper,
      },
    ]);

    if (error) {
      setErrorMsg(error.message);
      setSubmitting(false);
    } else {
      router.push('/players');
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <Link
        href="/players"
        className="inline-flex items-center gap-2 text-sm font-semibold text-blue-700 hover:text-blue-900"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Players
      </Link>

      <div className="bg-white border border-blue-100 rounded-2xl p-6 sm:p-8 space-y-6 shadow-sm">
        <div>
          <h1 className="text-2xl font-extrabold text-blue-950 flex items-center gap-2">
            <Users className="w-6 h-6 text-blue-600" />
            Add New Cricket Player
          </h1>
          <p className="text-sm text-slate-600">
            Register squad player details and upload their profile photo.
          </p>
        </div>

        {errorMsg && (
          <div className="p-3 bg-blue-50 border border-blue-300 rounded-xl text-blue-900 text-sm font-medium">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="p-4 bg-blue-50/50 rounded-xl border border-blue-100">
            <ImageUploader
              label="Player Profile Photo"
              folder="players"
              entityId={name.toLowerCase().replace(/\s+/g, '_') || 'player'}
              currentUrl={photoUrl}
              onUploadSuccess={(url) => setPhotoUrl(url)}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-blue-950 mb-1">
                Player Full Name *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Dasun Shanaka"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-white border border-blue-200 rounded-xl px-4 py-2.5 text-blue-950 placeholder-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-blue-950 mb-1">
                Assign Team *
              </label>
              <select
                required
                value={teamId}
                onChange={(e) => setTeamId(e.target.value)}
                className="w-full bg-white border border-blue-200 rounded-xl px-4 py-2.5 text-blue-950 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100 text-sm"
              >
                {teams.length === 0 ? (
                  <option value="">No teams found - Add team first</option>
                ) : (
                  teams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.short_name})
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-semibold text-blue-950 mb-1">
                Role
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as any)}
                className="w-full bg-white border border-blue-200 rounded-xl px-4 py-2.5 text-blue-950 text-sm focus:outline-none focus:border-blue-600"
              >
                <option value="Batsman">Batsman</option>
                <option value="Bowler">Bowler</option>
                <option value="All-Rounder">All-Rounder</option>
                <option value="Wicket-Keeper">Wicket-Keeper</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-blue-950 mb-1">
                Jersey Number
              </label>
              <input
                type="number"
                placeholder="e.g. 7"
                value={jerseyNumber}
                onChange={(e) => setJerseyNumber(e.target.value)}
                className="w-full bg-white border border-blue-200 rounded-xl px-4 py-2.5 text-blue-950 placeholder-slate-400 text-sm focus:outline-none focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-blue-950 mb-1">
                Batting Style
              </label>
              <select
                value={battingStyle}
                onChange={(e) => setBattingStyle(e.target.value)}
                className="w-full bg-white border border-blue-200 rounded-xl px-4 py-2.5 text-blue-950 text-sm focus:outline-none focus:border-blue-600"
              >
                <option value="Right-hand bat">Right-hand bat</option>
                <option value="Left-hand bat">Left-hand bat</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-blue-950 mb-1">
              Bowling Style (Optional)
            </label>
            <input
              type="text"
              placeholder="e.g. Right-arm fast-medium, Off-break"
              value={bowlingStyle}
              onChange={(e) => setBowlingStyle(e.target.value)}
              className="w-full bg-white border border-blue-200 rounded-xl px-4 py-2.5 text-blue-950 placeholder-slate-400 text-sm focus:outline-none focus:border-blue-600"
            />
          </div>

          <div className="flex items-center gap-6 pt-2">
            <label className="flex items-center gap-2 cursor-pointer text-sm font-medium text-blue-950">
              <input
                type="checkbox"
                checked={isCaptain}
                onChange={(e) => setIsCaptain(e.target.checked)}
                className="rounded border-blue-300 text-blue-600 focus:ring-blue-500 w-4 h-4"
              />
              Team Captain
            </label>

            <label className="flex items-center gap-2 cursor-pointer text-sm font-medium text-blue-950">
              <input
                type="checkbox"
                checked={isWicketKeeper}
                onChange={(e) => setIsWicketKeeper(e.target.checked)}
                className="rounded border-blue-300 text-blue-600 focus:ring-blue-500 w-4 h-4"
              />
              Wicket Keeper
            </label>
          </div>

          <div className="pt-4 border-t border-blue-100 flex justify-end gap-3">
            <Link
              href="/players"
              className="px-5 py-2.5 rounded-xl text-sm font-semibold text-blue-800 bg-blue-50 hover:bg-blue-100 transition"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={submitting || teams.length === 0}
              className="flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 transition shadow-sm disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              {submitting ? 'Saving...' : 'Save Player'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
