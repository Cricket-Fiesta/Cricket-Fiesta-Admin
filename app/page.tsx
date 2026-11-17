import React from 'react';
import Link from 'next/link';
import { PlayCircle, ShieldCheck, Users, PlusCircle, Trophy, BarChart3 } from 'lucide-react';

export default function AdminDashboardPage() {
  return (
    <div className="space-y-8">
      {/* Header banner */}
      <div className="bg-gradient-to-r from-emerald-900/50 via-slate-900 to-blue-900/50 border border-slate-800 rounded-3xl p-8 shadow-2xl">
        <div className="max-w-3xl">
          <span className="text-xs uppercase tracking-widest font-bold text-emerald-400 bg-emerald-950/80 px-3 py-1 rounded-full border border-emerald-800/80">
            Tournament Management Console
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-white mt-4 tracking-tight">
            Campus Cricket Fiesta 🏏
          </h1>
          <p className="text-slate-300 mt-2 text-base leading-relaxed">
            Manage teams, upload official logos, register players with photos, create match fixtures, and score live matches ball-by-ball in real-time.
          </p>

          <div className="flex flex-wrap gap-3 mt-6">
            <Link
              href="/matches/new"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-xl shadow-lg transition"
            >
              <PlusCircle className="w-5 h-5" />
              Create Match
            </Link>
            <Link
              href="/teams/new"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold rounded-xl border border-slate-700 transition"
            >
              <ShieldCheck className="w-5 h-5 text-blue-400" />
              Add Team with Logo
            </Link>
            <Link
              href="/players/new"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold rounded-xl border border-slate-700 transition"
            >
              <Users className="w-5 h-5 text-purple-400" />
              Add Player with Photo
            </Link>
          </div>
        </div>
      </div>

      {/* Quick Navigation Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Link
          href="/matches"
          className="group bg-slate-900/80 border border-slate-800 hover:border-emerald-500/50 rounded-2xl p-6 transition duration-200 hover:shadow-xl hover:shadow-emerald-950/20"
        >
          <div className="w-12 h-12 rounded-xl bg-emerald-950/80 border border-emerald-800 flex items-center justify-center text-emerald-400 mb-4 group-hover:scale-105 transition">
            <PlayCircle className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold text-white mb-1">Live & Upcoming Matches</h2>
          <p className="text-sm text-slate-400">
            View scheduled games and launch the ball-by-ball live scoring console.
          </p>
        </Link>

        <Link
          href="/teams"
          className="group bg-slate-900/80 border border-slate-800 hover:border-blue-500/50 rounded-2xl p-6 transition duration-200 hover:shadow-xl hover:shadow-blue-950/20"
        >
          <div className="w-12 h-12 rounded-xl bg-blue-950/80 border border-blue-800 flex items-center justify-center text-blue-400 mb-4 group-hover:scale-105 transition">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold text-white mb-1">Teams & Logos</h2>
          <p className="text-sm text-slate-400">
            Manage participating campus teams, custom colors, and upload team emblems.
          </p>
        </Link>

        <Link
          href="/players"
          className="group bg-slate-900/80 border border-slate-800 hover:border-purple-500/50 rounded-2xl p-6 transition duration-200 hover:shadow-xl hover:shadow-purple-950/20"
        >
          <div className="w-12 h-12 rounded-xl bg-purple-950/80 border border-purple-800 flex items-center justify-center text-purple-400 mb-4 group-hover:scale-105 transition">
            <Users className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold text-white mb-1">Players & Photos</h2>
          <p className="text-sm text-slate-400">
            Manage squads, player roles, jersey numbers, and player profile avatars.
          </p>
        </Link>
      </div>

      {/* Image Storage Highlights */}
      <div className="bg-slate-900/50 border border-slate-800/80 rounded-2xl p-6">
        <h3 className="text-base font-semibold text-white flex items-center gap-2 mb-2">
          <Trophy className="w-5 h-5 text-amber-400" />
          Media & Asset Storage Guidelines
        </h3>
        <ul className="text-sm text-slate-400 space-y-1.5 list-disc pl-5">
          <li><strong>Team Logos:</strong> Recommended square aspect ratio (1:1), PNG or SVG format with transparent background.</li>
          <li><strong>Player Photos:</strong> Recommended headshot format, high resolution JPG or PNG, max 3MB each.</li>
          <li><strong>Cloud Storage:</strong> Automatically hosted on Supabase Storage bucket <code className="text-emerald-400 bg-slate-800 px-1 py-0.5 rounded">cricket-assets</code> with fast CDN caching.</li>
        </ul>
      </div>
    </div>
  );
}
