
import express from "express";
import multer from "multer";

import {
  verifySession,
  verifyVendor,
} from "../middleware/authMiddleware.js";

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
  fileFilter: (req, file, cb) => {
    if (!file.mimetype.startsWith("image/")) {
      return cb(new Error("Only image files are allowed."));
    }

    cb(null, true);
  },
});

// Upload Image to ImgBB
router.post(
  "/image",
  verifySession,
  verifyVendor,
  upload.single("image"),
  async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: "Please select an image.",
        });
      }

      const apiKey = process.env.IMGBB_API_KEY;

      if (!apiKey) {
        return res.status(500).json({
          success: false,
          message: "ImgBB API key is missing.",
        });
      }

      const formData = new FormData();

      const imageBlob = new Blob([req.file.buffer], {
        type: req.file.mimetype,
      });

      formData.append("image", imageBlob, req.file.originalname);

      const response = await fetch(
        `https://api.imgbb.com/1/upload?key=${apiKey}`,
        {
          method: "POST",
          body: formData,
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        return res.status(400).json({
          success: false,
          message: "Image upload failed.",
        });
      }

      return res.status(200).json({
        success: true,
        message: "Image uploaded successfully.",
        imageUrl: result.data.display_url,
      });
    } catch (error) {
      console.error("ImgBB upload error:", error);

      return res.status(500).json({
        success: false,
        message: "Image upload failed.",
      });
    }
  }
);

export default router;
