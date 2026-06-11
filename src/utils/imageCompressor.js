import * as ImageManipulator from 'expo-image-manipulator';
import * as FileSystem from 'expo-file-system/legacy';
import { supabase } from '../lib/supabase';

/**
 * Compresses an image to a max width of 800px and JPEG quality of 0.6.
 * Returns the URI of the compressed image.
 */
export async function compressReceiptImage(uri) {
  try {
    const manipResult = await ImageManipulator.manipulateAsync(
      uri,
      [{ resize: { width: 800 } }], // Resize to max width 800px (height scales automatically)
      { compress: 0.6, format: ImageManipulator.SaveFormat.JPEG } // 60% quality JPEG
    );

    // Optional: Log size to verify it's under 200KB
    const fileInfo = await FileSystem.getInfoAsync(manipResult.uri);
    console.log(`Compressed image size: ${(fileInfo.size / 1024).toFixed(2)} KB`);

    return manipResult.uri;
  } catch (error) {
    console.error("Error compressing image:", error);
    throw new Error("Failed to compress image");
  }
}

/**
 * Uploads a compressed image URI to Supabase Storage.
 */
export async function uploadReceipt(uri, bookingId) {
  try {
    const compressedUri = await compressReceiptImage(uri);

    // Convert URI to Blob for upload
    const response = await fetch(compressedUri);
    const blob = await response.blob();
    
    // Extract file extension and construct path
    const fileExt = compressedUri.split('.').pop() || 'jpeg';
    const filePath = `receipt_${bookingId}_${Date.now()}.${fileExt}`;

    const { data, error } = await supabase.storage
      .from('receipts')
      .upload(filePath, blob, {
        contentType: `image/${fileExt}`,
        upsert: false,
      });

    if (error) {
      throw error;
    }

    // Return the public URL
    const { data: { publicUrl } } = supabase.storage
      .from('receipts')
      .getPublicUrl(filePath);

    return publicUrl;
  } catch (error) {
    console.error("Error uploading receipt:", error);
    throw new Error("Failed to upload receipt: " + error.message);
  }
}
