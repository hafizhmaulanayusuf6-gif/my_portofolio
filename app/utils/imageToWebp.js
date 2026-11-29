export const MAX_UPLOAD_WEBP_BYTES = 5 * 1024 * 1024;
const MAX_SOURCE_RASTER_BYTES = 20 * 1024 * 1024;

export const WEBP_PRESETS = {
  project: {
    maxDimension: 1920,
    quality: 0.86,
    label: 'Project image (max 1920px WebP)',
  },
  certificate: {
    maxDimension: 2400,
    quality: 0.91,
    label: 'Certificate preview (max 2400px WebP)',
  },
  default: {
    maxDimension: 1920,
    quality: 0.86,
    label: 'Portfolio image (max 1920px WebP)',
  },
};

export const ACCEPTED_RASTER_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);

export function formatByteSize(bytes) {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

export async function hasWebpMagicBytes(blob) {
  if (!blob || blob.size < 12) return false;
  const header = new Uint8Array(await blob.slice(0, 12).arrayBuffer());
  const riff = String.fromCharCode(header[0], header[1], header[2], header[3]);
  const webp = String.fromCharCode(header[8], header[9], header[10], header[11]);
  return riff === 'RIFF' && webp === 'WEBP';
}

function replaceExtensionWithWebp(filename) {
  const base = String(filename || 'image').replace(/\.[^/.]+$/, '').trim() || 'image';
  return `${base}.webp`;
}

async function decodeRasterSource(file) {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => bitmap.close(),
      };
    } catch {
      // Fall back to HTMLImageElement decoding below
    }
  }

  return await new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({
        source: img,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        cleanup: () => URL.revokeObjectURL(objectUrl),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not decode the selected image file.'));
    };
    img.src = objectUrl;
  });
}

function canvasToWebpBlob(canvas, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Browser could not encode the image to WebP.'));
          return;
        }
        resolve(blob);
      },
      'image/webp',
      quality,
    );
  });
}

export async function convertImageToWebp(file, options = {}) {
  if (!file) {
    throw new Error('No image file selected.');
  }

  const mime = String(file.type || '').toLowerCase();
  if (!ACCEPTED_RASTER_MIMES.has(mime)) {
    throw new Error('Only JPG, JPEG, PNG, and WEBP image files are accepted.');
  }

  if (file.size === 0) {
    throw new Error('The selected image file is empty.');
  }

  if (file.size > MAX_SOURCE_RASTER_BYTES) {
    throw new Error('Source image is too large to convert in the browser (maximum 20 MB input).');
  }

  const preset = WEBP_PRESETS[options.preset] || WEBP_PRESETS.default;
  const maxDimension = options.maxDimension || preset.maxDimension;
  const quality = options.quality || preset.quality;

  const decoded = await decodeRasterSource(file);

  try {
    const srcWidth = decoded.width;
    const srcHeight = decoded.height;
    if (!srcWidth || !srcHeight) {
      throw new Error('Could not read valid image dimensions.');
    }

    const longestSide = Math.max(srcWidth, srcHeight);
    const needsResize = longestSide > maxDimension;

    // Keep an already-valid, already-sized WebP intact without recompression loss
    if (mime === 'image/webp' && !needsResize && file.size <= MAX_UPLOAD_WEBP_BYTES) {
      const validMagic = await hasWebpMagicBytes(file);
      if (validMagic) {
        const normalizedFile = new File([file], replaceExtensionWithWebp(file.name), {
          type: 'image/webp',
          lastModified: Date.now(),
        });
        return {
          file: normalizedFile,
          originalName: file.name,
          originalSize: file.size,
          outputSize: normalizedFile.size,
          width: srcWidth,
          height: srcHeight,
          converted: false,
          format: 'WebP',
        };
      }
    }

    // Never upscale smaller images
    const scale = Math.min(1, maxDimension / longestSide);
    const targetWidth = Math.max(1, Math.round(srcWidth * scale));
    const targetHeight = Math.max(1, Math.round(srcHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) {
      throw new Error('Canvas 2D context is unavailable for WebP conversion.');
    }

    // Clear transparent canvas so PNG alpha channels stay intact
    ctx.clearRect(0, 0, targetWidth, targetHeight);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(decoded.source, 0, 0, targetWidth, targetHeight);

    const webpBlob = await canvasToWebpBlob(canvas, quality);
    const validWebp = webpBlob.type === 'image/webp' && await hasWebpMagicBytes(webpBlob);
    if (!validWebp) {
      throw new Error('WebP conversion is not supported or produced an invalid WebP file in this browser.');
    }

    if (webpBlob.size > MAX_UPLOAD_WEBP_BYTES) {
      throw new Error(`Converted WebP (${formatByteSize(webpBlob.size)}) still exceeds the 5 MB upload limit.`);
    }

    const outputFile = new File([webpBlob], replaceExtensionWithWebp(file.name), {
      type: 'image/webp',
      lastModified: Date.now(),
    });

    return {
      file: outputFile,
      originalName: file.name,
      originalSize: file.size,
      outputSize: outputFile.size,
      width: targetWidth,
      height: targetHeight,
      converted: true,
      format: 'WebP',
    };
  } finally {
    decoded.cleanup();
  }
}
