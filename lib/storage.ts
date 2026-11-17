import { supabase } from './supabaseClient';

const BUCKET_NAME = process.env.NEXT_PUBLIC_STORAGE_BUCKET || 'cricket-assets';

export interface UploadResult {
  url: string | null;
  error: string | null;
}

/**
 * Uploads an image (team logo or player photo) to Supabase Storage
 * and returns the public CDN URL or a clear error message.
 */
export async function uploadAsset(
  file: File,
  folder: 'teams' | 'players',
  entityId: string
): Promise<UploadResult> {
  try {
    // Allow all standard image formats
    if (!file.type.startsWith('image/')) {
      return { url: null, error: 'Invalid file format. Please select an image file.' };
    }

    // Validate size (max 10MB)
    const maxSize = 10 * 1024 * 1024;
    if (file.size > maxSize) {
      return { url: null, error: 'File size exceeds 10MB limit.' };
    }

    const fileExt = file.name.split('.').pop()?.toLowerCase() || 'png';
    const cleanId = entityId.replace(/[^a-zA-Z0-9_-]/g, '_') || 'asset';
    const filePath = `${folder}/${cleanId}_${Date.now()}.${fileExt}`;

    const { error: uploadError } = await supabase.storage
      .from(BUCKET_NAME)
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: true,
        contentType: file.type,
      });

    if (uploadError) {
      console.error('Storage upload error:', uploadError);
      return { url: null, error: uploadError.message };
    }

    const { data } = supabase.storage
      .from(BUCKET_NAME)
      .getPublicUrl(filePath);

    return { url: data.publicUrl, error: null };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unexpected upload error';
    console.error('Failed to upload image:', err);
    return { url: null, error: msg };
  }
}
