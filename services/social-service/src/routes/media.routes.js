import { Router } from "express";
import { pipeline } from "node:stream/promises";
import auth from "../middleware/auth.js";
import {
  requestUpload, completeUpload, listMedia, getMedia, readMedia, deleteMedia
} from "../services/media.service.js";

const router = Router();

function reply(res, message, data, status = 200) {
  res.set("Cache-Control", "private, no-store");
  return res.status(status).json({ success: true, message, data });
}

router.post("/groups/:groupId/media/upload-url", auth, async (req, res) => {
  const data = await requestUpload(req.params.groupId, req.userId, req.body);
  reply(res, "Upload URL created", data, 201);
});

router.post("/groups/:groupId/media/complete", auth, async (req, res) => {
  const data = await completeUpload(req.params.groupId, req.userId, req.body?.mediaId);
  reply(res, "Image uploaded", data);
});

router.get("/groups/:groupId/media", auth, async (req, res) => {
  reply(res, "Group images", await listMedia(req.params.groupId, req.userId, req.query));
});

router.get("/media/:mediaId", auth, async (req, res) => {
  reply(res, "Image details", await getMedia(req.params.mediaId, req.userId));
});

router.get("/media/:mediaId/download-url", auth, async (req, res) => {
  const media = await getMedia(req.params.mediaId, req.userId);
  // Return an authenticated path so leaving a group revokes even an existing link.
  reply(res, "Download location", { downloadUrl: "/media/" + media.mediaId + "/download" });
});

function serveImage(thumbnail) {
  return async (req, res) => {
    const { stream, type } = await readMedia(req.params.mediaId, req.userId, thumbnail);
    res.set({
      "Cache-Control": "private, no-store",
      "Content-Type": type,
      "Content-Disposition": thumbnail ? "inline" : "attachment",
      "X-Content-Type-Options": "nosniff"
    });
    await pipeline(stream, res);
  };
}

router.get("/media/:mediaId/download", auth, serveImage(false));
router.get("/media/:mediaId/thumbnail", auth, serveImage(true));

router.delete("/media/:mediaId", auth, async (req, res) => {
  reply(res, "Image deleted", await deleteMedia(req.params.mediaId, req.userId));
});

export default router;
