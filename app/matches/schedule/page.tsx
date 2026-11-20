'use client';

import React, { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  GitBranch,
  ArrowLeft,
  Calendar,
  Clock,
  MapPin,
  ShieldCheck,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  PlayCircle,
  Trophy,
  Layers,
  Shuffle,
  Info,
} from 'lucide-react';
import { supabase } from '@/lib/supabaseClient';
import { Team, Match } from '@/types/cricket';
import TeamLogo from '@/components/TeamLogo';

type TournamentFormat =
  | 'direct_knockout'
  | 'group_knockout'
  | 'ipl_playoffs'
  | 'round_robin'
  | 'inter_batch';

interface GeneratedFixture {
  matchNumber: number;
  stageName: string;
  stageType: 'group' | 'knockout' | 'semi' | 'final' | 'derby';
  groupName?: string;
  teamA?: Team | null;
  teamB?: Team | null;
  placeholderTeamA?: string;
  placeholderTeamB?: string;
  isDecidedLater?: boolean;
  matchDate: string;
  totalOvers: number;
  maxWickets: number;
  venue: string;
}

const FORMAT_DETAILS: Record<
  TournamentFormat,
  {
    name: string;
    badge: string;
    description: string;
    icon: string;
    idealTeamCount: string;
    structureSteps: string[];
  }
> = {
  direct_knockout: {
    name: 'Direct Knockout (Single Elimination)',
    badge: 'High Stakes • Fast Pace',
    description:
      'Teams are paired in knockout rounds. The loser is eliminated immediately while the winner advances (Quarter-Finals → Semi-Finals → Grand Final).',
    icon: '⚡',
    idealTeamCount: '4, 8, or 16 Teams (Any count supported with byes)',
    structureSteps: [
      'Round 1 / Quarter-Finals: All teams paired against each other',
      'Semi-Finals: Winners battle for a ticket to the Grand Final',
      'Grand Final: The two remaining undefeated teams clash for the Trophy!',
    ],
  },
  group_knockout: {
    name: 'Group Stage + Knockouts (World Cup Format)',
    badge: 'ICC World Cup Standard',
    description:
      'Teams are divided into Group A & Group B. Teams play round-robin inside their group. Top 2 from each group advance to Semi-Finals (A1 vs B2, B1 vs A2) and the Grand Final.',
    icon: '🌍',
    idealTeamCount: '6 to 12 Teams (Even division into 2 groups)',
    structureSteps: [
      'Group Stage: Group A and Group B round-robin fixtures',
      'Points Table: Top 2 teams from Group A & Group B qualify',
      'Semi-Final 1 (A1 vs B2) & Semi-Final 2 (B1 vs A2)',
      'Grand Championship Final: SF1 Winner vs SF2 Winner',
    ],
  },
  ipl_playoffs: {
    name: 'IPL Page Playoff System (League + Qualifiers)',
    badge: 'Fair Play • Top 4 Playoffs',
    description:
      'All teams play a single League Stage. The top 4 teams enter the IPL-style playoff system: Qualifier 1 (1 vs 2), Eliminator (3 vs 4), Qualifier 2, and the Grand Final.',
    icon: '🏏',
    idealTeamCount: '4 to 8 Teams',
    structureSteps: [
      'League Stage: Round-robin across participating teams',
      'Qualifier 1 (Rank 1 vs Rank 2): Winner straight to Final, Loser to Qualifier 2',
      'Eliminator (Rank 3 vs Rank 4): Loser out, Winner to Qualifier 2',
      'Qualifier 2: Loser Q1 vs Winner Eliminator',
      'Grand Final: Winner Q1 vs Winner Q2',
    ],
  },
  round_robin: {
    name: 'Round-Robin League (All Play All + Final)',
    badge: 'Maximum Games',
    description:
      'Every team plays against every other team once. Points Table tracks rankings, and the top 2 teams battle in the Grand Final.',
    icon: '🔄',
    idealTeamCount: '3 to 6 Teams',
    structureSteps: [
      'League Stage: Every team plays against all other teams',
      'Points Table Ranking by Points and Net Run Rate (NRR)',
      'Grand Final: 1st Rank vs 2nd Rank battle for the championship',
    ],
  },
  inter_batch: {
    name: 'Campus Batch Derby (Academic Year Challenge)',
    badge: 'University Special',
    description:
      'Grouped by Academic Year! 1st Years vs 2nd Years (Junior Derby), 3rd Years vs 4th Years (Senior Derby). Winners clash in the University Super Final, plus Staff Exhibition.',
    icon: '🎓',
    idealTeamCount: '4 or more Teams across Academic Years',
    structureSteps: [
      'Junior Derby: 1st Year Teams vs 2nd Year Teams',
      'Senior Derby: 3rd Year Teams vs 4th Year Teams',
      'Staff / Alumni Exhibition Fixture',
      'University Super Final: Junior Champion vs Senior Champion',
    ],
  },
};

