import express from "express";
import {
  addComment,
  deleteComment,
  getAllBlogs,
  getAllComments,
  getAuthorBlogs,
  getRecommendations,
  getSavedBlog,
  getSingleBlog,
  saveBlog,
} from "../controllers/blog.js";
import { isAuth } from "../middleware/isAuth.js";

const router = express.Router();

router.get("/blog/all", getAllBlogs);
router.get("/blog/saved/all", isAuth, getSavedBlog);
router.get("/authors/:id/blogs", getAuthorBlogs);
router.get("/blog/:id/recommendations", getRecommendations);
router.get("/blog/:id", getSingleBlog);
router.post("/comment/:id", isAuth, addComment);
router.get("/comment/:id", getAllComments);
router.delete("/comment/:commentid", isAuth, deleteComment);
router.post("/save/:blogid", isAuth, saveBlog);

export default router;
