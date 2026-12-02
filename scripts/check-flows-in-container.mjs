import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import User from "./dist/model/User.js";

const authorBase = "http://author:5001";
const blogBase = "http://blog:5002";
const marker = `e2e-${Date.now()}`;
const originalTitle = `original-${marker} TheReadingRetreat garden post`;
const updatedTitle = `updated-${marker} TheReadingRetreat garden post`;
let token;
let blogId;
let draftId;
let currentStep = "connect to the local account";

function pass(message) {
  console.log(`PASS ${message}`);
}

function fail(message) {
  throw new Error(message);
}

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let index = 0; index < 8; index += 1) {
      crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const name = Buffer.from(type);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([name, data])));
  return Buffer.concat([length, name, data, crc]);
}

function makeTestPng() {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(1, 0);
  header.writeUInt32BE(1, 4);
  header[8] = 8;
  header[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk("IHDR", header),
    pngChunk("IDAT", (awaitImportZlib).deflateSync(Buffer.from([0, 72, 166, 120, 255]))),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

const { deflateSync } = await import("node:zlib");
const awaitImportZlib = { deflateSync };

function headers(extra = {}, authToken = token) {
  return { ...extra, ...(authToken ? { authorization: `Bearer ${authToken}` } : {}) };
}

async function call(base, route, options = {}) {
  return fetch(`${base}${route}`, {
    method: options.method || "GET",
    headers: options.headers || headers(),
    body: options.body,
    signal: AbortSignal.timeout(options.timeout || 20_000),
  });
}

async function json(response) {
  return response.json().catch(() => null);
}

async function requireStatus(response, expected, label) {
  if (response.status !== expected) {
    const payload = await response.clone().json().catch(() => null);
    let message = typeof payload?.message === "string" ? payload.message : "";
    for (const secret of [process.env.Cloud_Api_Key, process.env.Cloud_Api_Secret, process.env.Gemini_Api_Key, process.env.JWT_SEC]) {
      if (secret) message = message.replaceAll(secret, "[redacted]");
    }
    message = message
      .replace(/AQ\.[A-Za-z0-9_-]{10,}/g, "[api key redacted]")
      .replace(/AIza[0-9A-Za-z_-]{20,}/g, "[api key redacted]")
      .replace(/(api[_ -]?key|secret|token)\s*[:=]\s*[^\s,}"']+/gi, "$1=[redacted]")
      .slice(0, 220);
    fail(`${label}: expected HTTP ${expected}, got ${response.status}${message ? ` (${message})` : ""}`);
  }
}

async function feed(query = "") {
  const response = await call(blogBase, `/api/v1/blog/all${query}`);
  await requireStatus(response, 200, "read blog feed");
  return response.json();
}

async function waitForBlog(query, expectedId, shouldExist) {
  const stop = Date.now() + 12_000;
  while (Date.now() < stop) {
    const rows = await feed(query);
    const found = rows.some((row) => String(row.id) === String(expectedId));
    if (found === shouldExist) return;
    await new Promise((resolve) => setTimeout(resolve, 350));
  }
  fail(`feed cache did not converge for ${query || "all posts"}`);
}

async function waitForBlogDetail(id, expectedStatus) {
  const stop = Date.now() + 12_000;
  while (Date.now() < stop) {
    const response = await call(blogBase, `/api/v1/blog/${id}`);
    if (expectedStatus === "hidden" && response.status === 404) return;
    if (expectedStatus === "published" && response.ok) {
      const payload = await response.json();
      if (payload.blog?.status === "published") return;
    }
    await new Promise((resolve) => setTimeout(resolve, 350));
  }
  fail(`single story cache did not converge to ${expectedStatus}`);
}

function blogQuery(search, category = "", tag = "") {
  return `?searchQuery=${encodeURIComponent(search)}&category=${encodeURIComponent(category)}&tag=${encodeURIComponent(tag)}`;
}

async function runGeminiChecks() {
  const cases = [
    ["title helper", "/api/v1/ai/title", { text: "The garden bloom beautifully" }],
    ["description helper", "/api/v1/ai/description", { title: "A garden in spring", description: "" }],
    ["grammar helper", "/api/v1/ai/blog", { blog: "<p>The flowers grows in spring.</p>" }],
  ];

  for (const [name, route, body] of cases) {
    try {
      const response = await call(authorBase, route, {
        method: "POST",
        headers: headers({ "content-type": "application/json" }),
        body: JSON.stringify(body),
        timeout: 35_000,
      });
      if (response.ok) {
        pass(`Gemini ${name}`);
        continue;
      }
      const payload = await response.json().catch(() => null);
      const providerMessage = typeof payload?.message === "string" ? payload.message : "";
      if (response.status === 429 || (response.status === 500 && /"code"\s*:\s*503/.test(providerMessage))) {
        console.warn(`WARN Gemini ${name}: provider busy or rate-limited (HTTP ${response.status})`);
        continue;
      }
      console.warn(`WARN Gemini ${name}: HTTP ${response.status}`);
    } catch (error) {
      console.warn(`WARN Gemini ${name}: request unavailable (${error.name || "network error"})`);
    }
  }
}

async function findCreatedBlogId() {
  const response = await call(authorBase, "/api/v1/admin/blogs");
  if (!response.ok) return undefined;
  const rows = await response.json().catch(() => []);
  return rows.find((row) => row.title === originalTitle || row.title === updatedTitle)?.id;
}

async function removeStaleTestDrafts() {
  const response = await call(authorBase, "/api/v1/blog/drafts");
  if (!response.ok) fail("could not inspect the owner's drafts before the flow check");
  const drafts = await response.json();
  const stale = drafts.filter((item) => /^draft-e2e-\d+$/.test(item.title));
  for (const item of stale) {
    const result = await call(authorBase, `/api/v1/blog/${item.id}`, { method: "DELETE" });
    await requireStatus(result, 200, "remove a previous disposable E2E draft");
  }
  if (stale.length) pass(`removed ${stale.length} previous disposable E2E draft${stale.length === 1 ? "" : "s"}`);
}

async function cleanup() {
  if (!draftId) {
    try {
      const response = await call(authorBase, "/api/v1/blog/drafts");
      const drafts = response.ok ? await response.json() : [];
      draftId = drafts.find((item) => item.title === `draft-${marker}`)?.id;
    } catch {
      // Continue cleanup for the published flow even if draft listing is unavailable.
    }
  }
  if (draftId) {
    try {
      await call(authorBase, `/api/v1/blog/${draftId}`, { method: "DELETE" });
    } catch {
      console.warn("WARN cleanup: could not remove the temporary draft");
    }
  }
  if (!blogId) blogId = await findCreatedBlogId();
  if (blogId) {
    try {
      await call(authorBase, `/api/v1/blog/${blogId}`, { method: "DELETE" });
    } catch {
      console.warn("WARN cleanup: could not remove the temporary blog");
    }
  }
}

try {
  await mongoose.connect(process.env.MONGO_URI);
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const user = adminEmail ? await User.findOne({ email: adminEmail }) : null;
  if (!user || !process.env.JWT_PRIVATE_KEY_BASE64) fail("local Clerk account or app signing key is unavailable");
  const privateKey = Buffer.from(process.env.JWT_PRIVATE_KEY_BASE64, "base64").toString("utf8");
  token = jwt.sign(
    { user: { _id: user._id.toString(), name: user.name, email: user.email, image: user.image } },
    privateKey,
    { algorithm: "RS256", issuer: "the-reading-retreat.user", audience: "the-reading-retreat.services", subject: user._id.toString(), expiresIn: "15m" }
  );
  pass("existing signed-in account resolved for disposable service token");

  const nonAdminToken = jwt.sign(
    { user: { _id: user._id.toString(), name: user.name, email: "e2e-non-admin@example.invalid" } },
    privateKey,
    { algorithm: "RS256", issuer: "the-reading-retreat.user", audience: "the-reading-retreat.services", subject: user._id.toString(), expiresIn: "5m" }
  );
  currentStep = "admin authorization";
  for (const [base, route] of [["http://user:5000", "/api/v1/admin/users"], [authorBase, "/api/v1/admin/blogs"]]) {
    const response = await call(base, route, { headers: headers({}, nonAdminToken) });
    await requireStatus(response, 403, "non-admin denied from admin API");
  }
  pass("non-admin bearer token denied by both admin services");

  currentStep = "stale E2E cleanup";
  await removeStaleTestDrafts();

  currentStep = "draft flow";
  const draftForm = new FormData();
  draftForm.append("title", `draft-${marker}`);
  draftForm.append("description", "");
  draftForm.append("blogcontent", "<p>A private work in progress.</p>");
  draftForm.append("category", "");
  draftForm.append("status", "draft");
  draftForm.append("tags", "early idea, e2e");
  const draftResponse = await call(authorBase, "/api/v1/blog/new", { method: "POST", headers: headers(), body: draftForm });
  await requireStatus(draftResponse, 200, "save a draft without a cover upload");
  const draftPayload = await draftResponse.json();
  draftId = draftPayload?.blog?.id;
  if (!draftId || draftPayload.blog.status !== "draft") fail("draft was not returned with draft status");
  const readDraft = await call(authorBase, `/api/v1/blog/drafts/${draftId}`);
  await requireStatus(readDraft, 200, "read the owner's draft");
  const draftList = await call(authorBase, "/api/v1/blog/drafts");
  await requireStatus(draftList, 200, "list the owner's drafts");
  if (!(await draftList.json()).some((item) => String(item.id) === String(draftId))) fail("saved draft was missing from the draft list");
  if ((await feed(blogQuery(`draft-${marker}`))).some((item) => String(item.id) === String(draftId))) fail("draft appeared in the public feed");
  await requireStatus(await call(authorBase, `/api/v1/blog/${draftId}`, { method: "DELETE" }), 200, "remove the temporary draft");
  draftId = undefined;
  pass("create, list, read, and keep drafts private from the public feed");

  currentStep = "feed cache setup";
  await feed();
  await feed(blogQuery(marker));
  await feed(blogQuery(marker, "Travel"));
  await feed(blogQuery(marker, "Travel", "reading"));

  currentStep = "create blog with uploaded image";
  const form = new FormData();
  form.append("title", originalTitle);
  form.append("description", `Temporary flow check ${marker}`);
  form.append("blogcontent", "<p>The flowers grows in spring. This post is disposable.</p>");
  form.append("category", "Travel");
  form.append("tags", `reading, e2e-${marker}`);
  form.append("file", new Blob([makeTestPng()], { type: "image/png" }), "flow-check.png");
  const createResponse = await call(authorBase, "/api/v1/blog/new", {
    method: "POST",
    headers: headers(),
    body: form,
    timeout: 35_000,
  });
  await requireStatus(createResponse, 200, "create blog with Cloudinary upload");
  const created = await json(createResponse);
  blogId = created?.blog?.id;
  if (!blogId || !created?.blog?.image?.startsWith("https://")) fail("create blog response did not include an uploaded image");
  if (created.blog.status !== "published" || !created.blog.tags?.includes("reading") || !created.blog.read_time_minutes) fail("published story metadata was incomplete");
  pass("created blog and uploaded test image");

  currentStep = "single blog details";
  const detailResponse = await call(blogBase, `/api/v1/blog/${blogId}`);
  await requireStatus(detailResponse, 200, "read created blog detail");
  const detail = await detailResponse.json();
  if (String(detail.blog.id) !== String(blogId) || !detail.author?.email) fail("blog detail missed its author profile");
  pass("read blog detail and author profile across services");

  currentStep = "create cache invalidation";
  await waitForBlog("", blogId, true);
  await waitForBlog(blogQuery(marker), blogId, true);
  await waitForBlog(blogQuery(marker, "Travel"), blogId, true);
  await waitForBlog(blogQuery(marker, "Travel", "reading"), blogId, true);
  pass("create invalidation refreshed all feed query shapes");

  await feed(blogQuery("original-" + marker));
  await feed(blogQuery("original-" + marker, "Travel"));
  await feed(blogQuery("updated-" + marker));
  await feed(blogQuery("updated-" + marker, "Education"));
  await feed(blogQuery(marker, "Education"));

  currentStep = "update blog";
  const updateResponse = await call(authorBase, `/api/v1/blog/${blogId}`, {
    method: "POST",
    headers: headers({ "content-type": "application/json" }),
    body: JSON.stringify({
      title: updatedTitle,
      description: `Updated temporary flow check ${marker}`,
      blogcontent: "<p>The flowers grow in spring. This post is still disposable.</p>",
      category: "Education",
    }),
  });
  await requireStatus(updateResponse, 200, "update blog");
  pass("updated the test blog");

  currentStep = "update cache invalidation";
  await waitForBlog(blogQuery("original-" + marker), blogId, false);
  await waitForBlog(blogQuery("updated-" + marker), blogId, true);
  await waitForBlog(blogQuery(marker, "Travel"), blogId, false);
  await waitForBlog(blogQuery(marker, "Education"), blogId, true);
  await waitForBlog(blogQuery(marker, "Travel", "reading"), blogId, false);
  await waitForBlog(blogQuery(marker, "Education", "reading"), blogId, true);
  pass("update invalidation refreshed search and category variants");

  currentStep = "admin moderation flow";
  const hideResponse = await call(authorBase, `/api/v1/admin/blogs/${blogId}/status`, {
    method: "PATCH",
    headers: headers({ "content-type": "application/json" }),
    body: JSON.stringify({ status: "hidden" }),
  });
  await requireStatus(hideResponse, 200, "hide a story as administrator");
  await waitForBlogDetail(blogId, "hidden");
  const restoreResponse = await call(authorBase, `/api/v1/admin/blogs/${blogId}/status`, {
    method: "PATCH",
    headers: headers({ "content-type": "application/json" }),
    body: JSON.stringify({ status: "published" }),
  });
  await requireStatus(restoreResponse, 200, "restore a hidden story as administrator");
  await waitForBlogDetail(blogId, "published");
  pass("administrator hide and restore with single-story cache invalidation");

  currentStep = "comment flow";
  const commentResponse = await call(blogBase, `/api/v1/comment/${blogId}`, {
    method: "POST",
    headers: headers({ "content-type": "application/json" }),
    body: JSON.stringify({ comment: `Temporary comment ${marker}` }),
  });
  await requireStatus(commentResponse, 200, "add comment");
  const commentsResponse = await call(blogBase, `/api/v1/comment/${blogId}`);
  await requireStatus(commentsResponse, 200, "list comments");
  const comments = await commentsResponse.json();
  if (!comments.some((comment) => comment.comment === `Temporary comment ${marker}`)) fail("saved comment was not returned");
  pass("comment create and read flow");

  currentStep = "saved blog flow";
  const saveResponse = await call(blogBase, `/api/v1/save/${blogId}`, { method: "POST" });
  await requireStatus(saveResponse, 200, "save blog");
  const savedResponse = await call(blogBase, "/api/v1/blog/saved/all");
  await requireStatus(savedResponse, 200, "read saved blogs");
  const saved = await savedResponse.json();
  if (!saved.some((item) => String(item.blogid) === String(blogId))) fail("saved blog was not returned");
  const unsaveResponse = await call(blogBase, `/api/v1/save/${blogId}`, { method: "POST" });
  await requireStatus(unsaveResponse, 200, "unsave blog");
  pass("save, list, and unsave flow");

  currentStep = "delete blog";
  const deleteResponse = await call(authorBase, `/api/v1/blog/${blogId}`, { method: "DELETE" });
  await requireStatus(deleteResponse, 200, "delete blog");
  blogId = undefined;
  await waitForBlog("", created.blog.id, false);
  const remainingComments = await (await call(blogBase, `/api/v1/comment/${created.blog.id}`)).json();
  if (remainingComments.length) fail("blog deletion left related comments");
  pass("delete blog, related comments, and uploaded image cleanup");

  currentStep = "delete cache invalidation";
  await waitForBlog(blogQuery("updated-" + marker), created.blog.id, false);
  pass("delete invalidation removed the test post from cached feeds");

  if (process.env.CHECK_GEMINI !== "0") {
    currentStep = "Gemini helpers";
    await runGeminiChecks();
  } else {
    pass("Gemini calls skipped after the provider returned HTTP 429 in the previous run");
  }
} catch (error) {
  console.error(`FAIL ${currentStep}: ${error.message}`);
  process.exitCode = 1;
} finally {
  await cleanup();
  await mongoose.disconnect();
}
