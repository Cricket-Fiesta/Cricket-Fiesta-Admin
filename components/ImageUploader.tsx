'use client';

import React, { useState, useRef } from 'react';
import { Upload, X, Loader2, Image as ImageIcon, CheckCircle2 } from 'lucide-react';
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
  const [uploadedOk, setUploadedOk] = useState<boolean>(!!currentUrl);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setErrorMsg(null);
    setUploadedOk(false);

    // Instant local preview
    const objectUrl = URL.createObjectURL(file);
    setPreview(objectUrl);

    setUploading(true);
    const result = await uploadAsset(file, folder, entityId || 'temp');
    setUploading(false);

    if (result.url) {
      setPreview(result.url);
      setUploadedOk(true);
      onUploadSuccess(result.url);
    } else {
      setUploadedOk(false);
      setErrorMsg(result.error || 'Upload failed. Check Supabase storage bucket and policies.');
    }
  };

  const clearImage = () => {
    setPreview(null);
    setUploadedOk(false);
    setErrorMsg(null);
    onUploadSuccess('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-2">
      <label className="block text-sm font-semibold text-blue-950">{label}</label>

      <div className="flex items-center gap-4">
        <div className="relative w-24 h-24 rounded-xl border-2 border-dashed border-blue-200 bg-white flex items-center justify-center overflow-hidden flex-shrink-0">
          {preview ? (
            <>
              <img
                src={preview}
                alt="Preview"
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={clearImage}
                className="absolute top-1 right-1 bg-blue-900/80 hover:bg-blue-900 text-white p-1 rounded-full text-xs transition"
                title="Remove image"
              >
                <X className="w-3 h-3" />
              </button>
            </>
          ) : (
            <div className="text-center p-2 text-blue-300">
              <ImageIcon className="w-6 h-6 mx-auto mb-1" />
              <span className="text-[10px] block text-blue-400">No image</span>
            </div>
          )}

          {uploading && (
            <div className="absolute inset-0 bg-blue-950/50 flex items-center justify-center">
              <Loader2 className="w-6 h-6 text-white animate-spin" />
            </div>
          )}
        </div>

        <div className="flex-1">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
            id={`file-upload-${folder}-${label.replace(/\s+/g, '-').toLowerCase()}`}
          />
          <label
            htmlFor={`file-upload-${folder}-${label.replace(/\s+/g, '-').toLowerCase()}`}
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-lg cursor-pointer shadow-sm transition"
          >
            <Upload className="w-4 h-4" />
            {uploading ? 'Uploading...' : preview ? 'Change Image' : 'Upload Image'}
          </label>
          <p className="text-xs text-slate-500 mt-1.5">PNG, JPG, WEBP or SVG (Max 10MB)</p>

          {uploadedOk && !uploading && (
            <p className="text-xs text-blue-700 font-semibold mt-1.5 flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5 text-blue-600" />
              Image uploaded successfully! Ready to save.
            </p>
          )}

          {errorMsg && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 px-2.5 py-1.5 rounded-lg mt-1.5 font-medium">
              Upload Error: {errorMsg}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
