import { NextFunction, Request, Response } from "express";
import jwt, { JwtPayload } from "jsonwebtoken";

const APP_TOKEN_ISSUER = "the-reading-retreat.user";
const APP_TOKEN_AUDIENCE = "the-reading-retreat.services";

interface IUser extends Document {
  _id: string;
  name: string;
  email: string;
  image: string;
  instagram: string;
  facebook: string;
  linkedin: string;
  bio: string;
}

export interface AuthenticatedRequest extends Request {
  user?: IUser | null;
}

export const isAuth = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      res.status(401).json({
        message: "Please Login - No auth header",
      });
      return;
    }

    const [scheme, token, ...extra] = authHeader.split(" ");
    if (scheme !== "Bearer" || !token || extra.length) {
      res.status(401).json({ message: "A valid bearer token is required" });
      return;
    }

    const encodedPublicKey = process.env.JWT_PUBLIC_KEY_BASE64;
    if (!encodedPublicKey) {
      res.status(503).json({ message: "Authentication is not configured" });
      return;
    }
    const publicKey = Buffer.from(encodedPublicKey, "base64").toString("utf8");

    const decodeValue = jwt.verify(
      token,
      publicKey,
      { algorithms: ["RS256"], audience: APP_TOKEN_AUDIENCE, issuer: APP_TOKEN_ISSUER }
    ) as JwtPayload;

    const tokenUser = decodeValue?.user as Partial<IUser> | undefined;
    if (
      !tokenUser ||
      typeof decodeValue.sub !== "string" ||
      tokenUser._id?.toString() !== decodeValue.sub ||
      typeof tokenUser.email !== "string" ||
      typeof tokenUser.name !== "string" ||
      typeof decodeValue.iat !== "number" ||
      typeof decodeValue.exp !== "number"
    ) {
      res.status(401).json({
        message: "Invalid token",
      });
      return;
    }

    req.user = tokenUser as IUser;
    next();
  } catch {
    res.status(401).json({
      message: "Please Login - Jwt error",
    });
  }
};

export const isAdmin = (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void => {
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const userEmail = req.user?.email?.trim().toLowerCase();

  if (!adminEmail) {
    res.status(503).json({ message: "Admin access is not configured" });
    return;
  }

  if (!userEmail || userEmail !== adminEmail) {
    res.status(403).json({ message: "Admin access required" });
    return;
  }

  next();
};
