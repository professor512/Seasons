import * as ImagePicker from 'expo-image-picker';

import { supabase } from './supabase';

const BUCKET = 'product-images';

/**
 * Lets an admin pick a photo from the phone's gallery, crops it square,
 * uploads it to Supabase Storage and returns its public URL.
 * Returns null if the admin cancels.
 */
export async function pickAndUploadProductImage(): Promise<string | null> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 0.8,
  });
  if (result.canceled || !result.assets[0]) return null;
  return uploadAsset(result.assets[0]);
}

/**
 * Picks several photos at once (no cropping, since the system cropper only
 * works on one) and uploads them. Returns their URLs in the order picked.
 */
export async function pickAndUploadProductImages(limit: number): Promise<string[]> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: true,
    selectionLimit: limit,
    orderedSelection: true,
    quality: 0.8,
  });
  if (result.canceled) return [];
  return Promise.all(result.assets.slice(0, limit).map(uploadAsset));
}

async function uploadAsset(asset: ImagePicker.ImagePickerAsset): Promise<string> {
  const contentType = asset.mimeType ?? 'image/jpeg';
  const ext = contentType.split('/')[1]?.replace('jpeg', 'jpg') ?? 'jpg';
  const path = `products/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

  const body = await (await fetch(asset.uri)).arrayBuffer();
  const { error } = await supabase.storage.from(BUCKET).upload(path, body, { contentType });
  if (error) throw error;

  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}
