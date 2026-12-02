import jwt from "jsonwebtoken";
import type { IUser } from "../model/User.js";

export const APP_TOKEN_ISSUER = "the-reading-retreat.user";
export const APP_TOKEN_AUDIENCE = "the-reading-retreat.services";

export function signAppToken(user: IUser) {
  const encodedPrivateKey = process.env.JWT_PRIVATE_KEY_BASE64;
  if (!encodedPrivateKey) throw new Error("JWT_PRIVATE_KEY_BASE64 is required to issue an application session");
  const privateKey = Buffer.from(encodedPrivateKey, "base64").toString("utf8");

  const userId = user._id.toString();
  const tokenUser = {
    _id: userId,
    name: user.name,
    email: user.email,
    image: user.image,
    instagram: user.instagram,
    facebook: user.facebook,
    linkedin: user.linkedin,
    bio: user.bio,
  };

  return jwt.sign(
    { user: tokenUser },
    privateKey,
    {
      algorithm: "RS256",
      audience: APP_TOKEN_AUDIENCE,
      issuer: APP_TOKEN_ISSUER,
      subject: userId,
      expiresIn: "1h",
    }
  );
}
