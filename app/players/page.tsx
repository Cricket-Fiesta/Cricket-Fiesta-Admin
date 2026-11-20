'use client';

import React, { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import {
  Users,
  RefreshCw,
  GraduationCap,
  Layers,
  Search,
  Shield,
  ShieldCheck,
} from 'lucide-react';
import { supabase } from '@/lib/supabaseClient';
import { Player, Team } from '@/types/cricket';
import PlayerAvatar from '@/components/PlayerAvatar';

interface PlayerWithTeam extends Player {
  teams?: Team;
}

const ACADEMIC_CATEGORIES = [
  '1st Year',
  '2nd Year',
  '3rd Year',
  '4th Year',
  'Staff / Alumni',
];

export default function PlayersPage() {
  const [players, setPlayers] = useState<PlayerWithTeam[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedRole, setSelectedRole] = useState<string>('all');

  const fetchPlayers = async () => {
    setLoading(true);
    let { data, error } = await supabase
      .from('players')
      .select('*, teams(id, name, short_name, academic_year)')
      .order('name');

    // Safe fallback: if 'academic_year' column does not exist on teams yet, query without it
    if (error && error.message?.toLowerCase().includes('academic_year')) {
      const retry = await supabase
        .from('players')
        .select('*, teams(id, name, short_name)')
        .order('name');
      data = retry.data;
      error = retry.error;
    }

    if (!error && data) {
      let storedYears: Record<string, string> = {};
      try {
        storedYears = JSON.parse(localStorage.getItem('cricket_fiesta_team_years') || '{}');
      } catch {}

      const merged = (data as any[]).map((p) => {
        if (p.teams) {
          const yr = p.teams.academic_year || storedYears[p.teams.id];
          return {
            ...p,
            teams: {
              ...p.teams,
              academic_year: yr || undefined,
            },
          };
        }
        return p;
      });

      setPlayers(merged);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchPlayers();
  }, []);

  // Filtered by Search & Role
  const filteredPlayers = useMemo(() => {
    return players.filter((p) => {
      const q = searchQuery.toLowerCase().trim();
      const matchSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.teams?.name && p.teams.name.toLowerCase().includes(q)) ||
        (p.teams?.short_name && p.teams.short_name.toLowerCase().includes(q)) ||
        (p.role && p.role.toLowerCase().includes(q));

      const matchRole = selectedRole === 'all' || p.role === selectedRole;

      return matchSearch && matchRole;
    });
  }, [players, searchQuery, selectedRole]);

  // Group players by team academic year
  const groupedPlayers = useMemo(() => {
    const groups: { [cat: string]: PlayerWithTeam[] } = {};
    ACADEMIC_CATEGORIES.forEach((cat) => {
      groups[cat] = [];
    });
    groups['Unassigned Year'] = [];

    filteredPlayers.forEach((p) => {
      const yr = p.teams?.academic_year?.trim();
      if (yr && groups[yr]) {
        groups[yr].push(p);
      } else {
        groups['Unassigned Year'].push(p);
      }
    });

    return groups;
  }, [filteredPlayers]);

  // Counts per Category
  const categoryCounts = useMemo(() => {
    const counts: { [cat: string]: number } = { all: players.length };
    ACADEMIC_CATEGORIES.forEach((cat) => {
      counts[cat] = players.filter((p) => p.teams?.academic_year?.trim() === cat).length;
    });
    counts['Unassigned Year'] = players.filter(
      (p) => !p.teams?.academic_year || !ACADEMIC_CATEGORIES.includes(p.teams.academic_year.trim())
    ).length;
    return counts;
  }, [players]);

  const unassignedCount = categoryCounts['Unassigned Year'] || 0;

  // Active categories to display
  const categoriesToDisplay = useMemo(() => {
    if (selectedCategory === 'all') {
      const list = [...ACADEMIC_CATEGORIES];
      if (groupedPlayers['Unassigned Year'] && groupedPlayers['Unassigned Year'].length > 0) {
        list.push('Unassigned Year');
      }
      return list;
    }
    return [selectedCategory];
  }, [selectedCategory, groupedPlayers]);

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs uppercase tracking-widest font-bold text-blue-700 bg-blue-100 px-2.5 py-0.5 rounded-full">
              Tournament Players Directory
            </span>
            <span className="text-xs font-extrabold text-blue-900 bg-blue-50 border border-blue-200 px-2.5 py-0.5 rounded-full">
              {players.length} Players Registered
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-blue-950 mt-1 flex items-center gap-2.5">
            <Users className="w-8 h-8 text-blue-600" />
            Players Categorized by Academic Year
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Registered tournament squad players categorized by their team&apos;s academic year and playing role.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={fetchPlayers}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-blue-700 hover:bg-blue-50 bg-white border border-blue-200 rounded-xl shadow-sm text-sm font-semibold transition"
            title="Refresh Players"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Unassigned Players Banner */}
      {unassignedCount > 0 && (
        <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm animate-fade-in">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-200 text-amber-900 flex items-center justify-center flex-shrink-0 font-black">
              ⚠️
            </div>
            <div>
              <h3 className="font-extrabold text-amber-950 text-sm sm:text-base">
                {unassignedCount} {unassignedCount === 1 ? 'Player belongs' : 'Players belong'} to Teams without an Academic Year!
              </h3>
              <p className="text-xs text-amber-900 mt-0.5 leading-relaxed">
                Assign the academic year to each team on the <strong>Teams</strong> page to sort players automatically into 1st Year, 2nd Year, 3rd Year, etc.
              </p>
            </div>
          </div>
          <Link
            href="/teams"
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl shadow-sm transition whitespace-nowrap self-start sm:self-auto"
          >
            <span>Assign Year in Teams →</span>
          </Link>
        </div>
      )}

      {/* Filter Tabs & Search Bar */}
      <div className="bg-white border border-blue-100 rounded-2xl p-4 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Year Category Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 no-scrollbar">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 whitespace-nowrap ${
                selectedCategory === 'all'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>All Years</span>
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-full font-black ${
                  selectedCategory === 'all' ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
                }`}
              >
                {categoryCounts['all']}
              </span>
            </button>

            {ACADEMIC_CATEGORIES.map((cat) => {
              const count = categoryCounts[cat] || 0;
              const isSelected = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 whitespace-nowrap ${
                    isSelected
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                  }`}
                >
                  <GraduationCap className="w-3.5 h-3.5" />
                  <span>{cat}</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-full font-black ${
                      isSelected ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}

            {categoryCounts['Unassigned Year'] > 0 && (
              <button
                type="button"
                onClick={() => setSelectedCategory('Unassigned Year')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 whitespace-nowrap ${
                  selectedCategory === 'Unassigned Year'
                    ? 'bg-amber-600 text-white shadow-sm'
                    : 'bg-amber-100 hover:bg-amber-200 text-amber-900'
                }`}
              >
                <span>⚠️ Unassigned Year</span>
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full font-black ${
                    selectedCategory === 'Unassigned Year' ? 'bg-white/20 text-white' : 'bg-amber-200 text-amber-900'
                  }`}
                >
                  {categoryCounts['Unassigned Year']}
                </span>
              </button>
            )}
          </div>

          {/* Role Filter & Search Box */}
          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
            <select
              value={selectedRole}
              onChange={(e) => setSelectedRole(e.target.value)}
              className="px-3 py-1.5 text-xs font-bold rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-600 cursor-pointer"
            >
              <option value="all">All Roles</option>
              <option value="Batsman">Batsman</option>
              <option value="Bowler">Bowler</option>
              <option value="All-Rounder">All-Rounder</option>
              <option value="Wicket-Keeper">Wicket-Keeper</option>
            </select>

            <div className="relative min-w-[200px] flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search player or team..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600 bg-slate-50 focus:bg-white"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      {loading ? (
        <div className="text-center py-16 text-slate-500">Loading categorized players...</div>
      ) : players.length === 0 ? (
        <div className="bg-white border border-blue-100 rounded-3xl p-12 text-center space-y-4 shadow-sm">
          <div className="w-16 h-16 rounded-full bg-blue-50 flex items-center justify-center mx-auto text-blue-600">
            <Users className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-bold text-blue-950">No players registered yet</h3>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Squad players will appear here categorized by academic year once teams register via the{' '}
            <strong>Cricket Fiesta Registration Portal</strong>.
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {categoriesToDisplay.map((category) => {
            const catPlayers = groupedPlayers[category] || [];
            if (catPlayers.length === 0 && selectedCategory === 'all') {
              // In "All" view, skip completely empty categories
              return null;
            }

            return (
              <section key={category} className="space-y-4">
                {/* Category Header Strip */}
                <div className="flex items-center justify-between pb-2.5 border-b border-blue-200/80">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center font-bold">
                      <GraduationCap className="w-4 h-4" />
                    </div>
                    <div>
                      <h2 className="text-base sm:text-lg font-extrabold text-blue-950 flex items-center gap-2">
                        <span>{category} Players</span>
                      </h2>
                    </div>
                  </div>

                  <span className="text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200 px-3 py-1 rounded-full shadow-sm">
                    {catPlayers.length} {catPlayers.length === 1 ? 'Player' : 'Players'}
                  </span>
                </div>

                {catPlayers.length === 0 ? (
                  <div className="p-6 bg-white/70 border border-dashed border-slate-200 rounded-2xl text-center text-xs text-slate-500">
                    No players registered under {category} yet.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                    {catPlayers.map((player) => (
                      <div
                        key={player.id}
                        className="bg-white border border-blue-100 rounded-2xl p-4 flex items-center gap-3.5 hover:border-blue-400 shadow-sm hover:shadow-md transition"
                      >
                        <PlayerAvatar
                          name={player.name}
                          photoUrl={player.photo_url}
                          size={52}
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5">
                            <h3 className="font-extrabold text-blue-950 truncate text-sm">
                              {player.name}
                            </h3>
                            {player.is_captain && (
                              <span className="text-[10px] font-bold bg-blue-600 text-white px-1.5 py-0.2 rounded">
                                C
                              </span>
                            )}
                            {player.is_wicket_keeper && (
                              <span className="text-[10px] font-bold bg-blue-100 text-blue-700 border border-blue-200 px-1.5 py-0.2 rounded">
                                WK
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="text-xs text-blue-700 font-bold bg-blue-50 px-2 py-0.2 rounded-md border border-blue-100">
                              {player.role}
                            </span>
                            {player.jersey_number && (
                              <span className="font-mono text-blue-700 font-semibold text-xs">
                                #{player.jersey_number}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center justify-between gap-1 mt-2 pt-1.5 border-t border-slate-100 text-[11px] text-slate-600">
                            <span className="font-medium truncate flex items-center gap-1">
                              <Shield className="w-3 h-3 text-blue-500 flex-shrink-0" />
                              <span className="truncate">{player.teams?.name || 'No team'}</span>
                            </span>
                            {player.teams?.short_name && (
                              <span className="font-mono font-bold text-blue-700 bg-slate-100 px-1 rounded flex-shrink-0">
                                {player.teams.short_name}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
