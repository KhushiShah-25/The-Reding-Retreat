import {
  getInternalServiceUrl,
  requireAdminAppToken,
} from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const access = await requireAdminAppToken();
  if ("response" in access) return access.response;

  const { id } = await context.params;
  const authorService = getInternalServiceUrl(
    "AUTHOR_SERVICE_INTERNAL_URL",
    "NEXT_PUBLIC_AUTHOR_SERVICE_URL",
    "http://localhost:5001"
  );

  try {
    const response = await fetch(`${authorService}/api/v1/admin/blogs/${id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${access.token}` },
      cache: "no-store",
    });
    const payload = await response.json().catch(() => ({}));
    return Response.json(payload, { status: response.status });
  } catch {
    return Response.json(
      { message: "The author service is unavailable. Try again shortly." },
      { status: 503 }
    );
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const access = await requireAdminAppToken();
  if ("response" in access) return access.response;

  const { id } = await context.params;
  const authorService = getInternalServiceUrl(
    "AUTHOR_SERVICE_INTERNAL_URL",
    "NEXT_PUBLIC_AUTHOR_SERVICE_URL",
    "http://localhost:5001"
  );

  try {
    const response = await fetch(`${authorService}/api/v1/admin/blogs/${id}/status`, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${access.token}`,
        "Content-Type": "application/json",
      },
      body: await request.text(),
      cache: "no-store",
    });
    const payload = await response.json().catch(() => ({}));
    return Response.json(payload, { status: response.status });
  } catch {
    return Response.json(
      { message: "The author service is unavailable. Try again shortly." },
      { status: 503 }
    );
  }
}
