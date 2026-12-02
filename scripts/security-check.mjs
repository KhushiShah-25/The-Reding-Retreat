const services = {
  user: process.env.USER_SERVICE_URL || "http://localhost:5000",
  author: process.env.AUTHOR_SERVICE_URL || "http://localhost:5001",
  blog: process.env.BLOG_SERVICE_URL || "http://localhost:5002",
  frontend: process.env.FRONTEND_URL || "http://localhost:3000",
};

const protectedRequests = [
  ["user Clerk session exchange", services.user, "/api/v1/login", "POST"],
  ["user profile", services.user, "/api/v1/me", "GET"],
  ["user admin directory", services.user, "/api/v1/admin/users", "GET"],
  ["user profile update", services.user, "/api/v1/user/update", "POST"],
  ["author create blog", services.author, "/api/v1/blog/new", "POST"],
  ["author update blog", services.author, "/api/v1/blog/1", "POST"],
  ["author delete blog", services.author, "/api/v1/blog/1", "DELETE"],
  ["author admin directory", services.author, "/api/v1/admin/blogs", "GET"],
  ["author moderation update", services.author, "/api/v1/admin/blogs/1/status", "PATCH"],
  ["author AI title", services.author, "/api/v1/ai/title", "POST"],
  ["author AI description", services.author, "/api/v1/ai/description", "POST"],
  ["author AI blog correction", services.author, "/api/v1/ai/blog", "POST"],
  ["blog saved list", services.blog, "/api/v1/blog/saved/all", "GET"],
  ["blog comment", services.blog, "/api/v1/comment/1", "POST"],
  ["blog save", services.blog, "/api/v1/save/1", "POST"],
  ["frontend admin data", services.frontend, "/api/admin/data", "GET"],
];

let failures = 0;

for (const [name, baseUrl, path, method] of protectedRequests) {
  try {
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: method === "POST" ? { "content-type": "application/json" } : undefined,
      body: method === "POST" ? "{}" : undefined,
      redirect: "manual",
    });
    if (response.status !== 401) {
      failures += 1;
      console.error(`FAIL ${name}: expected 401, got ${response.status}`);
    } else {
      console.log(`PASS ${name}: unauthenticated request rejected`);
    }
  } catch {
    failures += 1;
    console.error(`FAIL ${name}: service unavailable`);
  }
}

try {
  const response = await fetch(`${services.blog}/api/v1/blog/all`);
  if (!response.ok) {
    failures += 1;
    console.error(`FAIL public blog feed: expected 2xx, got ${response.status}`);
  } else {
    console.log("PASS public blog feed: readable without sign-in");
  }
} catch {
  failures += 1;
  console.error("FAIL public blog feed: service unavailable");
}

if (failures) {
  console.error(`${failures} security smoke check(s) failed.`);
  process.exitCode = 1;
} else {
  console.log("All unauthenticated route checks passed.");
}
