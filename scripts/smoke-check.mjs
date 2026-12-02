const services = [
  { name: "frontend", url: process.env.FRONTEND_URL || "http://localhost:3000/api/health" },
  { name: "user", url: `${process.env.USER_SERVICE_URL || "http://localhost:5000"}/health/ready` },
  { name: "author", url: `${process.env.AUTHOR_SERVICE_URL || "http://localhost:5001"}/health/ready` },
  { name: "blog", url: `${process.env.BLOG_SERVICE_URL || "http://localhost:5002"}/health/ready` },
];

let failed = false;

await Promise.all(
  services.map(async ({ name, url }) => {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
      const payload = await response.json();
      const healthy = response.ok && payload.status === "ok";
      console.log(`${healthy ? "PASS" : "FAIL"} ${name}: ${payload.status || response.status}`);
      if (!healthy) {
        failed = true;
        if (payload.dependencies) console.log(`     dependencies: ${JSON.stringify(payload.dependencies)}`);
      }
    } catch (error) {
      failed = true;
      const message = error instanceof Error ? error.message : "request failed";
      console.log(`FAIL ${name}: ${message}`);
    }
  })
);

if (failed) {
  console.error("One or more services are not ready.");
  process.exitCode = 1;
} else {
  console.log("All application services are ready.");
}
