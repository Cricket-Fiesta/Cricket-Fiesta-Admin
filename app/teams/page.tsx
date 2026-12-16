'use client';

import React, { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import {
  ShieldCheck,
  RefreshCw,
  Upload,
  Loader2,
  GraduationCap,
  Layers,
  Search,
  ChevronDown,
  ChevronUp,
  Users,
} from 'lucide-react';
import { supabase } from '@/lib/supabaseClient';
import { uploadAsset } from '@/lib/storage';
import { Team, Player } from '@/types/cricket';
import TeamLogo from '@/components/TeamLogo';

const ACADEMIC_CATEGORIES = [
  '1st Year',
  '2nd Year',
  '3rd Year',
  '4th Year',
  'Staff / Alumni',
];

export default function TeamsPage() {
  const [teams, setTeams] = useState<Team[]>([]);
  const [playersByTeam, setPlayersByTeam] = useState<Record<string, Player[]>>({});
  const [expandedTeams, setExpandedTeams] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [uploadingTeamId, setUploadingTeamId] = useState<string | null>(null);
  const [updatingYearTeamId, setUpdatingYearTeamId] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [copiedSql, setCopiedSql] = useState(false);

  const fetchTeams = async () => {
    setLoading(true);
    const [teamsRes, playersRes] = await Promise.all([
      supabase.from('teams').select('*').order('name'),
      supabase.from('players').select('*').order('created_at', { ascending: true }),
    ]);

    if (!teamsRes.error && teamsRes.data) {
      let storedYears: Record<string, string> = {};
      try {
        storedYears = JSON.parse(localStorage.getItem('cricket_fiesta_team_years') || '{}');
      } catch {}

      const merged = teamsRes.data.map((t) => ({
        ...t,
        academic_year: t.academic_year || storedYears[t.id] || undefined,
      }));
      setTeams(merged);
    }

    if (!playersRes.error && playersRes.data) {
      const grouped: Record<string, Player[]> = {};
      playersRes.data.forEach((p: Player) => {
        if (!grouped[p.team_id]) {
          grouped[p.team_id] = [];
        }
        grouped[p.team_id].push(p);
      });
      Object.keys(grouped).forEach((tid) => {
        grouped[tid].sort((a, b) => (a.jersey_number ?? 999) - (b.jersey_number ?? 999));
      });
      setPlayersByTeam(grouped);
    }

    setLoading(false);
  };

  const toggleTeamDropdown = (teamId: string) => {
    setExpandedTeams((prev) => ({
      ...prev,
      [teamId]: !prev[teamId],
    }));
  };

  const toggleAllDropdowns = (expand: boolean) => {
    const next: Record<string, boolean> = {};
    teams.forEach((t) => {
      next[t.id] = expand;
    });
    setExpandedTeams(next);
  };

  useEffect(() => {
    fetchTeams();
  }, []);

  const handleUpdateAcademicYear = async (teamId: string, newYear: string) => {
    setUpdatingYearTeamId(teamId);
    setUploadError(null);
    const val = newYear.trim() || null;

    // 1. Save to local storage cache so it ALWAYS works instantly in UI
    try {
      const stored = JSON.parse(localStorage.getItem('cricket_fiesta_team_years') || '{}');
      if (val) {
        stored[teamId] = val;
      } else {
        delete stored[teamId];
      }
      localStorage.setItem('cricket_fiesta_team_years', JSON.stringify(stored));
    } catch {}

    // 2. Immediately update local state in React
    setTeams((prev) =>
      prev.map((t) => (t.id === teamId ? { ...t, academic_year: val || undefined } : t))
    );

    // 3. Try to save to Supabase DB as well
    const { error } = await supabase
      .from('teams')
      .update({ academic_year: val })
      .eq('id', teamId);

    if (error) {
      if (error.message?.toLowerCase().includes('academic_year')) {
        setUploadError(
          '✓ Batch assigned! (Saved in local cache. To sync across all devices, execute ALTER TABLE teams ADD COLUMN IF NOT EXISTS academic_year VARCHAR(50); in Supabase SQL Editor.)'
        );
      } else {
        setUploadError(`Supabase notice: ${error.message}`);
      }
    }
    setUpdatingYearTeamId(null);
  };

  const handleCopySql = () => {
    navigator.clipboard.writeText('ALTER TABLE teams ADD COLUMN IF NOT EXISTS academic_year VARCHAR(50);');
    setCopiedSql(true);
    setTimeout(() => setCopiedSql(false), 3000);
  };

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

  // Filtered by Search
  const filteredTeams = useMemo(() => {
    return teams.filter((t) => {
      const q = searchQuery.toLowerCase().trim();
      const matchSearch =
        !q ||
        t.name.toLowerCase().includes(q) ||
        t.short_name.toLowerCase().includes(q) ||
        (t.academic_year && t.academic_year.toLowerCase().includes(q));
      return matchSearch;
    });
  }, [teams, searchQuery]);

  // Group teams by academic year
  const groupedTeams = useMemo(() => {
    const groups: { [cat: string]: Team[] } = {};
    ACADEMIC_CATEGORIES.forEach((cat) => {
      groups[cat] = [];
    });
    groups['Unassigned Year'] = [];

    filteredTeams.forEach((t) => {
      const yr = t.academic_year?.trim();
      if (yr && groups[yr]) {
        groups[yr].push(t);
      } else {
        groups['Unassigned Year'].push(t);
      }
    });

    return groups;
  }, [filteredTeams]);

  // Counts per Category
  const categoryCounts = useMemo(() => {
    const counts: { [cat: string]: number } = { all: teams.length };
    ACADEMIC_CATEGORIES.forEach((cat) => {
      counts[cat] = teams.filter((t) => t.academic_year?.trim() === cat).length;
    });
    counts['Unassigned Year'] = teams.filter(
      (t) => !t.academic_year || !ACADEMIC_CATEGORIES.includes(t.academic_year.trim())
    ).length;
    return counts;
  }, [teams]);

  const unassignedCount = categoryCounts['Unassigned Year'] || 0;

  // Active categories to display
  const categoriesToDisplay = useMemo(() => {
    if (selectedCategory === 'all') {
      const list = [...ACADEMIC_CATEGORIES];
      if (groupedTeams['Unassigned Year'] && groupedTeams['Unassigned Year'].length > 0) {
        list.push('Unassigned Year');
      }
      return list;
    }
    return [selectedCategory];
  }, [selectedCategory, groupedTeams]);

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs uppercase tracking-widest font-bold text-blue-700 bg-blue-100 px-2.5 py-0.5 rounded-full">
              Tournament Teams Directory
            </span>
            <span className="text-xs font-extrabold text-blue-900 bg-blue-50 border border-blue-200 px-2.5 py-0.5 rounded-full">
              {teams.length} Teams Registered
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-blue-950 mt-1 flex items-center gap-2.5">
            <ShieldCheck className="w-8 h-8 text-blue-600" />
            Teams Categorized by Academic Year
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Registered CSSA cricket teams grouped by batch / academic year with official logos and branding.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {teams.length > 0 && (
            <button
              type="button"
              onClick={() => {
                const allExpanded = teams.every((t) => expandedTeams[t.id]);
                toggleAllDropdowns(!allExpanded);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-slate-700 hover:text-blue-700 hover:bg-blue-50 bg-white border border-slate-200 rounded-xl shadow-xs text-xs font-bold transition"
            >
              <Users className="w-3.5 h-3.5 text-blue-600" />
              <span>{teams.every((t) => expandedTeams[t.id]) ? 'Collapse All Squads' : 'Expand All Squads'}</span>
            </button>
          )}
          <button
            onClick={fetchTeams}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-blue-700 hover:bg-blue-50 bg-white border border-blue-200 rounded-xl shadow-sm text-xs font-semibold transition"
            title="Refresh Teams"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* SQL Migration / Unassigned Teams Banner */}
      {unassignedCount > 0 && (
        <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm animate-fade-in">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-amber-800 bg-amber-200/80 px-2.5 py-0.5 rounded-full">
                Action Needed
              </span>
              <h3 className="font-extrabold text-amber-950 text-sm sm:text-base">
                {unassignedCount} {unassignedCount === 1 ? 'Team has' : 'Teams have'} no Academic Year assigned
              </h3>
            </div>
            <p className="text-xs text-amber-900 max-w-2xl leading-relaxed">
              These teams were saved without an Academic Year (batch) because the Supabase column was not added yet.
              You can assign their batch using the <strong>Academic Year dropdown</strong> on each card below, or run this 1-line query in Supabase:
            </p>
            <div className="flex items-center gap-2 pt-1 flex-wrap">
              <code className="text-[11px] font-mono bg-white text-blue-950 border border-amber-300 px-3 py-1 rounded-lg font-bold select-all">
                ALTER TABLE teams ADD COLUMN IF NOT EXISTS academic_year VARCHAR(50);
              </code>
              <button
                type="button"
                onClick={handleCopySql}
                className="text-xs font-bold px-2.5 py-1 bg-amber-200 hover:bg-amber-300 text-amber-900 rounded-lg transition"
              >
                {copiedSql ? '✓ Copied SQL!' : 'Copy SQL'}
              </button>
              <a
                href="https://supabase.com/dashboard/project/xsdzrwdxjnqrlawutxvc/sql/new"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition shadow-sm"
              >
                <span>Open Supabase SQL Editor ↗</span>
              </a>
            </div>
          </div>
        </div>
      )}

      {uploadError && (
        <div
          className={`p-3.5 rounded-xl text-xs font-semibold flex items-center justify-between gap-3 animate-fade-in ${
            uploadError.startsWith('✓')
              ? 'bg-emerald-50 border border-emerald-300 text-emerald-900'
              : 'bg-red-50 border border-red-200 text-red-700'
          }`}
        >
          <span>{uploadError}</span>
          <button
            type="button"
            onClick={() => setUploadError(null)}
            className="text-slate-400 hover:text-slate-600 font-bold px-2"
          >
            ✕
          </button>
        </div>
      )}

      {/* Filter Tabs & Search Bar */}
      <div className="bg-white border border-blue-100 rounded-2xl p-4 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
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

          {/* Search Box */}
          <div className="relative min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search team or code..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600 bg-slate-50 focus:bg-white"
            />
          </div>
        </div>
      </div>

      {/* Main Content */}
      {loading ? (
        <div className="text-center py-16 text-slate-500">Loading categorized teams...</div>
      ) : teams.length === 0 ? (
        <div className="bg-white border border-blue-100 rounded-3xl p-12 text-center space-y-4 shadow-sm">
          <div className="w-16 h-16 rounded-full bg-blue-50 flex items-center justify-center mx-auto text-blue-600">
            <ShieldCheck className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-bold text-blue-950">No teams registered yet</h3>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Teams will automatically appear here categorized by academic year once submitted by players through the{' '}
            <strong>Cricket Fiesta Registration Portal</strong>.
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {categoriesToDisplay.map((category) => {
            const catTeams = groupedTeams[category] || [];
            if (catTeams.length === 0 && selectedCategory === 'all') {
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
                        <span>{category} Teams</span>
                      </h2>
                    </div>
                  </div>

                  <span className="text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200 px-3 py-1 rounded-full shadow-sm">
                    {catTeams.length} {catTeams.length === 1 ? 'Team' : 'Teams'}
                  </span>
                </div>

                {catTeams.length === 0 ? (
                  <div className="p-6 bg-white/70 border border-dashed border-slate-200 rounded-2xl text-center text-xs text-slate-500">
                    No teams registered under {category} yet.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {catTeams.map((team) => {
                      const teamPlayers = playersByTeam[team.id] || [];
                      const isExpanded = Boolean(expandedTeams[team.id]);

                      return (
                        <div
                          key={team.id}
                          className="bg-white border border-blue-100 rounded-2xl p-4 sm:p-5 flex flex-col justify-between hover:border-blue-400 shadow-sm hover:shadow-md transition"
                        >
                          <div className="flex items-start gap-3.5">
                            <TeamLogo
                              key={team.logo_url || team.id}
                              name={team.name}
                              shortName={team.short_name}
                              logoUrl={team.logo_url}
                              size={52}
                            />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <h3 className="font-extrabold text-blue-950 truncate text-sm sm:text-base">
                                  {team.name}
                                </h3>
                                <span className="text-xs px-2 py-0.5 rounded bg-blue-50 border border-blue-200 font-mono font-bold text-blue-700">
                                  {team.short_name}
                                </span>
                              </div>

                              <div className="flex items-center gap-1.5 mt-1.5">
                                <GraduationCap className="w-3.5 h-3.5 text-blue-600 flex-shrink-0" />
                                <select
                                  value={team.academic_year || ''}
                                  disabled={updatingYearTeamId === team.id}
                                  onChange={(e) => handleUpdateAcademicYear(team.id, e.target.value)}
                                  className={`text-xs font-bold rounded-lg px-2 py-1 border transition cursor-pointer max-w-full ${
                                    team.academic_year
                                      ? 'bg-blue-50 text-blue-900 border-blue-200 hover:border-blue-400'
                                      : 'bg-amber-100 text-amber-950 border-amber-400 font-black'
                                  }`}
                                  title="Assign or change academic year"
                                >
                                  <option value="">⚠️ Assign Batch Year...</option>
                                  {ACADEMIC_CATEGORIES.map((cat) => (
                                    <option key={cat} value={cat}>
                                      {cat}
                                    </option>
                                  ))}
                                </select>
                                {updatingYearTeamId === team.id && (
                                  <Loader2 className="w-3.5 h-3.5 text-blue-600 animate-spin flex-shrink-0" />
                                )}
                              </div>

                              <div className="flex items-center justify-between gap-2 mt-2 pt-2 border-t border-slate-100">
                                <div className="flex items-center gap-1.5">
                                  <div
                                    className="w-3 h-3 rounded-full border border-blue-200"
                                    style={{ backgroundColor: team.color_code || '#2563EB' }}
                                  />
                                  <span className="text-[11px] text-slate-500">
                                    {team.logo_url ? 'Logo saved' : 'No logo'}
                                  </span>
                                </div>

                                <label className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 px-2 py-0.5 rounded-lg cursor-pointer transition">
                                  {uploadingTeamId === team.id ? (
                                    <>
                                      <Loader2 className="w-3 h-3 animate-spin" />
                                      <span>Uploading</span>
                                    </>
                                  ) : (
                                    <>
                                      <Upload className="w-3 h-3" />
                                      <span>{team.logo_url ? 'Change' : 'Upload'}</span>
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

                          {/* Squad Dropdown Trigger Button */}
                          <div className="mt-3 pt-2.5 border-t border-slate-100">
                            <button
                              type="button"
                              onClick={() => toggleTeamDropdown(team.id)}
                              className={`w-full px-3 py-2 rounded-xl flex items-center justify-between transition text-xs font-bold border ${
                                isExpanded
                                  ? 'bg-blue-50 border-blue-300 text-blue-900 shadow-2xs'
                                  : 'bg-slate-50/90 hover:bg-blue-50/60 border-slate-200 hover:border-blue-200 text-slate-700'
                              }`}
                            >
                              <div className="flex items-center gap-2">
                                <Users className="w-4 h-4 text-blue-600" />
                                <span>Squad Players</span>
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                                    teamPlayers.length > 0
                                      ? 'bg-blue-600 text-white'
                                      : 'bg-slate-200 text-slate-600'
                                  }`}
                                >
                                  {teamPlayers.length}
                                </span>
                              </div>
                              <div className="flex items-center gap-1 text-[11px] text-blue-700 font-bold">
                                <span>{isExpanded ? 'Hide' : 'View Players'}</span>
                                {isExpanded ? (
                                  <ChevronUp className="w-4 h-4 text-blue-600" />
                                ) : (
                                  <ChevronDown className="w-4 h-4 text-slate-400" />
                                )}
                              </div>
                            </button>
                          </div>

                          {/* Expandable Player Roster Dropdown */}
                          {isExpanded && (
                            <div className="mt-2.5 p-3 rounded-xl bg-blue-50/60 border border-blue-100 space-y-2 animate-fade-in">
                              {teamPlayers.length === 0 ? (
                                <div className="p-3 text-center text-xs text-slate-500 bg-white rounded-lg border border-dashed border-slate-200">
                                  No registered players found for this team.
                                </div>
                              ) : (
                                <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                                  {teamPlayers.map((player, pIdx) => {
                                    const roleLower = (player.role || '').toLowerCase();
                                    const roleBadge = roleLower.includes('all')
                                      ? 'bg-purple-50 text-purple-700 border-purple-200'
                                      : roleLower.includes('bowl')
                                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                      : roleLower.includes('keeper') || roleLower.includes('wk')
                                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                                      : 'bg-blue-50 text-blue-700 border-blue-200';

                                    return (
                                      <div
                                        key={player.id || pIdx}
                                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-white rounded-lg border border-slate-200 shadow-2xs hover:border-blue-300 transition text-xs"
                                      >
                                        <div className="flex items-center gap-2 min-w-0">
                                          <span className="w-5 h-5 rounded-md bg-blue-100/80 text-blue-900 font-mono font-bold text-[10px] flex items-center justify-center flex-shrink-0">
                                            {pIdx + 1}
                                          </span>
                                          <span className="font-extrabold text-blue-950 truncate">
                                            {player.name}
                                          </span>
                                          {player.is_captain && (
                                            <span className="text-[9px] font-black px-1.5 py-0.2 bg-amber-500 text-white rounded font-mono">
                                              C
                                            </span>
                                          )}
                                        </div>
                                        <span
                                          className={`text-[10px] font-bold px-2 py-0.5 rounded-md border flex-shrink-0 ${roleBadge}`}
                                        >
                                          {player.role || 'Player'}
                                        </span>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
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
