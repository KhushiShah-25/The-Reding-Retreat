import { AuthenticatedRequest } from "../middlewares/isAuth.js";
import getBuffer from "../utils/dataUri.js";
import { sql } from "../utils/db.js";
import { invalidateChacheJob } from "../utils/rabbitmq.js";
import TryCatch from "../utils/TryCatch.js";
import cloudinary from "cloudinary";
import { GoogleGenAI } from "@google/genai";
import { destroyBlogImage } from "../utils/cloudinaryAssets.js";
import { estimateReadingMinutes, parseStoryStatus, parseStoryTags } from "../utils/storyMetadata.js";
import { sanitizeStoryHtml } from "../utils/sanitizeStoryHtml.js";
async function generateGeminiText(prompt: string): Promise<string> {
  const apiKey = process.env.Gemini_Api_Key;
  if (!apiKey) throw new Error("Gemini_Api_Key is not configured");

  const ai = new GoogleGenAI({ apiKey });
  const response = await ai.models.generateContent({
    model: process.env.Gemini_Model || "gemini-3.8-flash",
    contents: prompt,
  });
  if (!response.text) throw new Error("Gemini returned an empty response");
  return response.text.trim();
}

export const createBlog = TryCatch(async (req: AuthenticatedRequest, res) => {
  const { title, description, blogcontent, category } = req.body;
  const file = req.file;
  const status = parseStoryStatus(req.body.status);
  const tags = parseStoryTags(req.body.tags);
  const cleanDescription = typeof description === "string" ? description.trim() : "";
  const cleanCategory = typeof category === "string" ? category.trim() : "";
  const cleanContent = typeof blogcontent === "string" ? sanitizeStoryHtml(blogcontent) : "";

  if (status === undefined) {
    res.status(400).json({ message: "Status must be draft or published" });
    return;
  }
  if (typeof title !== "string" || !title.trim() || title.length > 180) {
    res.status(400).json({ message: "A title of 1 to 180 characters is required" });
    return;
  }
  if (cleanDescription.length > 255 || cleanCategory.length > 100 || cleanContent.length > 100_000) {
    res.status(413).json({ message: "Story details exceed the allowed length" });
    return;
  }
  if (status === "published" && (!file || !cleanDescription || !cleanContent.trim() || !cleanCategory)) {
    res.status(400).json({ message: "Published stories need a cover image, description, category, and content" });
    return;
  }

  let imageUrl = "";
  if (file) {
    const fileBuffer = getBuffer(file);
    if (!fileBuffer?.content) {
      res.status(400).json({ message: "Failed to process the cover image" });
      return;
    }
    const cloud = await cloudinary.v2.uploader.upload(fileBuffer.content, { folder: "blogs" });
    imageUrl = cloud.secure_url;
  }

  let result;
  try {
    result =
      await sql`INSERT INTO blogs (title, description, image, blogcontent, category, author, status, tags, read_time_minutes) VALUES (${title.trim()}, ${cleanDescription}, ${imageUrl}, ${cleanContent}, ${cleanCategory}, ${req.user?._id}, ${status}, ${JSON.stringify(tags)}::jsonb, ${estimateReadingMinutes(cleanContent)}) RETURNING *`;
  } catch (error) {
    if (imageUrl) await destroyBlogImage(imageUrl);
    throw error;
  }

  await invalidateChacheJob(["blogs:*"]);

  res.json({
    message: status === "draft" ? "Draft saved" : "Story published",
    blog: result[0],
  });
});

