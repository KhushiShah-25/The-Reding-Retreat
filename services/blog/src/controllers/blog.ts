import { AuthenticatedRequest } from "../middleware/isAuth.js";
import { redisClient } from "../server.js";
import { sql } from "../utils/db.js";
import TryCatch from "../utils/TryCatch.js";
import axios from "axios";

export const getAllBlogs = TryCatch(async (req, res) => {
  const searchQuery = typeof req.query.searchQuery === "string" ? req.query.searchQuery.trim().slice(0, 100) : "";
  const category = typeof req.query.category === "string" ? req.query.category.trim().slice(0, 50) : "";
  const tag = typeof req.query.tag === "string" ? req.query.tag.trim().slice(0, 30) : "";

  const cacheKey = `blogs:${searchQuery}:${category}:${tag}`;

  const cached = await redisClient.get(cacheKey);

  if (cached) {
    console.log("Serving from Redis cache");
    res.json(JSON.parse(cached));
    return;
  }
  const blogs = await sql`
    SELECT * FROM blogs
    WHERE status = 'published'
      AND (${searchQuery} = '' OR title ILIKE ${`%${searchQuery}%`} OR description ILIKE ${`%${searchQuery}%`})
      AND (${category} = '' OR category = ${category})
      AND (${tag} = '' OR tags @> ${JSON.stringify([tag])}::jsonb)
    ORDER BY create_at DESC
  `;

  console.log("Serving from db");

  await redisClient.set(cacheKey, JSON.stringify(blogs), { EX: 3600 });

  res.json(blogs);
});

export const getSingleBlog = TryCatch(async (req, res) => {
  const blogid = req.params.id;

  const cacheKey = `blog:${blogid}`;

  const cached = await redisClient.get(cacheKey);

  if (cached) {
    console.log("Serving single blog from Redis cache");
    res.json(JSON.parse(cached));
    return;
  }

  const blog = await sql`SELECT * FROM blogs WHERE id = ${blogid} AND status = 'published'`;

  if (blog.length === 0) {
    res.status(404).json({
      message: "no blog with this id",
    });
    return;
  }

  const { data } = await axios.get(
    `${process.env.USER_SERVICE}/api/v1/user/${blog[0].author}`
  );

  const responseData = { blog: blog[0], author: data };

  await redisClient.set(cacheKey, JSON.stringify(responseData), { EX: 3600 });

  res.json(responseData);
});

export const getAuthorBlogs = TryCatch(async (req, res) => {
  const authorId = String(req.params.id).slice(0, 64);
  const blogs = await sql`
    SELECT * FROM blogs
    WHERE author = ${authorId} AND status = 'published'
    ORDER BY create_at DESC
    LIMIT 50
  `;
  res.json(blogs);
});

export const getRecommendations = TryCatch(async (req, res) => {
  const source = await sql`SELECT id, category, tags FROM blogs WHERE id = ${req.params.id} AND status = 'published'`;
  if (!source.length) {
    res.status(404).json({ message: "No published story with this id" });
    return;
  }

  const { id, category, tags } = source[0];
  const tagList = Array.isArray(tags) ? tags : [];
  const recommendations = await sql`
    SELECT * FROM blogs
    WHERE status = 'published' AND id <> ${id}
    ORDER BY
      CASE WHEN category = ${category} THEN 0 ELSE 1 END,
      CASE WHEN ${tagList.length} > 0 AND tags @> ${JSON.stringify(tagList)}::jsonb THEN 0 ELSE 1 END,
      create_at DESC
    LIMIT 3
  `;
  res.json(recommendations);
});

export const addComment = TryCatch(async (req: AuthenticatedRequest, res) => {
  const { id: blogid } = req.params;
  const comment = typeof req.body?.comment === "string" ? req.body.comment.trim() : "";
  if (!comment || comment.length > 500) {
    res.status(400).json({ message: "A comment of 1 to 500 characters is required" });
    return;
  }

  const blog = await sql`SELECT id FROM blogs WHERE id = ${blogid} AND status = 'published'`;
  if (!blog.length) {
    res.status(404).json({ message: "No published story with this id" });
    return;
  }

  await sql`INSERT INTO comments (comment, blogid, userid, username) VALUES (${comment}, ${blogid}, ${req.user?._id}, ${req.user?.name}) RETURNING *`;

  res.json({
    message: "Comment Added",
  });
});

export const getAllComments = TryCatch(async (req, res) => {
  const { id } = req.params;

  const comments = await sql`
    SELECT comments.* FROM comments
    INNER JOIN blogs ON blogs.id::text = comments.blogid
    WHERE comments.blogid = ${id} AND blogs.status = 'published'
    ORDER BY comments.create_at DESC
  `;

  res.json(comments);
});

export const deleteComment = TryCatch(
  async (req: AuthenticatedRequest, res) => {
    const { commentid } = req.params;

    const comment = await sql`SELECT * FROM comments WHERE id = ${commentid}`;

    if (!comment.length) {
      res.status(404).json({ message: "No comment with this id" });
      return;
    }

    if (comment[0].userid !== req.user?._id) {
      res.status(401).json({
        message: "You are not owner of this comment",
      });
      return;
    }

    await sql`DELETE FROM comments WHERE id = ${commentid}`;

    res.json({
      message: "Comment Deleted",
    });
  }
);

export const saveBlog = TryCatch(async (req: AuthenticatedRequest, res) => {
  const { blogid } = req.params;
  const userid = req.user?._id;

  if (!blogid || !userid) {
    res.status(400).json({
      message: "Missing blog id or userid",
    });
    return;
  }

  const blog = await sql`SELECT id FROM blogs WHERE id = ${blogid} AND status = 'published'`;
  if (!blog.length) {
    res.status(404).json({ message: "No published story with this id" });
    return;
  }

  const existing =
    await sql`SELECT * FROM savedblogs WHERE userid = ${userid} AND blogid = ${blogid}`;

  if (existing.length === 0) {
    await sql`INSERT INTO savedblogs (blogid, userid) VALUES (${blogid}, ${userid})`;

    res.json({
      message: "Blog Saved",
    });
    return;
  } else {
    await sql`DELETE FROM savedblogs WHERE userid = ${userid} AND blogid = ${blogid}`;

    res.json({
      message: "Blog Unsaved",
    });
    return;
  }
});

export const getSavedBlog = TryCatch(async (req: AuthenticatedRequest, res) => {
  const blogs = await sql`
    SELECT savedblogs.id AS saved_id, savedblogs.userid, savedblogs.blogid,
      savedblogs.create_at AS saved_at, blogs.*
    FROM savedblogs
    INNER JOIN blogs ON blogs.id::text = savedblogs.blogid
    WHERE savedblogs.userid = ${req.user?._id} AND blogs.status = 'published'
    ORDER BY savedblogs.create_at DESC
  `;

  res.json(blogs);
});
