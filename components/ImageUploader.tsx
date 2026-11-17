'use client';

import React, { useState, useRef } from 'react';
import Image from 'next/image';
import { Upload, X, Loader2, Image as ImageIcon } from 'lucide-react';
import { uploadAsset } from '@/lib/storage';

interface ImageUploaderProps {
  label: string;
  folder: 'teams' | 'players';
  entityId: string;
  currentUrl?: string | null;
  onUploadSuccess: (url: string) => void;
}

export default function ImageUploader({
  label,
  folder,
  entityId,
  currentUrl,
  onUploadSuccess,
}: ImageUploaderProps) {
  const [preview, setPreview] = useState<string | null>(currentUrl || null);
  const [uploading, setUploading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setErrorMsg(null);

    // Instant local preview
    const objectUrl = URL.createObjectURL(file);
    setPreview(objectUrl);

    // Upload to Supabase Storage
    setUploading(true);
    try {
      const publicUrl = await uploadAsset(file, folder, entityId || 'temp');
      if (publicUrl) {
        setPreview(publicUrl);
        onUploadSuccess(publicUrl);
      } else {
        setErrorMsg('Upload failed. Check Supabase connection and bucket policies.');
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Upload failed';
      setErrorMsg(message);
    } finally {
      setUploading(false);
    }
  };

  const clearImage = () => {
    setPreview(null);
    onUploadSuccess('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-2">
      <label className="block text-sm font-medium text-slate-300">{label}</label>

      <div className="flex items-center gap-4">
        {/* Preview box */}
        <div className="relative w-24 h-24 rounded-xl border-2 border-dashed border-slate-700 bg-slate-900 flex items-center justify-center overflow-hidden">
          {preview ? (
            <>
              <Image
                src={preview}
                alt="Preview"
                fill
                className="object-cover"
              />
              <button
                type="button"
                onClick={clearImage}
                className="absolute top-1 right-1 bg-red-600/80 hover:bg-red-600 text-white p-1 rounded-full text-xs transition"
                title="Remove image"
              >
                <X className="w-3 h-3" />
              </button>
            </>
          ) : (
            <div className="text-center p-2 text-slate-500">
              <ImageIcon className="w-6 h-6 mx-auto mb-1 opacity-50" />
              <span className="text-[10px] block">No image</span>
            </div>
          )}

          {uploading && (
            <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
              <Loader2 className="w-6 h-6 text-emerald-400 animate-spin" />
            </div>
          )}
        </div>

        {/* Upload Button & instructions */}
        <div className="flex-1">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/svg+xml"
            onChange={handleFileChange}
            className="hidden"
            id={`file-upload-${folder}-${label.replace(/\s+/g, '-').toLowerCase()}`}
          />
          <label
            htmlFor={`file-upload-${folder}-${label.replace(/\s+/g, '-').toLowerCase()}`}
            className="inline-flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-medium rounded-lg cursor-pointer border border-slate-700 transition"
          >
            <Upload className="w-4 h-4 text-emerald-400" />
            {preview ? 'Change Image' : 'Upload Image'}
          </label>
          <p className="text-xs text-slate-500 mt-1">PNG, JPG, WEBP or SVG (Max 3MB)</p>
          {errorMsg && <p className="text-xs text-red-400 mt-1">{errorMsg}</p>}
        </div>
      </div>
    </div>
  );
}