export const updateBlog = TryCatch(async (req: AuthenticatedRequest, res) => {
  const { id } = req.params;
  const { title, description, blogcontent, category } = req.body;
  const file = req.file;

  const blog = await sql`SELECT * FROM blogs WHERE id = ${id}`;

  if (!blog.length) {
    res.status(404).json({
      message: "No blog with this id",
    });
    return;
  }

  if (blog[0].author !== req.user?._id) {
    res.status(401).json({
      message: "You are not author of this blog",
    });
    return;
  }

  const status = parseStoryStatus(req.body.status, blog[0].status === "draft" ? "draft" : "published");
  if (!status) {
    res.status(400).json({ message: "Status must be draft or published" });
    return;
  }
  const nextTitle = typeof title === "string" ? title.trim() : blog[0].title;
  const nextDescription = typeof description === "string" ? description.trim() : blog[0].description;
  const nextContent = typeof blogcontent === "string" ? sanitizeStoryHtml(blogcontent) : blog[0].blogcontent;
  const nextCategory = typeof category === "string" ? category.trim() : blog[0].category;
  const nextTags = req.body.tags === undefined ? parseStoryTags(blog[0].tags) : parseStoryTags(req.body.tags);
  if (!nextTitle || nextTitle.length > 180 || nextDescription.length > 255 || nextCategory.length > 100 || nextContent.length > 100_000) {
    res.status(400).json({ message: "A title of 1 to 180 characters is required" });
    return;
  }

  let imageUrl = blog[0].image;
  let uploadedImageUrl = "";

  if (file) {
    const fileBuffer = getBuffer(file);

    if (!fileBuffer || !fileBuffer.content) {
      res.status(400).json({
        message: "Failed to generate buffer",
      });
      return;
    }

    const cloud = await cloudinary.v2.uploader.upload(fileBuffer.content, {
      folder: "blogs",
    });

    imageUrl = cloud.secure_url;
    uploadedImageUrl = cloud.secure_url;
  }

  if (status === "published" && (!imageUrl || !nextDescription || !nextContent.trim() || !nextCategory)) {
    if (uploadedImageUrl) await destroyBlogImage(uploadedImageUrl);
    res.status(400).json({ message: "Published stories need a cover image, description, category, and content" });
    return;
  }

  let updatedBlog;
  try {
    updatedBlog = await sql`UPDATE blogs SET
      title = ${nextTitle},
      description = ${nextDescription},
      image = ${imageUrl},
      blogcontent = ${nextContent},
      category = ${nextCategory},
      status = ${status},
      tags = ${JSON.stringify(nextTags)}::jsonb,
      read_time_minutes = ${estimateReadingMinutes(nextContent)}
      WHERE id = ${id}
      RETURNING *`;
  } catch (error) {
    if (uploadedImageUrl) await destroyBlogImage(uploadedImageUrl);
    throw error;
  }

  await invalidateChacheJob(["blogs:*", `blog:${id}`]);
  if (file && imageUrl !== blog[0].image) {
    await destroyBlogImage(blog[0].image);
  }

  res.json({
    message: status === "draft" ? "Draft saved" : "Story updated",
    blog: updatedBlog[0],
  });
});

export const listMyDrafts = TryCatch(async (req: AuthenticatedRequest, res) => {
  const drafts = await sql`
    SELECT id, title, description, image, category, tags, read_time_minutes, create_at
    FROM blogs
    WHERE author = ${req.user?._id} AND status = 'draft'
    ORDER BY create_at DESC
  `;
  res.json(drafts);
});

export const getMyDraft = TryCatch(async (req: AuthenticatedRequest, res) => {
  const draft = await sql`
    SELECT * FROM blogs
    WHERE id = ${req.params.id} AND author = ${req.user?._id} AND status = 'draft'
  `;
  if (!draft.length) {
    res.status(404).json({ message: "Draft not found" });
    return;
  }
  res.json(draft[0]);
});

export const deleteBlog = TryCatch(async (req: AuthenticatedRequest, res) => {
  const blog = await sql`SELECT * FROM blogs WHERE id = ${req.params.id}`;

  if (!blog.length) {
    res.status(404).json({
      message: "No blog with this id",
    });
    return;
  }

  if (blog[0].author !== req.user?._id) {
    res.status(401).json({
      message: "You are not author of this blog",
    });
    return;
  }

  await sql`DELETE FROM savedblogs WHERE blogid = ${req.params.id}`;
  await sql`DELETE FROM comments WHERE blogid = ${req.params.id}`;
  await sql`DELETE FROM blogs WHERE id = ${req.params.id}`;

  await invalidateChacheJob(["blogs:*", `blog:${req.params.id}`]);
  await destroyBlogImage(blog[0].image);

  res.json({
    message: "Blog Delete",
  });
});

export const listAdminBlogs = TryCatch(async (_req, res) => {
  const blogs = await sql`
    SELECT id, title, category, author, status, create_at
    FROM blogs
    ORDER BY create_at DESC
    LIMIT 100
  `;
  res.json(blogs);
});

