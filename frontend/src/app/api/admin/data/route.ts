import {
  getInternalServiceUrl,
  requireAdminAppToken,
} from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const access = await requireAdminAppToken();
  if ("response" in access) return access.response;

  const userService = getInternalServiceUrl(
    "USER_SERVICE_INTERNAL_URL",
    "NEXT_PUBLIC_USER_SERVICE_URL",
    "http://localhost:5000"
  );
  const authorService = getInternalServiceUrl(
    "AUTHOR_SERVICE_INTERNAL_URL",
    "NEXT_PUBLIC_AUTHOR_SERVICE_URL",
    "http://localhost:5001"
  );

  try {
    const headers = { Authorization: `Bearer ${access.token}` };
    const [usersResponse, blogsResponse] = await Promise.all([
      fetch(`${userService}/api/v1/admin/users`, { headers, cache: "no-store" }),
      fetch(`${authorService}/api/v1/admin/blogs`, { headers, cache: "no-store" }),
    ]);

    const [users, blogs] = await Promise.all([
      usersResponse.json().catch(() => null),
      blogsResponse.json().catch(() => null),
    ]);

    if (!usersResponse.ok) {
      return Response.json(
        { message: users?.message || "Could not load the user directory." },
        { status: usersResponse.status }
      );
    }
    if (!blogsResponse.ok) {
      return Response.json(
        { message: blogs?.message || "Could not load blog moderation data." },
        { status: blogsResponse.status }
      );
    }

    return Response.json({ users, blogs });
  } catch {
    return Response.json(
      { message: "Admin services are unavailable. Check service health and retry." },
      { status: 503 }
    );
  }
}
