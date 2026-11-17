import React from 'react';
import Link from 'next/link';
import { ShieldCheck, PlusCircle, Users, Trophy, PlayCircle } from 'lucide-react';

export default function Navbar() {
  return (
    <nav className="bg-slate-900 border-b border-slate-800 px-6 py-4 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto flex items-center justify-between">
        <Link href="/" className="flex items-center gap-3">
          <div className="bg-emerald-600 text-white p-2 rounded-lg font-bold">
            <Trophy className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-white tracking-wide">
              Cricket Fiesta <span className="text-emerald-400 text-xs px-2 py-0.5 rounded bg-emerald-950 border border-emerald-800">Admin Scorer</span>
            </h1>
            <p className="text-xs text-slate-400">Match Control & Scoring Console</p>
          </div>
        </Link>

        <div className="flex items-center gap-4 text-sm font-medium">
          <Link
            href="/matches"
            className="flex items-center gap-1.5 text-slate-300 hover:text-white px-3 py-1.5 rounded-lg hover:bg-slate-800 transition"
          >
            <PlayCircle className="w-4 h-4 text-emerald-400" />
            Matches
          </Link>
          <Link
            href="/teams"
            className="flex items-center gap-1.5 text-slate-300 hover:text-white px-3 py-1.5 rounded-lg hover:bg-slate-800 transition"
          >
            <ShieldCheck className="w-4 h-4 text-blue-400" />
            Teams
          </Link>
          <Link
            href="/players"
            className="flex items-center gap-1.5 text-slate-300 hover:text-white px-3 py-1.5 rounded-lg hover:bg-slate-800 transition"
          >
            <Users className="w-4 h-4 text-purple-400" />
            Players
          </Link>
          <Link
            href="/matches/new"
            className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white px-3.5 py-1.5 rounded-lg transition"
          >
            <PlusCircle className="w-4 h-4" />
            New Match
          </Link>
        </div>
      </div>
    </nav>
  );
}