export const updateAdminBlogStatus = TryCatch(async (req, res) => {
  const { id } = req.params;
  const status = req.body?.status;
  if (status !== "published" && status !== "hidden") {
    res.status(400).json({ message: "Moderation status must be published or hidden" });
    return;
  }

  const result = await sql`UPDATE blogs SET status = ${status} WHERE id = ${id} RETURNING id, status`;
  if (!result.length) {
    res.status(404).json({ message: "No blog with this id" });
    return;
  }
  await invalidateChacheJob(["blogs:*", `blog:${id}`]);
  res.json({ message: status === "hidden" ? "Story hidden from readers" : "Story restored to the reading room", blog: result[0] });
});

export const deleteAdminBlog = TryCatch(async (req, res) => {
  const { id } = req.params;
  const blog = await sql`SELECT id, image FROM blogs WHERE id = ${id}`;

  if (!blog.length) {
    res.status(404).json({ message: "No blog with this id" });
    return;
  }

  await sql`DELETE FROM savedblogs WHERE blogid = ${id}`;
  await sql`DELETE FROM comments WHERE blogid = ${id}`;
  await sql`DELETE FROM blogs WHERE id = ${id}`;
  await invalidateChacheJob(["blogs:*", `blog:${id}`]);
  await destroyBlogImage(blog[0].image);

  res.json({ message: "Blog removed by administrator" });
});

export const aiTitleResponse = TryCatch(async (req, res) => {
  const text = req.body?.text;
  if (typeof text !== "string" || !text.trim()) {
    res.status(400).json({ message: "Please provide a title" });
    return;
  }
  if (text.length > 300) {
    res.status(413).json({ message: "Title must be 300 characters or fewer" });
    return;
  }

  const prompt = `Correct the grammar of the following blog title and return only the corrected title without any additional text, formatting, or symbols: "${text}"`;
  const result = (await generateGeminiText(prompt))
    .replace(/\*\*/g, "")
    .replace(/[\r\n]+/g, "")
    .replace(/[*_`~]/g, "")
    .trim();
  res.json(result);
});

export const aiDescriptionResponse = TryCatch(async (req, res) => {
  const title = req.body?.title;
  const description = req.body?.description ?? "";
  if (typeof title !== "string" || !title.trim()) {
    res.status(400).json({ message: "Please provide a title" });
    return;
  }
  if (title.length > 300 || typeof description !== "string" || description.length > 2_000) {
    res.status(413).json({ message: "Title or description is too long" });
    return;
  }

  const prompt =
    description === ""
      ? `Generate only one short blog description based on this
title: "${title}". Your response must be only one sentence, strictly under 30 words, with no options, no greetings, and
no extra text. Do not explain. Do not say 'here is'. Just return the description only.`
      : `Fix the grammar in the
following blog description and return only the corrected sentence. Do not add anything else: "${description}"`;

  const result = (await generateGeminiText(prompt))
    .replace(/\*\*/g, "")
    .replace(/[\r\n]+/g, "")
    .replace(/[*_`~]/g, "")
    .trim();
  res.json(result);
});

export const aiBlogResponse = TryCatch(async (req, res) => {
  const prompt = ` You will act as a grammar correction engine. I will provide you with blog content
in rich HTML format (from Jodit Editor). Do not generate or rewrite the content with new ideas. Only correct
grammatical, punctuation, and spelling errors while preserving all HTML tags and formatting. Maintain inline styles,
image tags, line breaks, and structural tags exactly as they are. Return the full corrected HTML string as output. `;

  const blog = req.body?.blog;
  if (typeof blog !== "string" || !blog.trim()) {
    res.status(400).json({
      message: "Please provide blog",
    });
    return;
  }
  if (blog.length > 20_000) {
    res.status(413).json({ message: "Blog content must be 20,000 characters or fewer" });
    return;
  }

  const fullMessage = `${prompt}\n\n${blog}`;

  const responseText = await generateGeminiText(fullMessage);

  const cleanedHtml = responseText
    .replace(/^(html|```html|```)\n?/i, "")
    .replace(/```$/i, "")
    .replace(/\*\*/g, "")
    .replace(/[\r\n]+/g, "")
    .trim();

  res.status(200).json({ html: cleanedHtml });
});
