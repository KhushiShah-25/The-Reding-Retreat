import { v2 as cloudinary } from "cloudinary";

export function getBlogImagePublicId(imageUrl: string | undefined) {
  if (!imageUrl || !process.env.Cloud_Name) return undefined;

  try {
    const url = new URL(imageUrl);
    const prefix = `/${process.env.Cloud_Name}/image/upload/`;
    if (!url.pathname.startsWith(prefix)) return undefined;

    const parts = url.pathname.slice(prefix.length).split("/").filter(Boolean);
    if (parts[0] && /^v\d+$/.test(parts[0])) parts.shift();
    let publicId = parts.join("/");
    publicId = publicId.replace(/\.[a-zA-Z0-9]+$/, "");

    return publicId.startsWith("blogs/") ? publicId : undefined;
  } catch {
    return undefined;
  }
}

export async function destroyBlogImage(imageUrl: string | undefined) {
  const publicId = getBlogImagePublicId(imageUrl);
  if (!publicId) return false;

  try {
    const result = await cloudinary.uploader.destroy(publicId);
    return result.result === "ok" || result.result === "not found";
  } catch {
    console.error("Cloudinary blog image cleanup failed");
    return false;
  }
}
