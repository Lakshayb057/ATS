import express from "express";
import { parseResume } from "../controllers/parserController.js";
import { upload, handleUploadErrors } from "../middleware/upload.js";

const router = express.Router();

router.post(
  "/parse-resume",
  upload.single("resume"),
  handleUploadErrors,
  parseResume
);

export default router;
