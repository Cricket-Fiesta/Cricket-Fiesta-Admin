import { supabase } from './supabaseClient';

const BUCKET_NAME = process.env.NEXT_PUBLIC_STORAGE_BUCKET || 'cricket-assets';

/**
 * Uploads an image (team logo or player photo) to Supabase Storage
 * and returns the public CDN URL.
 *
 * @param file - The file object from <input type="file" />
 * @param folder - 'teams' or 'players'
 * @param entityId - ID or slug of the team/player
 * @returns Public URL string or null if failed
 */
export async function uploadAsset(
  file: File,
  folder: 'teams' | 'players',
  entityId: string
): Promise<string | null> {
  try {
    // Validate file type
    const validTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml'];
    if (!validTypes.includes(file.type)) {
      throw new Error('Invalid file format. Please upload JPEG, PNG, WEBP, or SVG.');
    }

    // Validate size (max 3MB)
    const maxSize = 3 * 1024 * 1024;
    if (file.size > maxSize) {
      throw new Error('File size exceeds 3MB limit.');
    }

    // Create unique filename: e.g. teams/team123_171000000.png
    const fileExt = file.name.split('.').pop() || 'png';
    const cleanId = entityId.replace(/[^a-zA-Z0-9_-]/g, '_');
    const filePath = `${folder}/${cleanId}_${Date.now()}.${fileExt}`;

    const { error: uploadError } = await supabase.storage
      .from(BUCKET_NAME)
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: true,
      });

    if (uploadError) {
      console.error('Storage upload error:', uploadError);
      throw uploadError;
    }

    // Retrieve the public URL
    const { data } = supabase.storage
      .from(BUCKET_NAME)
      .getPublicUrl(filePath);

    return data.publicUrl;
  } catch (error) {
    console.error('Failed to upload image:', error);
    return null;
  }
}
