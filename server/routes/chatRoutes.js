import express from "express";
import rateLimit from "express-rate-limit";

import {
  startConversation,
  listConversations,
  sendMessage,
  getConversationMessages,
  renameConversation,
  deleteConversation,
  sendGuestMessage,
  sendGuestSelectionFollowup,
  sendSelectionFollowup,
  saveSelectionFollowup,
} from "../controllers/chatController.js";
import {
  extractGuestDocument,
  deleteDocument,
  getDocument,
  getDocumentFile,
  handleUpload,
  listDocuments,
  uploadDocument,
} from "../controllers/documentController.js";
import {
  chatWithProject,
  createProject,
  deleteProject,
  getProject,
  handleProjectImageUpload,
  handleProjectZipUpload,
  listProjects,
} from "../controllers/projectController.js";

import { authenticateUser } from "../middleware/authentication.js";

const router = express.Router();

const guestChatLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many temporary chat requests. Please try again later." },
});
const guestDocumentLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many document uploads. Please try again later." },
});

router.post("/guest/chat", guestChatLimiter, sendGuestMessage);
router.post(
  "/guest/selection-followup",
  guestChatLimiter,
  sendGuestSelectionFollowup,
);
router.post(
  "/guest/documents/extract",
  guestDocumentLimiter,
  handleUpload,
  extractGuestDocument,
);

router.use(authenticateUser); // all chat routes require a logged-in user

router.post("/conversations", startConversation);
router.get("/conversations", listConversations);
router.patch("/conversations/:id", renameConversation);
router.delete("/conversations/:id", deleteConversation);
router.get("/conversations/:id/messages", getConversationMessages);
router.post(
  "/conversations/:id/selection-followup",
  sendSelectionFollowup,
);
router.post(
  "/conversations/:id/selection-followup/save",
  saveSelectionFollowup,
);
router.get("/documents", listDocuments);
router.delete("/documents/:id", deleteDocument);
router.get("/documents/:id", getDocument);
router.get("/documents/:id/file", getDocumentFile);
router.post("/chat", sendMessage);
router.post("/documents/extract", handleUpload, uploadDocument);
router.get("/projects", listProjects);
router.post("/projects", handleProjectZipUpload, createProject);
router.get("/projects/:id", getProject);
router.delete("/projects/:id", deleteProject);
router.post(
  "/projects/:id/chat",
  handleProjectImageUpload,
  chatWithProject,
);

export default router;
