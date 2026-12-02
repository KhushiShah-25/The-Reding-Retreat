import express from "express";
import {
  getUserProfile,
  loginUser,
  listAdminUsers,
  myProfile,
  updateProfilePic,
  updateUser,
} from "../controllers/user.js";
import { isAdmin, isAuth } from "../middleware/isAuth.js";
import uploadFile from "../middleware/multer.js";

const router = express.Router();

router.post("/login", loginUser);
router.get("/me", isAuth, myProfile);
router.get("/user/:id", getUserProfile);
router.get("/admin/users", isAuth, isAdmin, listAdminUsers);
router.post("/user/update", isAuth, updateUser);
router.post("/user/update/pic", isAuth, uploadFile, updateProfilePic);

export default router;
