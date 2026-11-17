'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Save, PlayCircle } from 'lucide-react';
import { supabase } from '@/lib/supabaseClient';
import { Team } from '@/types/cricket';

export default function NewMatchPage() {
  const router = useRouter();
  const [teams, setTeams] = useState<Team[]>([]);
  const [teamAId, setTeamAId] = useState('');
  const [teamBId, setTeamBId] = useState('');
  const [totalOvers, setTotalOvers] = useState(20);
  const [venue, setVenue] = useState('Campus Ground');
  const [matchDate, setMatchDate] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    async function loadTeams() {
      const { data } = await supabase.from('teams').select('*').order('name');
      if (data && data.length >= 2) {
        setTeams(data);
        setTeamAId(data[0].id);
        setTeamBId(data[1].id);
      } else if (data) {
        setTeams(data);
      }
    }
    loadTeams();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (teamAId === teamBId) {
      setErrorMsg('Please select two distinct teams.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    const { data: newMatch, error } = await supabase
      .from('matches')
      .insert([
        {
          team_a_id: teamAId,
          team_b_id: teamBId,
          total_overs: totalOvers,
          venue: venue.trim(),
          match_date: matchDate ? new Date(matchDate).toISOString() : new Date().toISOString(),
          status: 'upcoming',
        },
      ])
      .select()
      .single();

    if (error) {
      setErrorMsg(error.message);
      setSubmitting(false);
    } else {
      router.push(`/matches`);
    }
  };

  return (
    <div className="max-w-xl mx-auto space-y-6">
      <Link
        href="/matches"
        className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Matches
      </Link>

      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <PlayCircle className="w-6 h-6 text-emerald-400" />
            Schedule Cricket Match
          </h1>
          <p className="text-sm text-slate-400">Set fixture between two teams and match overs.</p>
        </div>

        {errorMsg && (
          <div className="p-3 bg-red-950/60 border border-red-800 rounded-xl text-red-400 text-sm">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">
                Team A (Home) *
              </label>
              <select
                required
                value={teamAId}
                onChange={(e) => setTeamAId(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-white text-sm"
              >
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.short_name})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">
                Team B (Away) *
              </label>
              <select
                required
                value={teamBId}
                onChange={(e) => setTeamBId(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-white text-sm"
              >
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.short_name})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">
                Overs per Innings
              </label>
              <select
                value={totalOvers}
                onChange={(e) => setTotalOvers(parseInt(e.target.value))}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-white text-sm"
              >
                <option value={10}>T10 (10 Overs)</option>
                <option value={15}>15 Overs</option>
                <option value={20}>T20 (20 Overs)</option>
                <option value={50}>ODI (50 Overs)</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">
                Venue
              </label>
              <input
                type="text"
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-white text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">
              Match Date & Time
            </label>
            <input
              type="datetime-local"
              value={matchDate}
              onChange={(e) => setMatchDate(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-white text-sm"
            />
          </div>

          <div className="pt-4 border-t border-slate-800 flex justify-end gap-3">
            <Link
              href="/matches"
              className="px-5 py-2.5 rounded-xl text-sm font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 transition"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={submitting || teams.length < 2}
              className="flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-500 transition shadow-lg disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              {submitting ? 'Creating...' : 'Create Fixture'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
