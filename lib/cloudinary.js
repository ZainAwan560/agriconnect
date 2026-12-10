// Cloudinary — farmer ki crop photo yahan save hoti hai.
// Keys .env.local / Vercel Environment Variables se aati hain.
// Account na ho to ye helper saaf error deta hai; baaki app chalti
// rehti hai (photo ke baghair listing ban jati hai).
import { v2 as cloudinary } from "cloudinary";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

export function cloudinaryReady() {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );
}

export async function uploadCropPhoto(dataUrl) {
  if (!cloudinaryReady()) return null;
  const res = await cloudinary.uploader.upload(dataUrl, {
    folder: "agriconnect/crops",
  });
  return res.secure_url;
}

export default cloudinary;
