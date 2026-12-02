import assert from "node:assert/strict";
import test from "node:test";
import { getBlogImagePublicId } from "../dist/utils/cloudinaryAssets.js";

test("extracts only blog assets from this Cloudinary account", () => {
  process.env.Cloud_Name = "reading-retreat-test";
  assert.equal(
    getBlogImagePublicId("https://res.cloudinary.com/reading-retreat-test/image/upload/v123/blogs/e2e/cover.png"),
    "blogs/e2e/cover"
  );
  assert.equal(
    getBlogImagePublicId("https://res.cloudinary.com/another-cloud/image/upload/v123/blogs/cover.png"),
    undefined
  );
  assert.equal(
    getBlogImagePublicId("https://res.cloudinary.com/reading-retreat-test/image/upload/v123/profile/avatar.png"),
    undefined
  );
});
