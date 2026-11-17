'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Save, ShieldCheck } from 'lucide-react';
import { supabase } from '@/lib/supabaseClient';
import ImageUploader from '@/components/ImageUploader';

export default function NewTeamPage() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [shortName, setShortName] = useState('');
  const [colorCode, setColorCode] = useState('#1d4ed8');
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !shortName.trim()) {
      setErrorMsg('Please enter both team name and short code.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    const { error } = await supabase.from('teams').insert([
      {
        name: name.trim(),
        short_name: shortName.trim().toUpperCase(),
        color_code: colorCode,
        logo_url: logoUrl,
      },
    ]);

    if (error) {
      setErrorMsg(error.message);
      setSubmitting(false);
    } else {
      router.push('/teams');
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <Link
        href="/teams"
        className="inline-flex items-center gap-2 text-sm font-semibold text-blue-700 hover:text-blue-900"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Teams
      </Link>

      <div className="bg-white border border-blue-100 rounded-2xl p-6 sm:p-8 space-y-6 shadow-sm">
        <div>
          <h1 className="text-2xl font-extrabold text-blue-950 flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-blue-600" />
            Add New Cricket Team
          </h1>
          <p className="text-sm text-slate-600">
            Register a team and upload their official emblem/logo.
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
              label="Team Emblem / Logo"
              folder="teams"
              entityId={shortName.toLowerCase() || 'team'}
              currentUrl={logoUrl}
              onUploadSuccess={(url) => setLogoUrl(url)}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-blue-950 mb-1">
                Team Full Name *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Royal Strikers"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-white border border-blue-200 rounded-xl px-4 py-2.5 text-blue-950 placeholder-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-blue-950 mb-1">
                Short Name / Code (2-4 letters) *
              </label>
              <input
                type="text"
                required
                maxLength={5}
                placeholder="e.g. RS"
                value={shortName}
                onChange={(e) => setShortName(e.target.value)}
                className="w-full bg-white border border-blue-200 rounded-xl px-4 py-2.5 text-blue-950 placeholder-slate-400 uppercase focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100 text-sm font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-blue-950 mb-1">
              Team Brand Color
            </label>
            <div className="flex items-center gap-3">
              <input
                type="color"
                value={colorCode}
                onChange={(e) => setColorCode(e.target.value)}
                className="w-10 h-10 rounded-lg cursor-pointer bg-white border border-blue-200 p-0.5"
              />
              <span className="font-mono text-sm text-slate-600">{colorCode}</span>
            </div>
          </div>

          <div className="pt-4 border-t border-blue-100 flex justify-end gap-3">
            <Link
              href="/teams"
              className="px-5 py-2.5 rounded-xl text-sm font-semibold text-blue-800 bg-blue-50 hover:bg-blue-100 transition"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={submitting}
              className="flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 transition shadow-sm disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              {submitting ? 'Saving...' : 'Save Team'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
