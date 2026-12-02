import express from "express";
import { isAdmin, isAuth } from "../middlewares/isAuth.js";
import { aiRateLimit } from "../middlewares/aiRateLimit.js";
import uploadFile from "../middlewares/multer.js";
import {
  aiBlogResponse,
  aiDescriptionResponse,
  aiTitleResponse,
  createBlog,
  deleteAdminBlog,
  deleteBlog,
  getMyDraft,
  listMyDrafts,
  listAdminBlogs,
  updateAdminBlogStatus,
  updateBlog,
} from "../controllers/blog.js";

const router = express();

router.post("/blog/new", isAuth, uploadFile, createBlog);
router.get("/blog/drafts", isAuth, listMyDrafts);
router.get("/blog/drafts/:id", isAuth, getMyDraft);
router.get("/admin/blogs", isAuth, isAdmin, listAdminBlogs);
router.patch("/admin/blogs/:id/status", isAuth, isAdmin, updateAdminBlogStatus);
router.delete("/admin/blogs/:id", isAuth, isAdmin, deleteAdminBlog);
router.post("/blog/:id", isAuth, uploadFile, updateBlog);
router.delete("/blog/:id", isAuth, deleteBlog);
router.post("/ai/title", isAuth, aiRateLimit, aiTitleResponse);
router.post("/ai/description", isAuth, aiRateLimit, aiDescriptionResponse);
router.post("/ai/blog", isAuth, aiRateLimit, aiBlogResponse);

export default router;
