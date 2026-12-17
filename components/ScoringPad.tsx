'use client';

import React, { useState } from 'react';
import { RotateCcw, Award, AlertCircle, Lock } from 'lucide-react';

interface ScoringPadProps {
  onScoreBall: (payload: {
    batterRuns: number;
    extraRuns: number;
    extraType: 'wide' | 'no_ball' | 'bye' | 'leg_bye' | null;
    isWicket: boolean;
    wicketType?: string;
    dismissedEnd?: 'striker' | 'non_striker';
  }) => void;
  onUndo: () => void;
  isSubmitting?: boolean;
  lockedReason?: string | null;
  canUndo?: boolean;
  strikerName?: string;
  nonStrikerName?: string;
}

export default function ScoringPad({
  onScoreBall,
  onUndo,
  isSubmitting,
  lockedReason,
  canUndo = true,
  strikerName,
  nonStrikerName,
}: ScoringPadProps) {
  const [showWicketModal, setShowWicketModal] = useState(false);
  const [wicketType, setWicketType] = useState('Caught');
  const [dismissedEnd, setDismissedEnd] = useState<'striker' | 'non_striker'>('striker');

  const isDisabled = Boolean(isSubmitting || lockedReason);

  const handleRuns = (runs: number) => {
    if (isDisabled) return;
    onScoreBall({
      batterRuns: runs,
      extraRuns: 0,
      extraType: null,
      isWicket: false,
    });
  };

  const handleExtra = (type: 'wide' | 'no_ball' | 'bye' | 'leg_bye', runs: number = 1) => {
    if (isDisabled) return;
    onScoreBall({
      batterRuns: 0,
      extraRuns: runs,
      extraType: type,
      isWicket: false,
    });
  };

  const confirmWicket = () => {
    if (isDisabled) return;
    onScoreBall({
      batterRuns: 0,
      extraRuns: 0,
      extraType: null,
      isWicket: true,
      wicketType,
      dismissedEnd,
    });
    setShowWicketModal(false);
    setDismissedEnd('striker');
  };

  return (
    <div className="bg-white border border-blue-100 rounded-2xl p-6 shadow-sm space-y-6">
      <div className="flex items-center justify-between border-b border-blue-100 pb-3">
        <h3 className="font-bold text-blue-950 flex items-center gap-2">
          <Award className="w-5 h-5 text-blue-600" />
          Scoring Control Pad
        </h3>
        <button
          type="button"
          onClick={onUndo}
          disabled={isSubmitting || !canUndo}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 transition disabled:opacity-40"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Undo Ball
        </button>
      </div>

      {lockedReason && (
        <div className="flex items-center gap-2.5 p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 text-sm font-semibold">
          <Lock className="w-4 h-4 text-blue-600 flex-shrink-0" />
          <span>{lockedReason}</span>
        </div>
      )}

      {/* Main Runs */}
      <div className={lockedReason ? 'opacity-45 pointer-events-none select-none' : ''}>
        <p className="text-xs text-slate-500 mb-2 font-semibold uppercase tracking-wide">
          Standard Runs (Off Bat)
        </p>
        <div className="grid grid-cols-6 gap-2.5">
          {[0, 1, 2, 3, 4, 6].map((run) => (
            <button
              key={run}
              type="button"
              disabled={isDisabled}
              onClick={() => handleRuns(run)}
              className={`h-16 rounded-xl font-bold text-xl flex items-center justify-center transition active:scale-95 disabled:opacity-50 ${
                run === 4
                  ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-md shadow-blue-200'
                  : run === 6
                  ? 'bg-blue-900 hover:bg-blue-950 text-white shadow-md shadow-blue-200'
                  : 'bg-blue-50 hover:bg-blue-100 text-blue-900 border border-blue-200'
              }`}
            >
              {run}
            </button>
          ))}
        </div>
      </div>

      {/* Extras and Wicket */}
      <div
        className={`grid grid-cols-2 md:grid-cols-5 gap-2.5 pt-3 border-t border-blue-100 ${
          lockedReason ? 'opacity-45 pointer-events-none select-none' : ''
        }`}
      >
        <button
          type="button"
          disabled={isDisabled}
          onClick={() => handleExtra('wide', 1)}
          className="py-3 px-2 bg-white hover:bg-blue-50 border border-blue-200 text-blue-700 rounded-xl font-bold text-sm transition"
        >
          Wide (1 wd)
        </button>
        <button
          type="button"
          disabled={isDisabled}
          onClick={() => handleExtra('no_ball', 1)}
          className="py-3 px-2 bg-white hover:bg-blue-50 border border-blue-200 text-blue-700 rounded-xl font-bold text-sm transition"
        >
          No Ball (1 nb)
        </button>
        <button
          type="button"
          disabled={isDisabled}
          onClick={() => handleExtra('leg_bye', 1)}
          className="py-3 px-2 bg-white hover:bg-blue-50 border border-blue-200 text-blue-800 rounded-xl font-semibold text-sm transition"
        >
          Leg Bye (1 lb)
        </button>
        <button
          type="button"
          disabled={isDisabled}
          onClick={() => handleExtra('bye', 1)}
          className="py-3 px-2 bg-white hover:bg-blue-50 border border-blue-200 text-blue-800 rounded-xl font-semibold text-sm transition"
        >
          Bye (1 b)
        </button>
        <button
          type="button"
          disabled={isDisabled}
          onClick={() => {
            setDismissedEnd('striker');
            setShowWicketModal(true);
          }}
          className="col-span-2 md:col-span-1 py-3 px-2 bg-blue-950 hover:bg-blue-900 text-white rounded-xl font-bold text-sm shadow-md transition flex items-center justify-center gap-1"
        >
          <AlertCircle className="w-4 h-4" />
          Wicket (OUT)
        </button>
      </div>

      {/* Wicket Confirmation Modal */}
      {showWicketModal && (
        <div className="fixed inset-0 bg-blue-950/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-blue-200 rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-2xl">
            <h4 className="text-lg font-bold text-blue-950 flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-blue-700" />
              Dismissal Details
            </h4>
            {(strikerName || nonStrikerName) && (
              <div className="space-y-2">
                <label className="text-xs text-slate-600 font-semibold block">
                  Which batter got out?
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setDismissedEnd('striker')}
                    className={`px-3 py-2 rounded-xl border text-xs font-bold truncate transition ${
                      dismissedEnd === 'striker'
                        ? 'bg-red-600 text-white border-red-600 shadow-xs'
                        : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    🏏 {strikerName || 'Striker'} *
                  </button>
                  <button
                    type="button"
                    onClick={() => setDismissedEnd('non_striker')}
                    className={`px-3 py-2 rounded-xl border text-xs font-bold truncate transition ${
                      dismissedEnd === 'non_striker'
                        ? 'bg-red-600 text-white border-red-600 shadow-xs'
                        : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {nonStrikerName || 'Non-Striker'}
                  </button>
                </div>
              </div>
            )}
            <div className="space-y-2">
              <label className="text-xs text-slate-600 font-semibold">
                How was the batter dismissed?
              </label>
              <select
                value={wicketType}
                onChange={(e) => setWicketType(e.target.value)}
                className="w-full bg-blue-50/50 border border-blue-200 rounded-lg p-2.5 text-sm text-blue-950 focus:outline-none focus:border-blue-600"
              >
                <option value="Bowled">Bowled</option>
                <option value="Caught">Caught</option>
                <option value="LBW">LBW</option>
                <option value="Run Out">Run Out</option>
                <option value="Stumped">Stumped</option>
                <option value="Hit Wicket">Hit Wicket</option>
              </select>
            </div>
            <div className="flex gap-2 justify-end pt-2">
              <button
                type="button"
                onClick={() => setShowWicketModal(false)}
                className="px-4 py-2 rounded-lg text-sm font-semibold bg-blue-50 text-blue-800 hover:bg-blue-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmWicket}
                className="px-4 py-2 rounded-lg text-sm font-bold bg-blue-700 text-white hover:bg-blue-800"
              >
                Record OUT
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
