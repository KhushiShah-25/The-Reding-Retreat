import { auth, currentUser } from "@clerk/nextjs/server";
import { cookies } from "next/headers";

type AdminTokenResult = { token: string } | { response: Response };

export async function requireAdminAppToken(): Promise<AdminTokenResult> {
  const { userId } = await auth();
  if (!userId) {
    return { response: Response.json({ message: "Sign in to continue." }, { status: 401 }) };
  }

  const expectedEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (!expectedEmail) {
    return {
      response: Response.json(
        { message: "Admin access is not configured." },
        { status: 503 }
      ),
    };
  }

  const signedInEmail = (await currentUser())?.primaryEmailAddress?.emailAddress
    ?.trim()
    .toLowerCase();
  if (signedInEmail !== expectedEmail) {
    return { response: Response.json({ message: "Admin access required." }, { status: 403 }) };
  }

  const token = (await cookies()).get("token")?.value;
  if (!token) {
    return {
      response: Response.json(
        { message: "The app session is missing. Sign in again." },
        { status: 401 }
      ),
    };
  }

  return { token };
}

export function getInternalServiceUrl(
  internalName: "USER_SERVICE_INTERNAL_URL" | "AUTHOR_SERVICE_INTERNAL_URL",
  publicName: "NEXT_PUBLIC_USER_SERVICE_URL" | "NEXT_PUBLIC_AUTHOR_SERVICE_URL",
  fallback: string
) {
  return (process.env[internalName] || process.env[publicName] || fallback).replace(
    /\/+$/,
    ""
  );
}