export default function TournamentScheduleWizardPage() {
  const router = useRouter();
  const [teams, setTeams] = useState<Team[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Form Controls
  const [format, setFormat] = useState<TournamentFormat>('direct_knockout');
  const [totalOvers, setTotalOvers] = useState<number>(10);
  const [maxWickets, setMaxWickets] = useState<number>(10);
  const [venue, setVenue] = useState<string>('University Grounds, Kelaniya');
  const [startDate, setStartDate] = useState<string>(() => {
    const now = new Date();
    now.setMinutes(0, 0, 0);
    now.setHours(now.getHours() + 1);
    const tzOffset = now.getTimezoneOffset() * 60000;
    return new Date(now.getTime() - tzOffset).toISOString().slice(0, 16);
  });
  const [matchDurationMinutes, setMatchDurationMinutes] = useState<number>(90);
  const [shuffleTeams, setShuffleTeams] = useState<boolean>(true);
  const [clearExistingMatches, setClearExistingMatches] = useState<boolean>(true);
  const [knockoutTbdMode, setKnockoutTbdMode] = useState<boolean>(true);
  const [randomSeed, setRandomSeed] = useState<number>(1);

  // Load registered teams
  const fetchTeams = async () => {
    setLoading(true);
    setErrorMessage(null);
    const { data, error } = await supabase.from('teams').select('*').order('name');
    if (error) {
      setErrorMessage(error.message);
    } else if (data) {
      setTeams(data);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchTeams();
  }, []);

  // Shuffle Helper
  const getPreparedTeams = useMemo(() => {
    if (teams.length < 2) return [];
    const list = [...teams];
    if (shuffleTeams) {
      // Deterministic shuffle with seed
      let seed = randomSeed;
      const pseudoRandom = () => {
        const x = Math.sin(seed++) * 10000;
        return x - Math.floor(x);
      };
      for (let i = list.length - 1; i > 0; i--) {
        const j = Math.floor(pseudoRandom() * (i + 1));
        [list[i], list[j]] = [list[j], list[i]];
      }
    }
    return list;
  }, [teams, shuffleTeams, randomSeed]);

  // Compute Fixtures based on selected format
  const generatedFixtures = useMemo<GeneratedFixture[]>(() => {
    const list = getPreparedTeams;
    if (list.length < 2) return [];

    const fixtures: GeneratedFixture[] = [];
    let matchCounter = 1;
    const baseDate = new Date(startDate || new Date());

    const getDateForMatch = (index: number) => {
      const d = new Date(baseDate.getTime() + index * matchDurationMinutes * 60 * 1000);
      return d.toISOString();
    };

    // -------------------------------------------------------------
    // 1. DIRECT KNOCKOUT
    // -------------------------------------------------------------
    if (format === 'direct_knockout') {
      const n = list.length;

      if (n === 2) {
        fixtures.push({
          matchNumber: matchCounter++,
          stageName: 'Grand Final',
          stageType: 'final',
          teamA: list[0],
          teamB: list[1],
          matchDate: getDateForMatch(0),
          totalOvers,
          maxWickets,
          venue,
        });
      } else if (n <= 4) {
        // 2 Semi-Finals + Final
        fixtures.push({
          matchNumber: matchCounter++,
          stageName: 'Semi-Final 1',
          stageType: 'semi',
          teamA: list[0],
          teamB: list[1],
          matchDate: getDateForMatch(0),
          totalOvers,
          maxWickets,
          venue,
        });
        fixtures.push({
          matchNumber: matchCounter++,
          stageName: 'Semi-Final 2',
          stageType: 'semi',
          teamA: list[2] || list[0],
          teamB: list[3] || list[1],
          matchDate: getDateForMatch(1),
          totalOvers,
          maxWickets,
          venue,
        });
        fixtures.push({
          matchNumber: matchCounter++,
          stageName: 'Grand Final (SF1 Winner vs SF2 Winner)',
          stageType: 'final',
          teamA: knockoutTbdMode ? null : list[0],
          teamB: knockoutTbdMode ? null : (list[2] || list[1]),
          placeholderTeamA: 'Winner of Semi-Final 1 (Match 1)',
          placeholderTeamB: 'Winner of Semi-Final 2 (Match 2)',
          isDecidedLater: knockoutTbdMode,
          matchDate: getDateForMatch(2),
          totalOvers,
          maxWickets,
          venue,
        });
      } else {
        // Quarter-Finals (or Round 1)
        const half = Math.floor(n / 2);
        for (let i = 0; i < half; i++) {
          fixtures.push({
            matchNumber: matchCounter++,
            stageName: `Quarter-Final ${i + 1}`,
            stageType: 'knockout',
            teamA: list[i * 2],
            teamB: list[i * 2 + 1],
            matchDate: getDateForMatch(i),
            totalOvers,
            maxWickets,
            venue,
          });
        }
        // Semi-Final 1
        fixtures.push({
          matchNumber: matchCounter++,
          stageName: 'Semi-Final 1 (QF1 Winner vs QF2 Winner)',
          stageType: 'semi',
          teamA: knockoutTbdMode ? null : list[0],
          teamB: knockoutTbdMode ? null : (list[2] || list[1]),
          placeholderTeamA: 'Winner of Quarter-Final 1 (Match 1)',
          placeholderTeamB: 'Winner of Quarter-Final 2 (Match 2)',
          isDecidedLater: knockoutTbdMode,
          matchDate: getDateForMatch(half),
          totalOvers,
          maxWickets,
          venue,
        });
        // Semi-Final 2
        fixtures.push({
          matchNumber: matchCounter++,
          stageName: 'Semi-Final 2 (QF3 Winner vs QF4 Winner)',
          stageType: 'semi',
          teamA: knockoutTbdMode ? null : (list[4] || list[0]),
          teamB: knockoutTbdMode ? null : (list[6] || list[1]),
          placeholderTeamA: 'Winner of Quarter-Final 3 (Match 3)',
          placeholderTeamB: 'Winner of Quarter-Final 4 (Match 4)',
          isDecidedLater: knockoutTbdMode,
          matchDate: getDateForMatch(half + 1),
          totalOvers,
          maxWickets,
          venue,
        });
        // Grand Final
        fixtures.push({
          matchNumber: matchCounter++,
          stageName: 'Grand Championship Final (SF1 Winner vs SF2 Winner)',
          stageType: 'final',
          teamA: knockoutTbdMode ? null : list[0],
          teamB: knockoutTbdMode ? null : (list[half * 2 - 1] || list[1]),
          placeholderTeamA: 'Winner of Semi-Final 1',
          placeholderTeamB: 'Winner of Semi-Final 2',
          isDecidedLater: knockoutTbdMode,
          matchDate: getDateForMatch(half + 2),
          totalOvers,
          maxWickets,
          venue,
        });
      }
    }

    // -------------------------------------------------------------
    // 2. GROUP STAGE + KNOCKOUTS (WORLD CUP FORMAT)
    // -------------------------------------------------------------
    else if (format === 'group_knockout') {
      const groupA: Team[] = [];
      const groupB: Team[] = [];

      list.forEach((t, i) => {
        if (i % 2 === 0) groupA.push(t);
        else groupB.push(t);
      });

      let matchIndex = 0;

      // Group A Matches
      for (let i = 0; i < groupA.length; i++) {
        for (let j = i + 1; j < groupA.length; j++) {
          fixtures.push({
            matchNumber: matchCounter++,
            stageName: `Group A: Match ${matchIndex + 1}`,
            stageType: 'group',
            groupName: 'Group A',
            teamA: groupA[i],
            teamB: groupA[j],
            matchDate: getDateForMatch(matchIndex++),
            totalOvers,
            maxWickets,
            venue,
          });
        }
      }

      // Group B Matches
      for (let i = 0; i < groupB.length; i++) {
        for (let j = i + 1; j < groupB.length; j++) {
          fixtures.push({
            matchNumber: matchCounter++,
            stageName: `Group B: Match ${matchIndex + 1}`,
            stageType: 'group',
            groupName: 'Group B',
            teamA: groupB[i],
            teamB: groupB[j],
            matchDate: getDateForMatch(matchIndex++),
            totalOvers,
            maxWickets,
            venue,
          });
        }
      }

      // Knockout Stage: Semi-Finals
      fixtures.push({
        matchNumber: matchCounter++,
        stageName: 'Semi-Final 1 (Group A Winner vs Group B Runner-up)',
        stageType: 'semi',
        teamA: knockoutTbdMode ? null : (groupA[0] || list[0]),
        teamB: knockoutTbdMode ? null : (groupB[1] || groupB[0] || list[1]),
        placeholderTeamA: 'Group A Winner (Rank 1)',
        placeholderTeamB: 'Group B Runner-up (Rank 2)',
        isDecidedLater: knockoutTbdMode,
        matchDate: getDateForMatch(matchIndex++),
        totalOvers,
        maxWickets,
        venue,
      });

      fixtures.push({
        matchNumber: matchCounter++,
        stageName: 'Semi-Final 2 (Group B Winner vs Group A Runner-up)',
        stageType: 'semi',
        teamA: knockoutTbdMode ? null : (groupB[0] || list[0]),
        teamB: knockoutTbdMode ? null : (groupA[1] || groupA[0] || list[1]),
        placeholderTeamA: 'Group B Winner (Rank 1)',
        placeholderTeamB: 'Group A Runner-up (Rank 2)',
        isDecidedLater: knockoutTbdMode,
        matchDate: getDateForMatch(matchIndex++),
        totalOvers,
        maxWickets,
        venue,
      });

      // Grand Final
      fixtures.push({
        matchNumber: matchCounter++,
        stageName: 'Grand Championship Final (SF1 Winner vs SF2 Winner)',
        stageType: 'final',
        teamA: knockoutTbdMode ? null : (groupA[0] || list[0]),
        teamB: knockoutTbdMode ? null : (groupB[0] || list[1]),
        placeholderTeamA: 'Winner of Semi-Final 1',
        placeholderTeamB: 'Winner of Semi-Final 2',
        isDecidedLater: knockoutTbdMode,
        matchDate: getDateForMatch(matchIndex++),
        totalOvers,
        maxWickets,
        venue,
      });
    }

    // -------------------------------------------------------------
    // 3. IPL PAGE PLAYOFF SYSTEM
    // -------------------------------------------------------------
    else if (format === 'ipl_playoffs') {
      let matchIndex = 0;
      // League round robin (up to max 10 matches)
      const maxLeagueTeams = Math.min(list.length, 6);
      for (let i = 0; i < maxLeagueTeams; i++) {
        for (let j = i + 1; j < maxLeagueTeams; j++) {
          fixtures.push({
            matchNumber: matchCounter++,
            stageName: `League Stage (Match ${matchIndex + 1})`,
            stageType: 'group',
            teamA: list[i],
            teamB: list[j],
            matchDate: getDateForMatch(matchIndex++),
            totalOvers,
            maxWickets,
            venue,
          });
        }
      }

      // Playoffs
      fixtures.push({
        matchNumber: matchCounter++,
        stageName: 'Qualifier 1 (Rank 1 vs Rank 2 — Winner to Final)',
        stageType: 'knockout',
        teamA: knockoutTbdMode ? null : list[0],
        teamB: knockoutTbdMode ? null : (list[1] || list[0]),
        placeholderTeamA: 'League Rank 1 Team',
        placeholderTeamB: 'League Rank 2 Team',
        isDecidedLater: knockoutTbdMode,
        matchDate: getDateForMatch(matchIndex++),
        totalOvers,
        maxWickets,
        venue,
      });

      fixtures.push({
        matchNumber: matchCounter++,
        stageName: 'Eliminator (Rank 3 vs Rank 4 — Loser Eliminated)',
        stageType: 'knockout',
        teamA: knockoutTbdMode ? null : (list[2] || list[0]),
        teamB: knockoutTbdMode ? null : (list[3] || list[1]),
        placeholderTeamA: 'League Rank 3 Team',
        placeholderTeamB: 'League Rank 4 Team',
        isDecidedLater: knockoutTbdMode,
        matchDate: getDateForMatch(matchIndex++),
        totalOvers,
        maxWickets,
        venue,
      });

      fixtures.push({
        matchNumber: matchCounter++,
        stageName: 'Qualifier 2 (Loser Q1 vs Winner Eliminator)',
        stageType: 'semi',
        teamA: knockoutTbdMode ? null : (list[1] || list[0]),
        teamB: knockoutTbdMode ? null : (list[2] || list[1]),
        placeholderTeamA: 'Loser of Qualifier 1',
        placeholderTeamB: 'Winner of Eliminator',
        isDecidedLater: knockoutTbdMode,
        matchDate: getDateForMatch(matchIndex++),
        totalOvers,
        maxWickets,
        venue,
      });

      fixtures.push({
        matchNumber: matchCounter++,
        stageName: 'Grand Final (Winner Q1 vs Winner Q2)',
        stageType: 'final',
        teamA: knockoutTbdMode ? null : list[0],
        teamB: knockoutTbdMode ? null : list[1],
        placeholderTeamA: 'Winner of Qualifier 1',
        placeholderTeamB: 'Winner of Qualifier 2',
        isDecidedLater: knockoutTbdMode,
        matchDate: getDateForMatch(matchIndex++),
        totalOvers,
        maxWickets,
        venue,
      });
    }

    // -------------------------------------------------------------
    // 4. ROUND ROBIN LEAGUE (ALL PLAY ALL + FINAL)
    // -------------------------------------------------------------
    else if (format === 'round_robin') {
      let matchIndex = 0;
      for (let i = 0; i < list.length; i++) {
        for (let j = i + 1; j < list.length; j++) {
          fixtures.push({
            matchNumber: matchCounter++,
            stageName: `Round-Robin Match ${matchIndex + 1}`,
            stageType: 'group',
            teamA: list[i],
            teamB: list[j],
            matchDate: getDateForMatch(matchIndex++),
            totalOvers,
            maxWickets,
            venue,
          });
        }
      }

      // Top 2 Grand Final
      fixtures.push({
        matchNumber: matchCounter++,
        stageName: 'Grand Final (Top 2 Points Table Leaders)',
        stageType: 'final',
        teamA: knockoutTbdMode ? null : list[0],
        teamB: knockoutTbdMode ? null : list[1],
        placeholderTeamA: 'Points Table 1st Place',
        placeholderTeamB: 'Points Table 2nd Place',
        isDecidedLater: knockoutTbdMode,
        matchDate: getDateForMatch(matchIndex++),
        totalOvers,
        maxWickets,
        venue,
      });
    }

    // -------------------------------------------------------------
    // 5. CAMPUS BATCH DERBY (INTER-YEAR CHALLENGE)
    // -------------------------------------------------------------
    else if (format === 'inter_batch') {
      let matchIndex = 0;
      const getYearTeams = (yr: string) =>
        list.filter((t) => t.academic_year?.toLowerCase().includes(yr.toLowerCase()));

      const firstYears = getYearTeams('1st');
      const secondYears = getYearTeams('2nd');
      const thirdYears = getYearTeams('3rd');
      const fourthYears = getYearTeams('4th');
      const staffYears = getYearTeams('Staff');

      const t1 = firstYears[0] || list[0];
      const t2 = secondYears[0] || list[1];
      const t3 = thirdYears[0] || list[2] || list[0];
      const t4 = fourthYears[0] || list[3] || list[1];
      const tStaff = staffYears[0] || list[4] || null;

      // Junior Derby
      fixtures.push({
        matchNumber: matchCounter++,
        stageName: 'Junior Derby (1st Year vs 2nd Year)',
        stageType: 'derby',
        teamA: t1,
        teamB: t2,
        matchDate: getDateForMatch(matchIndex++),
        totalOvers,
        maxWickets,
        venue,
      });

      // Senior Derby
      fixtures.push({
        matchNumber: matchCounter++,
        stageName: 'Senior Derby (3rd Year vs 4th Year)',
        stageType: 'derby',
        teamA: t3,
        teamB: t4,
        matchDate: getDateForMatch(matchIndex++),
        totalOvers,
        maxWickets,
        venue,
      });

      // Optional Staff Exhibition
      if (tStaff) {
        fixtures.push({
          matchNumber: matchCounter++,
          stageName: 'Staff & Alumni Exhibition Match',
          stageType: 'group',
          teamA: tStaff,
          teamB: t1,
          matchDate: getDateForMatch(matchIndex++),
          totalOvers,
          maxWickets,
          venue,
        });
      }

      // Grand Championship
      fixtures.push({
        matchNumber: matchCounter++,
        stageName: 'University Grand Championship (Junior Champ vs Senior Champ)',
        stageType: 'final',
        teamA: knockoutTbdMode ? null : t2,
        teamB: knockoutTbdMode ? null : t4,
        placeholderTeamA: 'Junior Derby Champion (1st/2nd Yr)',
        placeholderTeamB: 'Senior Derby Champion (3rd/4th Yr)',
        isDecidedLater: knockoutTbdMode,
        matchDate: getDateForMatch(matchIndex++),
        totalOvers,
        maxWickets,
        venue,
      });
    }

    return fixtures;
  }, [
    getPreparedTeams,
    format,
    totalOvers,
    maxWickets,
    venue,
    startDate,
    matchDurationMinutes,
    knockoutTbdMode,
  ]);

  // Save to Database
  const handleSaveFixturesToDatabase = async () => {
    if (generatedFixtures.length === 0) {
      setErrorMessage('No fixtures to save. Please register at least 2 teams.');
      return;
    }

    setGenerating(true);
    setErrorMessage(null);
    setSaveSuccess(false);

    try {
      // 1. Clear existing matches if requested
      if (clearExistingMatches) {
        // Cascade delete deliveries, scorecards, innings first
        await supabase.from('deliveries').delete().neq('id', '00000000-0000-0000-0000-000000000000');
        await supabase.from('scorecards').delete().neq('match_id', '00000000-0000-0000-0000-000000000000');
        await supabase.from('innings').delete().neq('id', '00000000-0000-0000-0000-000000000000');
        const { error: delMatchErr } = await supabase
          .from('matches')
          .delete()
          .neq('id', '00000000-0000-0000-0000-000000000000');

        if (delMatchErr) {
          console.warn('Old matches clear notice:', delMatchErr);
        }
      }

      // 2. Prepare payload
      const rowsToInsert = generatedFixtures.map((f) => ({
        match_number: f.matchNumber,
        status_note: f.isDecidedLater
          ? `${f.stageName} • [TBD: ${f.placeholderTeamA} vs ${f.placeholderTeamB}]`
          : f.stageName,
        team_a_id: f.teamA ? f.teamA.id : null,
        team_b_id: f.teamB ? f.teamB.id : null,
        match_date: f.matchDate,
        total_overs: f.totalOvers,
        max_wickets: f.maxWickets,
        venue: f.venue,
        status: 'upcoming',
        current_innings: 1,
      }));

      // Cache fixture notes locally so stage names & TBD placeholders show immediately
      // even if Supabase matches table lacks the optional status_note column
      try {
        const fixtureNotes: Record<number, string> = {};
        generatedFixtures.forEach((f) => {
          const note = f.isDecidedLater
            ? `${f.stageName} • [TBD: ${f.placeholderTeamA} vs ${f.placeholderTeamB}]`
            : f.stageName;
          fixtureNotes[f.matchNumber] = note;
        });
        localStorage.setItem('cricket_fiesta_fixture_notes', JSON.stringify(fixtureNotes));
      } catch (e) {
        console.warn('Could not cache fixture notes:', e);
      }

      // 3. Insert into Supabase matches table with resilient auto-fallback
      let currentRows: any[] = [...rowsToInsert];
      let insertErr: any = null;

      for (let attempt = 0; attempt < 5; attempt++) {
        const res = await supabase.from('matches').insert(currentRows);
        insertErr = res.error;
        if (!insertErr) break;

        const errStr = (insertErr.message || '').toLowerCase();
        let strippedAny = false;

        if (errStr.includes('status_note')) {
          console.warn('Supabase matches table missing status_note. Stripping and retrying...');
          currentRows = currentRows.map(({ status_note, ...rest }: any) => rest);
          strippedAny = true;
        }
        if (errStr.includes('max_wickets')) {
          console.warn('Supabase matches table missing max_wickets. Stripping and retrying...');
          currentRows = currentRows.map(({ max_wickets, ...rest }: any) => rest);
          strippedAny = true;
        }

        if (!strippedAny) {
          break;
        }
      }

      if (insertErr) {
        throw new Error(insertErr.message);
      }

      setSaveSuccess(true);
      setTimeout(() => {
        router.push('/matches');
      }, 1500);
    } catch (err: any) {
      console.error(err);
      setErrorMessage(err?.message || 'Failed to save tournament fixtures.');
    } finally {
      setGenerating(false);
    }
  };

  const currentFormatMeta = FORMAT_DETAILS[format];

  return (
    <div className="space-y-8 max-w-6xl mx-auto pb-12">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Link
            href="/matches"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-700 hover:text-blue-900 mb-2 transition"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Matches</span>
          </Link>
          <div className="flex items-center gap-2">
            <span className="text-xs uppercase tracking-widest font-bold text-blue-700 bg-blue-100 px-2.5 py-0.5 rounded-full">
              Tournament Engine
            </span>
            <span className="text-xs font-bold bg-purple-100 text-purple-800 border border-purple-200 px-2.5 py-0.5 rounded-full flex items-center gap-1">
              <Layers className="w-3.5 h-3.5 text-purple-600" />
              Auto Schedule &amp; Bracket
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-blue-950 mt-1 flex items-center gap-2.5">
            <GitBranch className="w-8 h-8 text-blue-600" />
            Tournament Fixtures &amp; Match Scheduler
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Choose your tournament structure from the dropdown. The engine automatically pairs registered teams,
            calculates dates, and builds the official fixture tree.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={fetchTeams}
            disabled={loading}
            className="p-2.5 text-blue-700 hover:bg-blue-50 bg-white border border-blue-200 rounded-xl shadow-sm transition"
            title="Refresh Teams"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {errorMessage && (
        <div className="p-4 bg-red-50 border border-red-300 rounded-2xl text-red-700 text-sm flex items-start gap-3 shadow-sm">
          <AlertTriangle className="w-5 h-5 flex-shrink-0 text-red-600 mt-0.5" />
          <div>
            <h4 className="font-bold">Error</h4>
            <p className="text-xs mt-0.5">{errorMessage}</p>
          </div>
        </div>
      )}

      {saveSuccess && (
        <div className="p-4 bg-emerald-50 border border-emerald-300 rounded-2xl text-emerald-900 flex items-center gap-3 shadow-sm">
          <CheckCircle2 className="w-6 h-6 text-emerald-600 flex-shrink-0" />
          <div>
            <h4 className="font-bold text-sm">✓ Tournament Matches Scheduled Successfully!</h4>
            <p className="text-xs text-emerald-700 mt-0.5">
              Redirecting you to the Matches console where you can score each game ball-by-ball...
            </p>
          </div>
        </div>
      )}

      {/* Notice if teams < 2 */}
      {teams.length < 2 && !loading && (
        <div className="bg-amber-50 border border-amber-300 rounded-3xl p-6 text-center space-y-3 shadow-sm">
          <div className="w-12 h-12 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center mx-auto font-black text-lg">
            !
          </div>
          <h3 className="font-bold text-amber-950 text-base">At least 2 Teams Required to Generate Matches</h3>
          <p className="text-xs text-amber-800 max-w-md mx-auto">
            You currently have <strong>{teams.length}</strong> registered teams. Please register tournament teams via the
            Registration Portal before generating the tournament fixtures.
          </p>
          <a
            href="http://localhost:3002"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow transition"
          >
            <span>Open Registration Portal ↗</span>
          </a>
        </div>
      )}

      {/* Main Configuration Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Format & Parameters */}
        <div className="lg:col-span-1 space-y-6">
          {/* Card: Tournament Format Dropdown */}
          <div className="bg-white border border-blue-100 rounded-3xl p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-blue-100">
              <label className="text-xs font-black text-blue-950 uppercase tracking-wider flex items-center gap-2">
                <Trophy className="w-4 h-4 text-blue-600" />
                <span>Tournament Format</span>
              </label>
              <span className="text-[11px] font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full border border-blue-200">
                {teams.length} Teams Ready
              </span>
            </div>

            {/* Dropdown */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                Select Format / Structure
              </label>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value as TournamentFormat)}
                className="w-full px-3.5 py-3 rounded-xl border-2 border-blue-300 focus:border-blue-600 focus:outline-none text-sm font-black text-blue-900 bg-blue-50/50 cursor-pointer shadow-sm transition"
              >
                <option value="direct_knockout">🏆 Direct Knockout (Single Elimination)</option>
                <option value="group_knockout">🌍 Group Stage + Knockouts (World Cup)</option>
                <option value="ipl_playoffs">🏏 IPL Page Playoff (League + Top 4)</option>
                <option value="round_robin">🔄 Round-Robin League (All Play All)</option>
                <option value="inter_batch">🎓 Campus Batch Derby (Year vs Year)</option>
              </select>
            </div>

            {/* Format Highlight Box */}
            <div className="p-4 bg-gradient-to-br from-blue-50 to-indigo-50/60 rounded-2xl border border-blue-200/80 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-blue-950 flex items-center gap-1.5">
                  <span>{currentFormatMeta.icon}</span>
                  <span>{currentFormatMeta.name}</span>
                </span>
                <span className="text-[10px] font-bold bg-white text-blue-700 px-2 py-0.5 rounded-full border border-blue-200 shadow-2xs">
                  {currentFormatMeta.badge}
                </span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">{currentFormatMeta.description}</p>

              <div className="pt-2 border-t border-blue-200/60 text-[11px] text-blue-900 font-semibold">
                <strong>Ideal Team Count:</strong> {currentFormatMeta.idealTeamCount}
              </div>

              {/* Steps */}
              <div className="space-y-1 pt-1">
                <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">
                  Progression Rules:
                </span>
                {currentFormatMeta.structureSteps.map((step, idx) => (
                  <div key={idx} className="flex items-start gap-1.5 text-[11px] text-slate-700">
                    <span className="w-3.5 h-3.5 rounded-full bg-blue-600 text-white font-bold text-[9px] flex items-center justify-center flex-shrink-0 mt-0.5">
                      {idx + 1}
                    </span>
                    <span>{step}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Card: Match Settings (Overs, Dates, Venue) */}
          <div className="bg-white border border-blue-100 rounded-3xl p-5 sm:p-6 shadow-sm space-y-4">
            <h3 className="text-xs font-black text-blue-950 uppercase tracking-wider pb-3 border-b border-blue-100 flex items-center gap-2">
              <Clock className="w-4 h-4 text-blue-600" />
              <span>Match Timing &amp; Venue</span>
            </h3>

            {/* Overs & Wickets */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-500 uppercase">Overs Per Game</label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={totalOvers}
                  onChange={(e) => setTotalOvers(Number(e.target.value) || 10)}
                  className="w-full px-3 py-2 rounded-xl border border-blue-200 text-sm font-bold text-blue-900 bg-slate-50 focus:bg-white"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-500 uppercase">Max Wickets</label>
                <input
                  type="number"
                  min={1}
                  max={15}
                  value={maxWickets}
                  onChange={(e) => setMaxWickets(Number(e.target.value) || 10)}
                  className="w-full px-3 py-2 rounded-xl border border-blue-200 text-sm font-bold text-blue-900 bg-slate-50 focus:bg-white"
                />
              </div>
            </div>

            {/* Start Date & Time */}
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-500 uppercase flex items-center gap-1">
                <Calendar className="w-3 h-3 text-blue-600" />
                <span>First Match Date &amp; Time</span>
              </label>
              <input
                type="datetime-local"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-blue-200 text-xs font-semibold text-blue-900 bg-slate-50 focus:bg-white"
              />
            </div>

            {/* Gap between matches */}
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-500 uppercase flex items-center justify-between">
                <span>Duration Per Match</span>
                <span className="text-blue-700 font-mono text-[11px]">{matchDurationMinutes} mins</span>
              </label>
              <select
                value={matchDurationMinutes}
                onChange={(e) => setMatchDurationMinutes(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-blue-200 text-xs font-bold text-blue-900 bg-slate-50 focus:bg-white cursor-pointer"
              >
                <option value={45}>45 Minutes (Fast T6 / T8)</option>
                <option value={60}>60 Minutes (Standard T10)</option>
                <option value={90}>90 Minutes (Standard T15)</option>
                <option value={120}>120 Minutes (T20 Game)</option>
                <option value={180}>180 Minutes (Long T20)</option>
              </select>
            </div>

            {/* Venue */}
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-500 uppercase flex items-center gap-1">
                <MapPin className="w-3 h-3 text-blue-600" />
                <span>Ground / Venue Name</span>
              </label>
              <input
                type="text"
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                placeholder="e.g. University Ground, Kelaniya"
                className="w-full px-3 py-2 rounded-xl border border-blue-200 text-xs font-medium text-blue-900 bg-slate-50 focus:bg-white"
              />
            </div>

            {/* Draw Controls */}
            <div className="pt-2 border-t border-slate-100 space-y-2">
              <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-blue-950">
                <input
                  type="checkbox"
                  checked={shuffleTeams}
                  onChange={(e) => setShuffleTeams(e.target.checked)}
                  className="rounded text-blue-600 w-4 h-4"
                />
                <span>Random lottery draw (shuffle teams)</span>
              </label>

              {shuffleTeams && (
                <button
                  type="button"
                  onClick={() => setRandomSeed((s) => s + 1)}
                  className="w-full py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-xl text-xs font-bold border border-blue-200 transition flex items-center justify-center gap-1.5"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  <span>Reshuffle Team Pairings</span>
                </button>
              )}

              <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-600 pt-1">
                <input
                  type="checkbox"
                  checked={clearExistingMatches}
                  onChange={(e) => setClearExistingMatches(e.target.checked)}
                  className="rounded text-blue-600 w-4 h-4"
                />
                <span>Replace previous fixtures (recommended)</span>
              </label>

              <label className="flex items-start gap-2.5 p-2.5 bg-indigo-50/70 border border-indigo-200/80 rounded-xl cursor-pointer text-xs font-semibold text-indigo-950 mt-1">
                <input
                  type="checkbox"
                  checked={knockoutTbdMode}
                  onChange={(e) => setKnockoutTbdMode(e.target.checked)}
                  className="rounded text-indigo-600 w-4 h-4 mt-0.5 cursor-pointer"
                />
                <div>
                  <span className="block font-bold">Semi-Finals & Final as &quot;TBD&quot; Slots</span>
                  <span className="block text-[11px] text-indigo-800 font-normal mt-0.5 leading-relaxed">
                    Leave future knockout teams undecided (e.g. &quot;Winner of SF 1&quot;). Teams qualify automatically from match results!
                  </span>
                </div>
              </label>
            </div>
          </div>
        </div>

        {/* Right Column: Live Fixture Schedule Preview */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white border border-blue-100 rounded-3xl p-5 sm:p-7 shadow-sm space-y-5">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-blue-100">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-extrabold text-blue-950 flex items-center gap-2">
                    <Calendar className="w-5 h-5 text-blue-600" />
                    <span>Generated Match Fixtures Preview</span>
                  </h2>
                  <span className="text-xs font-bold text-blue-700 bg-blue-50 border border-blue-200 px-2.5 py-0.5 rounded-full">
                    {generatedFixtures.length} Matches
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Review the automatically scheduled matches below before saving them to the database.
                </p>
              </div>

              <button
                type="button"
                onClick={handleSaveFixturesToDatabase}
                disabled={generating || generatedFixtures.length === 0}
                className="w-full sm:w-auto px-6 py-3 bg-gradient-to-r from-blue-700 via-blue-600 to-indigo-700 hover:from-blue-800 hover:to-indigo-800 text-white font-extrabold text-sm rounded-xl shadow-md hover:shadow-lg transition flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {generating ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Saving to Database...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-green-300" />
                    <span>Confirm &amp; Schedule {generatedFixtures.length} Matches</span>
                  </>
                )}
              </button>
            </div>

            {/* Fixture Cards List */}
            {generatedFixtures.length === 0 ? (
              <div className="py-16 text-center text-slate-400 text-sm space-y-2">
                <GitBranch className="w-10 h-10 mx-auto text-slate-300" />
                <p>No fixtures generated. Please ensure at least 2 teams are registered.</p>
              </div>
            ) : (
              <div className="space-y-3.5">
                {generatedFixtures.map((fix) => {
                  const d = new Date(fix.matchDate);
                  const formattedDate = d.toLocaleDateString(undefined, {
                    weekday: 'short',
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  });

                  const isFinal = fix.stageType === 'final';
                  const isSemi = fix.stageType === 'semi';

                  return (
                    <div
                      key={fix.matchNumber}
                      className={`p-4 rounded-2xl border transition shadow-2xs space-y-3 ${
                        isFinal
                          ? 'bg-gradient-to-r from-amber-50/60 via-amber-50/30 to-yellow-50/50 border-amber-300 ring-1 ring-amber-200'
                          : isSemi
                          ? 'bg-indigo-50/40 border-indigo-200'
                          : 'bg-white border-blue-100 hover:border-blue-300'
                      }`}
                    >
                      {/* Top Bar inside Card */}
                      <div className="flex items-center justify-between text-xs gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={`font-black px-2.5 py-0.5 rounded-lg text-xs font-mono ${
                              isFinal
                                ? 'bg-amber-600 text-white'
                                : isSemi
                                ? 'bg-indigo-600 text-white'
                                : 'bg-blue-600 text-white'
                            }`}
                          >
                            Match #{fix.matchNumber}
                          </span>

                          <span
                            className={`font-bold px-2.5 py-0.5 rounded-full text-[11px] ${
                              isFinal
                                ? 'bg-amber-100 text-amber-900 border border-amber-300'
                                : isSemi
                                ? 'bg-indigo-100 text-indigo-900 border border-indigo-200'
                                : 'bg-blue-50 text-blue-800 border border-blue-200'
                            }`}
                          >
                            {fix.stageName}
                          </span>
                        </div>

                        <span className="text-[11px] text-slate-500 font-medium flex items-center gap-1 whitespace-nowrap">
                          <Clock className="w-3 h-3 text-slate-400" />
                          <span>{formattedDate}</span>
                        </span>
                      </div>

                      {/* Teams Matchup: Team A VS Team B */}
                      {fix.isDecidedLater ? (
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gradient-to-r from-amber-50/80 via-white to-amber-50/80 p-3.5 rounded-xl border-2 border-amber-200 shadow-sm">
                          {/* Placeholder Team A */}
                          <div className="flex items-center gap-2.5 flex-1 min-w-0">
                            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 text-white font-black text-xs flex items-center justify-center shadow-sm flex-shrink-0">
                              <Trophy className="w-5 h-5 text-white" />
                            </div>
                            <div className="min-w-0">
                              <h4 className="font-extrabold text-amber-950 text-sm truncate">
                                {fix.placeholderTeamA || 'TBD (Winner)'}
                              </h4>
                              <span className="text-[11px] text-amber-700 font-semibold flex items-center gap-1">
                                <Trophy className="w-3 h-3 text-amber-600" />
                                <span>Qualifies from earlier match</span>
                              </span>
                            </div>
                          </div>

                          {/* VS Badge */}
                          <div className="flex flex-col items-center px-2 flex-shrink-0 self-center">
                            <span className="text-xs font-black text-amber-900 bg-amber-200/90 border border-amber-300 px-2.5 py-0.5 rounded-md">
                              VS
                            </span>
                            <span className="text-[10px] text-slate-400 font-mono mt-0.5">{fix.totalOvers} Ov</span>
                          </div>

                          {/* Placeholder Team B */}
                          <div className="flex items-center justify-end gap-2.5 flex-1 min-w-0 text-right">
                            <div className="min-w-0">
                              <h4 className="font-extrabold text-amber-950 text-sm truncate">
                                {fix.placeholderTeamB || 'TBD (Winner)'}
                              </h4>
                              <span className="text-[11px] text-amber-700 font-semibold flex items-center justify-end gap-1">
                                <Trophy className="w-3 h-3 text-amber-600" />
                                <span>Qualifies from earlier match</span>
                              </span>
                            </div>
                            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 text-white font-black text-xs flex items-center justify-center shadow-sm flex-shrink-0">
                              <Trophy className="w-5 h-5 text-white" />
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-3 bg-white/80 p-3 rounded-xl border border-slate-100">
                          {/* Team A */}
                          <div className="flex items-center gap-3 flex-1 min-w-0">
                            <TeamLogo
                              name={fix.teamA?.name || 'Team A'}
                              shortName={fix.teamA?.short_name || 'A'}
                              logoUrl={fix.teamA?.logo_url}
                              size={38}
                            />
                            <div className="min-w-0">
                              <h4 className="font-extrabold text-blue-950 text-sm truncate">{fix.teamA?.name}</h4>
                              <span className="text-xs text-blue-700 font-mono font-bold flex items-center gap-1">
                                <span>{fix.teamA?.short_name}</span>
                                {fix.teamA?.academic_year && (
                                  <span className="text-[10px] text-slate-500 font-sans font-normal">
                                    ({fix.teamA.academic_year})
                                  </span>
                                )}
                              </span>
                            </div>
                          </div>

                          {/* VS Badge */}
                          <div className="flex flex-col items-center px-2 flex-shrink-0">
                            <span className="text-xs font-black text-blue-800 bg-blue-100 px-2 py-0.5 rounded-md">
                              VS
                            </span>
                            <span className="text-[10px] text-slate-400 font-mono mt-0.5">{fix.totalOvers} Ov</span>
                          </div>

                          {/* Team B */}
                          <div className="flex items-center justify-end gap-3 flex-1 min-w-0 text-right">
                            <div className="min-w-0">
                              <h4 className="font-extrabold text-blue-950 text-sm truncate">{fix.teamB?.name}</h4>
                              <span className="text-xs text-blue-700 font-mono font-bold flex items-center justify-end gap-1">
                                <span>{fix.teamB?.short_name}</span>
                                {fix.teamB?.academic_year && (
                                  <span className="text-[10px] text-slate-500 font-sans font-normal">
                                    ({fix.teamB.academic_year})
                                  </span>
                                )}
                              </span>
                            </div>
                            <TeamLogo
                              name={fix.teamB?.name || 'Team B'}
                              shortName={fix.teamB?.short_name || 'B'}
                              logoUrl={fix.teamB?.logo_url}
                              size={38}
                            />
                          </div>
                        </div>
                      )}

                      {/* Footer Info */}
                      <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
                        <span className="flex items-center gap-1 truncate">
                          <MapPin className="w-3 h-3 text-slate-400 flex-shrink-0" />
                          <span className="truncate">{fix.venue}</span>
                        </span>
                        <span className="font-semibold text-blue-700">Status: Scheduled</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
