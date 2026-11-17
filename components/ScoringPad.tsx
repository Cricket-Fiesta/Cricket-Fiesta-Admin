'use client';

import React, { useState } from 'react';
import { RotateCcw, Award, AlertCircle } from 'lucide-react';

interface ScoringPadProps {
  onScoreBall: (payload: {
    batterRuns: number;
    extraRuns: number;
    extraType: 'wide' | 'no_ball' | 'bye' | 'leg_bye' | null;
    isWicket: boolean;
    wicketType?: string;
  }) => void;
  onUndo: () => void;
  isSubmitting?: boolean;
}

export default function ScoringPad({ onScoreBall, onUndo, isSubmitting }: ScoringPadProps) {
  const [showWicketModal, setShowWicketModal] = useState(false);
  const [wicketType, setWicketType] = useState('Caught');

  const handleRuns = (runs: number) => {
    onScoreBall({
      batterRuns: runs,
      extraRuns: 0,
      extraType: null,
      isWicket: false,
    });
  };

  const handleExtra = (type: 'wide' | 'no_ball' | 'bye' | 'leg_bye', runs: number = 1) => {
    onScoreBall({
      batterRuns: 0,
      extraRuns: runs,
      extraType: type,
      isWicket: false,
    });
  };

  const confirmWicket = () => {
    onScoreBall({
      batterRuns: 0,
      extraRuns: 0,
      extraType: null,
      isWicket: true,
      wicketType,
    });
    setShowWicketModal(false);
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-6">
      <div className="flex items-center justify-between border-b border-slate-800 pb-3">
        <h3 className="font-semibold text-white flex items-center gap-2">
          <Award className="w-5 h-5 text-emerald-400" />
          Scoring Control Pad
        </h3>
        <button
          type="button"
          onClick={onUndo}
          disabled={isSubmitting}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-amber-300 bg-amber-950/60 border border-amber-800 rounded-lg hover:bg-amber-900/60 transition disabled:opacity-50"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Undo Ball
        </button>
      </div>

      {/* Main Runs */}
      <div>
        <p className="text-xs text-slate-400 mb-2 font-medium">Standard Runs (Off Bat)</p>
        <div className="grid grid-cols-6 gap-2">
          {[0, 1, 2, 3, 4, 6].map((run) => (
            <button
              key={run}
              type="button"
              disabled={isSubmitting}
              onClick={() => handleRuns(run)}
              className={`h-16 rounded-xl font-bold text-xl flex items-center justify-center transition active:scale-95 disabled:opacity-50 ${
                run === 4
                  ? 'bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-900/30'
                  : run === 6
                  ? 'bg-purple-600 hover:bg-purple-500 text-white shadow-lg shadow-purple-900/30'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700'
              }`}
            >
              {run}
            </button>
          ))}
        </div>
      </div>

      {/* Extras and Wicket */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-2 pt-2 border-t border-slate-800">
        <button
          type="button"
          disabled={isSubmitting}
          onClick={() => handleExtra('wide', 1)}
          className="py-3 px-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-400 rounded-xl font-bold text-sm transition"
        >
          Wide (1 wd)
        </button>
        <button
          type="button"
          disabled={isSubmitting}
          onClick={() => handleExtra('no_ball', 1)}
          className="py-3 px-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-400 rounded-xl font-bold text-sm transition"
        >
          No Ball (1 nb)
        </button>
        <button
          type="button"
          disabled={isSubmitting}
          onClick={() => handleExtra('leg_bye', 1)}
          className="py-3 px-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 rounded-xl font-semibold text-sm transition"
        >
          Leg Bye (1 lb)
        </button>
        <button
          type="button"
          disabled={isSubmitting}
          onClick={() => handleExtra('bye', 1)}
          className="py-3 px-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 rounded-xl font-semibold text-sm transition"
        >
          Bye (1 b)
        </button>
        <button
          type="button"
          disabled={isSubmitting}
          onClick={() => setShowWicketModal(true)}
          className="col-span-2 md:col-span-1 py-3 px-2 bg-red-600 hover:bg-red-500 text-white rounded-xl font-bold text-sm shadow-lg shadow-red-950/50 transition flex items-center justify-center gap-1"
        >
          <AlertCircle className="w-4 h-4" />
          Wicket (OUT)
        </button>
      </div>

      {/* Wicket Confirmation Modal */}
      {showWicketModal && (
        <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-sm w-full p-6 space-y-4">
            <h4 className="text-lg font-bold text-white flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-red-500" />
              Dismissal Details
            </h4>
            <div className="space-y-2">
              <label className="text-xs text-slate-400 font-medium">How was the batter dismissed?</label>
              <select
                value={wicketType}
                onChange={(e) => setWicketType(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2.5 text-sm text-white"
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
                className="px-4 py-2 rounded-lg text-sm bg-slate-800 text-slate-300 hover:bg-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmWicket}
                className="px-4 py-2 rounded-lg text-sm font-semibold bg-red-600 text-white hover:bg-red-500"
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
