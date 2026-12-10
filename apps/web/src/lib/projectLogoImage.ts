// FILE: projectLogoImage.ts
// Purpose: Turn an uploaded image file into a small data URL that fits the persisted
//          project appearance. Downscales with a canvas so localStorage stays bounded.
// Layer: Web lib (browser)
// Exports: readProjectLogoFile, PROJECT_LOGO_MAX_INPUT_BYTES

import { PROJECT_LOGO_MAX_PERSISTED_LENGTH } from "./projectAppearance";

/** Largest file accepted from the file picker; it is downscaled before it is stored. */
export const PROJECT_LOGO_MAX_INPUT_BYTES = 10 * 1024 * 1024;
const ACCEPTED_IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/gif", "image/webp"]);
const LOGO_MAX_EDGE = 400;

/** Reads an image file as a project logo, or throws a user-facing message. */
export async function readProjectLogoFile(file: File): Promise<string> {
  if (!ACCEPTED_IMAGE_TYPES.has(file.type)) {
    throw new Error("Choose a PNG, JPEG, GIF, or WebP image.");
  }
  if (file.size > PROJECT_LOGO_MAX_INPUT_BYTES) {
    throw new Error("The image is larger than 10 MB.");
  }
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, LOGO_MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("This browser cannot prepare the logo image.");
    context.drawImage(bitmap, 0, 0, width, height);
    for (const type of ["image/png", "image/webp"]) {
      const dataUrl = canvas.toDataURL(type);
      if (dataUrl.length <= PROJECT_LOGO_MAX_PERSISTED_LENGTH) return dataUrl;
    }
    throw new Error("The logo image is too detailed. Choose a simpler image.");
  } finally {
    bitmap.close();
  }
}
