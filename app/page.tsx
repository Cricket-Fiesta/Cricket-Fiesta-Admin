import React from 'react';
import Link from 'next/link';
import { PlayCircle, ShieldCheck, Users, PlusCircle, Trophy } from 'lucide-react';

export default function AdminDashboardPage() {
  return (
    <div className="space-y-8">
      {/* Header banner */}
      <div className="bg-gradient-to-r from-blue-800 via-blue-700 to-blue-600 rounded-3xl p-8 shadow-lg text-white">
        <div className="max-w-3xl">
          <span className="text-xs uppercase tracking-widest font-bold text-blue-700 bg-white px-3 py-1 rounded-full">
            Tournament Management Console
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-white mt-4 tracking-tight">
            CSSA Cricket Tournament
          </h1>
          <p className="text-blue-100 mt-2 text-base leading-relaxed">
            Manage teams, upload official logos, register players with photos, create match fixtures, and score live matches ball-by-ball in real-time.
          </p>

          <div className="flex flex-wrap gap-3 mt-6">
            <Link
              href="/matches/new"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-white hover:bg-blue-50 text-blue-700 font-bold rounded-xl shadow transition"
            >
              <PlusCircle className="w-5 h-5" />
              Create Match
            </Link>
            <Link
              href="/teams/new"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-800/70 hover:bg-blue-900/80 text-white font-semibold rounded-xl border border-blue-400/40 transition"
            >
              <ShieldCheck className="w-5 h-5" />
              Add Team with Logo
            </Link>
            <Link
              href="/players/new"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-800/70 hover:bg-blue-900/80 text-white font-semibold rounded-xl border border-blue-400/40 transition"
            >
              <Users className="w-5 h-5" />
              Add Player with Photo
            </Link>
          </div>
        </div>
      </div>

      {/* Quick Navigation Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Link
          href="/matches"
          className="group bg-white border border-blue-100 hover:border-blue-400 rounded-2xl p-6 transition duration-200 shadow-sm hover:shadow-md"
        >
          <div className="w-12 h-12 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 mb-4 group-hover:bg-blue-600 group-hover:text-white transition">
            <PlayCircle className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold text-blue-950 mb-1">Live & Upcoming Matches</h2>
          <p className="text-sm text-slate-600">
            View scheduled games and launch the ball-by-ball live scoring console.
          </p>
        </Link>

        <Link
          href="/teams"
          className="group bg-white border border-blue-100 hover:border-blue-400 rounded-2xl p-6 transition duration-200 shadow-sm hover:shadow-md"
        >
          <div className="w-12 h-12 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 mb-4 group-hover:bg-blue-600 group-hover:text-white transition">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold text-blue-950 mb-1">Teams & Logos</h2>
          <p className="text-sm text-slate-600">
            Manage participating campus teams, custom colors, and upload team emblems.
          </p>
        </Link>

        <Link
          href="/players"
          className="group bg-white border border-blue-100 hover:border-blue-400 rounded-2xl p-6 transition duration-200 shadow-sm hover:shadow-md"
        >
          <div className="w-12 h-12 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 mb-4 group-hover:bg-blue-600 group-hover:text-white transition">
            <Users className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold text-blue-950 mb-1">Players & Photos</h2>
          <p className="text-sm text-slate-600">
            Manage squads, player roles, jersey numbers, and player profile avatars.
          </p>
        </Link>
      </div>

      {/* Image Storage Highlights */}
      <div className="bg-white border border-blue-100 rounded-2xl p-6 shadow-sm">
        <h3 className="text-base font-bold text-blue-950 flex items-center gap-2 mb-2">
          <Trophy className="w-5 h-5 text-blue-600" />
          Media & Asset Storage Guidelines
        </h3>
        <ul className="text-sm text-slate-600 space-y-1.5 list-disc pl-5">
          <li><strong className="text-blue-950">Team Logos:</strong> Recommended square aspect ratio (1:1), PNG or SVG format with transparent background.</li>
          <li><strong className="text-blue-950">Player Photos:</strong> Recommended headshot format, high resolution JPG or PNG, max 3MB each.</li>
          <li><strong className="text-blue-950">Cloud Storage:</strong> Automatically hosted on Supabase Storage bucket <code className="text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded font-semibold">cricket-assets</code> with fast CDN caching.</li>
        </ul>
      </div>
    </div>
  );
}
