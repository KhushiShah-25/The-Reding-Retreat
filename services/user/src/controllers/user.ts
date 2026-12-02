import User from "../model/User.js";
import TryCatch from "../utils/TryCatch.js";
import { AuthenticatedRequest } from "../middleware/isAuth.js";
import getBuffer from "../utils/dataUri.js";
import { v2 as cloudinary } from "cloudinary";
import { clerkClient, getAuth } from "@clerk/express";
import { signAppToken } from "../utils/appToken.js";

export const loginUser = TryCatch(async (req, res) => {
  const { isAuthenticated, userId } = getAuth(req);

  if (!isAuthenticated || !userId) {
    res.status(401).json({ message: "A valid Clerk session is required" });
    return;
  }

  const clerkUser = await clerkClient.users.getUser(userId);
  const primaryEmail = clerkUser.primaryEmailAddress;

  if (!primaryEmail || primaryEmail.verification?.status !== "verified") {
    res.status(400).json({ message: "Verify a primary email address in Clerk" });
    return;
  }

  const email = primaryEmail.emailAddress;
  const name =
    [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(" ") ||
    email.split("@")[0];
  const image = clerkUser.imageUrl;

  let user = await User.findOne({ email });

  if (!user) {
    user = await User.create({
      name,
      email,
      image,
    });
  } else if (user.name !== name || user.image !== image) {
    user.name = name;
    user.image = image;
    await user.save();
  }

  const token = signAppToken(user);

  res.status(200).json({
    message: "Login success",
    token,
    user,
  });
});

export const myProfile = TryCatch(async (req: AuthenticatedRequest, res) => {
  const user = req.user;

  res.json(user);
});

export const getUserProfile = TryCatch(async (req, res) => {
  const user = await User.findById(req.params.id);

  if (!user) {
    res.status(404).json({
      message: "No user with this id",
    });
    return;
  }

  res.json(user);
});

export const listAdminUsers = TryCatch(async (_req, res) => {
  const users = await User.find()
    .select("name email image createdAt")
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();

  res.json(users);
});

export const updateUser = TryCatch(async (req: AuthenticatedRequest, res) => {
  const { name, instagram, facebook, linkedin, bio } = req.body;

  const user = await User.findByIdAndUpdate(
    req.user?._id,
    {
      name,
      instagram,
      facebook,
      linkedin,
      bio,
    },
    { new: true }
  );

  if (!user) {
    res.status(404).json({ message: "No user with this id" });
    return;
  }

  const token = signAppToken(user);

  res.json({
    message: "User Updated",
    token,
    user,
  });
});

export const updateProfilePic = TryCatch(
  async (req: AuthenticatedRequest, res) => {
    const file = req.file;

    if (!file) {
      res.status(400).json({
        message: "No file to upload",
      });
      return;
    }

    const fileBuffer = getBuffer(file);

    if (!fileBuffer || !fileBuffer.content) {
      res.status(400).json({
        message: "Failed to generate buffer",
      });
      return;
    }
    const cloud = await cloudinary.uploader.upload(fileBuffer.content, {
      folder: "blogs",
    });

    const user = await User.findByIdAndUpdate(
      req.user?._id,
      {
        image: cloud.secure_url,
      },
      { new: true }
    );

    if (!user) {
      await cloudinary.uploader.destroy(cloud.public_id);
      res.status(404).json({ message: "No user with this id" });
      return;
    }

    const token = signAppToken(user);

    res.json({
      message: "User Profile pic updated",
      token,
      user,
    });
  }
);
