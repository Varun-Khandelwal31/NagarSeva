/**
 * Utility to compress base64 images client-side before sending to Gemini / Firestore
 * This prevents exceeding Firestore's 1MB document size limit and improves upload times.
 */
export function compressImage(
  base64Str: string,
  maxWidth = 1024,
  maxHeight = 1024,
  quality = 0.75
): Promise<string> {
  return new Promise((resolve, reject) => {
    // If it is not an image (e.g. video), return it as is
    if (!base64Str.startsWith('data:image/')) {
      resolve(base64Str);
      return;
    }

    const img = new Image();
    img.src = base64Str;
    img.onload = () => {
      let width = img.width;
      let height = img.height;

      // Maintain aspect ratio while ensuring dimensions are within bounds
      if (width > height) {
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
      } else {
        if (height > maxHeight) {
          width = Math.round((width * maxHeight) / height);
          height = maxHeight;
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        // Fallback to original if we can't get canvas context
        resolve(base64Str);
        return;
      }

      // Draw image onto canvas
      ctx.drawImage(img, 0, 0, width, height);

      // Export canvas to base64 JPEG
      try {
        const compressedBase64 = canvas.toDataURL('image/jpeg', quality);
        resolve(compressedBase64);
      } catch (err) {
        // Fallback on security or other errors
        console.warn('Canvas export failed, using original base64:', err);
        resolve(base64Str);
      }
    };

    img.onerror = (err) => {
      console.error('Failed to load image for compression:', err);
      // Fallback to original base64 on error
      resolve(base64Str);
    };
  });
}
