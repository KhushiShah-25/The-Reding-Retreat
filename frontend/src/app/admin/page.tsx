import Link from "next/link";
import { auth, currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import AdminControls from "./AdminControls";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export const dynamic = "force-dynamic";

interface HealthPayload {
  status?: string;
  dependencies?: Record<string, string>;
}

type ServiceMetrics = Record<string, string>;

const services = [
  {
    name: "User Service",
    port: 5000,
    purpose: "Clerk sign-in exchange, JWT sessions, and user profiles.",
    storage: "MongoDB",
    url:
      process.env.USER_SERVICE_INTERNAL_URL ||
      process.env.NEXT_PUBLIC_USER_SERVICE_URL ||
      "http://localhost:5000",
  },
  {
    name: "Author Service",
    port: 5001,
    purpose: "Create, edit, and delete blogs; Gemini writing helpers.",
    storage: "Neon Postgres, Cloudinary, RabbitMQ",
    url:
      process.env.AUTHOR_SERVICE_INTERNAL_URL ||
      process.env.NEXT_PUBLIC_AUTHOR_SERVICE_URL ||
      "http://localhost:5001",
  },
  {
    name: "Blog Service",
    port: 5002,
    purpose: "Blog feed, comments, saved posts, and Redis caching.",
    storage: "Neon Postgres, Redis, RabbitMQ",
    url:
      process.env.BLOG_SERVICE_INTERNAL_URL ||
      process.env.NEXT_PUBLIC_BLOG_SERVICE_URL ||
      "http://localhost:5002",
  },
];

async function getServiceHealth(url: string) {
  try {
    const response = await fetch(`${url.replace(/\/+$/, "")}/health/ready`, {
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    });
    const payload = (await response.json()) as HealthPayload;
    let metrics: ServiceMetrics = {};
    try {
      const metricsResponse = await fetch(`${url.replace(/\/+$/, "")}/metrics`, {
        cache: "no-store",
        signal: AbortSignal.timeout(3000),
      });
      if (metricsResponse.ok) {
        const body = await metricsResponse.text();
        const outbox = body.match(/^cache_invalidation_outbox_pending\{[^}]*\}\s+([\d.]+)/m);
        const retrying = body.match(/^cache_invalidation_outbox_retrying\{[^}]*\}\s+([\d.]+)/m);
        const deadLettered = body.match(/^cache_invalidation_messages_total\{[^}]*result="dead_lettered"[^}]*\}\s+([\d.]+)/m);
        const retried = body.match(/^cache_invalidation_messages_total\{[^}]*result="retried"[^}]*\}\s+([\d.]+)/m);
        const consumer = body.match(/^cache_consumer_connected\{[^}]*\}\s+([\d.]+)/m);
        if (outbox) metrics["Cache events waiting"] = outbox[1];
        if (retrying) metrics["Cache events retrying"] = retrying[1];
        if (deadLettered) metrics["Invalidations dead-lettered"] = deadLettered[1];
        if (retried) metrics["Invalidations retried"] = retried[1];
        if (consumer) metrics["Cache consumer"] = consumer[1] === "1" ? "connected" : "offline";
      }
    } catch {
      metrics = {};
    }
    return {
      status: response.ok && payload.status === "ok" ? "Healthy" : "Degraded",
      dependencies: payload.dependencies || {},
      metrics,
    };
  } catch {
    return { status: "Unreachable", dependencies: {} as Record<string, string>, metrics: {} as ServiceMetrics };
  }
}

export default async function AdminPage() {
  const { userId } = await auth();
  if (!userId) redirect("/login");

  const expectedAdminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (!expectedAdminEmail) {
    return (
      <main className="admin-page container mx-auto max-w-3xl px-4 py-12">
        <Card>
          <CardHeader>
            <CardTitle>Admin access is not configured</CardTitle>
            <CardDescription>
              Set <code>ADMIN_EMAIL</code> in <code>frontend/.env.local</code>
              and restart the frontend.
            </CardDescription>
          </CardHeader>
        </Card>
      </main>
    );
  }

  const clerkUser = await currentUser();
  const signedInEmail = clerkUser?.primaryEmailAddress?.emailAddress
    ?.trim()
    .toLowerCase();

  if (signedInEmail !== expectedAdminEmail) {
    return (
      <main className="admin-page container mx-auto max-w-3xl px-4 py-12">
        <Card>
          <CardHeader>
            <CardTitle>Admin access required</CardTitle>
            <CardDescription>
              This account is not configured as the project administrator.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild>
              <Link href="/blogs">Return to blogs</Link>
            </Button>
          </CardContent>
        </Card>
      </main>
    );
  }

  const serviceHealth = await Promise.all(
    services.map(async (service) => ({
      ...service,
      health: await getServiceHealth(service.url),
    }))
  );

  return (
    <main className="admin-page container mx-auto max-w-6xl px-4 py-10">
      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="section-eyebrow">
            The Reading Retreat
          </p>
          <h1 className="mt-2 text-3xl font-bold">Admin dashboard</h1>
          <p className="mt-2 text-sm text-gray-600">
            Signed in as {clerkUser?.primaryEmailAddress?.emailAddress}
          </p>
        </div>
        <Button asChild variant="outline">
          <Link href="/blogs">View the blog</Link>
        </Button>
      </div>

      <section aria-labelledby="services-heading">
        <h2 id="services-heading" className="mb-4 text-xl font-semibold">
          Service health
        </h2>
        <div className="grid gap-4 md:grid-cols-3">
          {serviceHealth.map((service) => (
            <Card key={service.name}>
              <CardHeader>
                <div className="flex items-center justify-between gap-3">
                  <CardTitle>{service.name}</CardTitle>
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                      service.health.status === "Healthy"
                        ? "bg-green-100 text-green-800"
                        : service.health.status === "Degraded"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-red-100 text-red-800"
                    }`}
                  >
                    {service.health.status}
                  </span>
                </div>
                <CardDescription>Local port {service.port}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <p>{service.purpose}</p>
                <p className="text-gray-600">
                  <span className="font-medium text-gray-900">Uses: </span>
                  {service.storage}
                </p>
                {Object.keys(service.health.dependencies).length > 0 && (
                  <ul className="space-y-1 border-t pt-3 text-gray-600">
                    {Object.entries(service.health.dependencies).map(
                      ([dependency, status]) => (
                        <li key={dependency} className="flex justify-between gap-3">
                          <span className="capitalize">{dependency}</span>
                          <span className={status === "ok" ? "text-green-700" : "text-red-700"}>
                            {status}
                          </span>
                        </li>
                      )
                    )}
                  </ul>
                )}
                {Object.keys(service.health.metrics || {}).length > 0 && (
                  <ul className="space-y-1 border-t pt-3 text-gray-600">
                    {Object.entries(service.health.metrics).map(([name, value]) => (
                      <li key={name} className="flex justify-between gap-3"><span>{name}</span><span className="font-medium text-gray-900">{value}</span></li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Runtime overview</CardTitle>
          <CardDescription>
            Health is checked when this page loads. Postgres is hosted by Neon;
            the other data services are available in the root Docker Compose stack.
          </CardDescription>
        </CardHeader>
      </Card>
      <AdminControls />
    </main>
  );
}
