import {
  DEFAULT_MODEL,
  getProvider,
  streamWithFallback,
} from "../service/External/aiService.js";
import {
  createConversation,
  saveMessage,
  saveMessagePair,
  getMessages,
  getUserConversations,
  getUserConversation,
  renameUserConversation,
  deleteUserConversation,
} from "../service/Data-Layer/chatHistory.js";
import { getDocumentById } from "../service/Data-Layer/documentHistory.js";

import { generateTitleFromText } from "../utils/generateTitleFromText.js";

const MODEL_NAMES = {
  gemini: "Gemini Flash",
  groq: "GPT-oss",
  glm: "Dots_Studio",
  nemotron: "Nemotron 3.5 Super VL",
  nemotronUltra: "Nemotron 3 Ultra",
  leanstral: "Leanstral 1.5",
};
import { withDocumentContext } from "../service/External/pdfService.js";

const MAX_SELECTED_TEXT_LENGTH = 12000;
const MAX_FOLLOWUP_QUESTION_LENGTH = 4000;
const MAX_FOLLOWUP_HISTORY_MESSAGES = 12;
const MAX_FOLLOWUP_HISTORY_MESSAGE_LENGTH = 5000;

// Both endpoints stream text chunks and a final done event. Only the authenticated
// endpoint accepts saveToHistory and persists a successful question/answer pair.
function parseSelectionFollowup(body = {}) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "A valid follow-up request is required" };
  }

  const selectedText =
    typeof body.selectedText === "string" ? body.selectedText.trim() : "";
  const question =
    typeof body.question === "string" ? body.question.trim() : "";
  const history = body.history ?? [];

  if (!selectedText) {
    return { error: "Selected text is required" };
  }
  if (selectedText.length > MAX_SELECTED_TEXT_LENGTH) {
    return { error: "Selected text must be 12,000 characters or fewer" };
  }
  if (!question) {
    return { error: "A question is required" };
  }
  if (question.length > MAX_FOLLOWUP_QUESTION_LENGTH) {
    return { error: "The question must be 4,000 characters or fewer" };
  }
  if (
    !Array.isArray(history) ||
    history.length > MAX_FOLLOWUP_HISTORY_MESSAGES ||
    history.some(
      (message) =>
        !message ||
        !["user", "assistant"].includes(message.role) ||
        typeof message.content !== "string" ||
        !message.content.trim() ||
        message.content.length > MAX_FOLLOWUP_HISTORY_MESSAGE_LENGTH,
    )
  ) {
    return { error: "The follow-up chat history is invalid" };
  }
  if (
    body.saveToHistory !== undefined &&
    typeof body.saveToHistory !== "boolean"
  ) {
    return { error: "saveToHistory must be a boolean" };
  }

  return {
    selectedText,
    question,
    history: history.map(({ role, content }) => ({
      role,
      content: content.trim(),
    })),
    model: body.model || DEFAULT_MODEL,
    saveToHistory: body.saveToHistory === true,
  };
}

async function streamSelectionFollowup(
  req,
  res,
  { input, conversationId = null, userId = null, conversationMessages = [] },
) {
  const contextMessages = [
    ...conversationMessages.map(({ role, content }) => ({ role, content })),
    ...input.history,
    {
      role: "user",
      content: `Selected text from the assistant's answer:\n\n${input.selectedText}\n\nQuestion: ${input.question}`,
    },
  ];

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  try {
    const thinkingStartedAt = Date.now();
    let thoughtTimeMs = null;
    const { text, modelUsed } = await streamWithFallback(
      input.model,
      contextMessages,
      (chunkText) => {
        if (thoughtTimeMs === null) {
          thoughtTimeMs = Date.now() - thinkingStartedAt;
        }
        res.write(`data: ${JSON.stringify({ text: chunkText })}\n\n`);
      },
    );
    thoughtTimeMs ??= Date.now() - thinkingStartedAt;

    if (input.saveToHistory) {
      await saveMessagePair(
        conversationId,
        userId,
        input.question,
        text,
        MODEL_NAMES[modelUsed] || modelUsed,
        MODEL_NAMES[input.model] || input.model,
        thoughtTimeMs,
      );
    }

    res.write(
      `data: ${JSON.stringify({
        done: true,
        model: modelUsed,
        thoughtTimeMs,
        saved: input.saveToHistory,
      })}\n\n`,
    );
    res.end();
  } catch (err) {
    console.error("selection follow-up error:", err);
    const message =
      err.code === "NO_MODEL_RESPONSE"
        ? err.message
        : "Something went wrong";
    res.write(`data: ${JSON.stringify({ error: message })}\n\n`);
    res.end();
  }
}

// POST /api/gpt/guest/chat (SSE streaming endpoint; deliberately does not persist messages)
export async function sendGuestMessage(req, res) {
  const { messages, model, documentText } = req.body ?? {};
  if (
    !Array.isArray(messages) ||
    messages.length === 0 ||
    messages.length > 10 ||
    messages.some(
      (message) =>
        !message ||
        !["user", "assistant"].includes(message.role) ||
        typeof message.content !== "string" ||
        message.content.length > 9000,
    ) ||
    messages[messages.length - 1]?.role !== "user"
  ) {
    return res.status(400).json({ error: "A valid temporary chat message is required" });
  }
  if (
    documentText !== undefined &&
    (typeof documentText !== "string" || documentText.length > 30000)
  ) {
    return res.status(400).json({ error: "The extracted document is too large" });
  }

  const requestedModel = model || DEFAULT_MODEL;
  if (!getProvider(requestedModel)) {
    return res
      .status(400)
      .json({ error: `Unsupported model: ${requestedModel}` });
  }

  try {
    const safeMessages = messages.map(({ role, content }) => ({ role, content }));
    const contextMessages = documentText
      ? withDocumentContext(safeMessages, documentText)
      : safeMessages;

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders();

    const thinkingStartedAt = Date.now();
    let thoughtTimeMs = null;
    const { text, modelUsed } = await streamWithFallback(
      requestedModel,
      contextMessages,
      (chunkText) => {
        if (thoughtTimeMs === null) {
          thoughtTimeMs = Date.now() - thinkingStartedAt;
        }
        res.write(`data: ${JSON.stringify({ text: chunkText })}\n\n`);
      },
    );
    thoughtTimeMs ??= Date.now() - thinkingStartedAt;
    res.write(
      `data: ${JSON.stringify({ done: true, model: modelUsed, thoughtTimeMs })}\n\n`,
    );
    res.end();
  } catch (err) {
    console.error("sendGuestMessage error:", err);
    if (res.headersSent) {
      const message =
        err.code === "NO_MODEL_RESPONSE"
          ? err.message
          : "Something went wrong";
      res.write(`data: ${JSON.stringify({ error: message })}\n\n`);
      res.end();
    } else {
      res.status(500).json({ error: "Failed to process message" });
    }
  }
}

// POST /api/gpt/guest/selection-followup (temporary; deliberately does not persist)
export async function sendGuestSelectionFollowup(req, res) {
  const input = parseSelectionFollowup(req.body);
  if (input.error) {
    return res.status(400).json({ error: input.error });
  }
  if (input.saveToHistory) {
    return res
      .status(400)
      .json({ error: "Sign in to save follow-up answers to chat history" });
  }
  if (!getProvider(input.model)) {
    return res.status(400).json({ error: `Unsupported model: ${input.model}` });
  }

  await streamSelectionFollowup(req, res, { input });
}

// POST /api/conversations
export async function startConversation(req, res) {
  try {
    const userId = req.user.id; // set by your auth middleware
    const { title, message } = req.body;

    // If no title given, derive one from the first message (if provided),
    // otherwise fall back to a generic default.
    const finalTitle =
      title || (message ? generateTitleFromText(message) : "New Chat");

    const conversation = await createConversation(userId, finalTitle);
    res.status(201).json(conversation);
  } catch (err) {
    console.error("startConversation error:", err);
    res.status(500).json({ error: "Failed to create conversation" });
  }
}

// GET /api/conversations
export async function listConversations(req, res) {
  try {
    const userId = req.user.id;
    const conversations = await getUserConversations(userId);
    res.json(conversations);
  } catch (err) {
    console.error("listConversations error:", err);
    res.status(500).json({ error: "Failed to fetch conversations" });
  }
}

export async function renameConversation(req, res) {
  const title =
    typeof req.body?.title === "string" ? req.body.title.trim() : "";
  if (!title) {
    return res.status(400).json({ error: "A title is required" });
  }
  if (title.length > 255) {
    return res
      .status(400)
      .json({ error: "Title must be 255 characters or fewer" });
  }

  try {
    const conversation = await renameUserConversation(
      req.user.id,
      req.params.id,
      title,
    );
    if (!conversation) {
      return res.status(404).json({ error: "Conversation not found" });
    }
    return res.json(conversation);
  } catch (err) {
    console.error("renameConversation error:", err);
    return res.status(500).json({ error: "Failed to rename conversation" });
  }
}

export async function deleteConversation(req, res) {
  try {
    const deleted = await deleteUserConversation(req.user.id, req.params.id);
    if (!deleted) {
      return res.status(404).json({ error: "Conversation not found" });
    }
    return res.status(204).end();
  } catch (err) {
    console.error("deleteConversation error:", err);
    return res.status(500).json({ error: "Failed to delete conversation" });
  }
}

// GET /api/conversations/:id/messages
export async function getConversationMessages(req, res) {
  try {
    const conversationId = req.params.id;
    const conversation = await getUserConversation(req.user.id, conversationId);
    if (!conversation) {
      return res.status(404).json({ error: "Conversation not found" });
    }

    const messages = await getMessages(conversationId, 50);
    res.json(
      messages.map((message) => {
        const data = message.toJSON();
        delete data.reasoningDetails;
        return data;
      }),
    );
  } catch (err) {
    console.error("getConversationMessages error:", err);
    res.status(500).json({ error: "Failed to fetch messages" });
  }
}

// POST /api/gpt/conversations/:id/selection-followup (SSE; persistence is opt-in)
export async function sendSelectionFollowup(req, res) {
  const input = parseSelectionFollowup(req.body);
  if (input.error) {
    return res.status(400).json({ error: input.error });
  }
  if (!getProvider(input.model)) {
    return res.status(400).json({ error: `Unsupported model: ${input.model}` });
  }

  try {
    const conversationId = req.params.id;
    const userId = req.user.id;
    const conversation = await getUserConversation(userId, conversationId);
    if (!conversation) {
      return res.status(404).json({ error: "Conversation not found" });
    }

    const conversationMessages = await getMessages(conversationId, 20);
    await streamSelectionFollowup(req, res, {
      input,
      conversationId,
      userId,
      conversationMessages,
    });
  } catch (err) {
    console.error("sendSelectionFollowup error:", err);
    if (res.headersSent) {
      res.write(
        `data: ${JSON.stringify({ error: "Failed to process follow-up" })}\n\n`,
      );
      res.end();
    } else {
      res.status(500).json({ error: "Failed to process follow-up" });
    }
  }
}

// POST /api/gpt/conversations/:id/selection-followup/save
// Body: { question, answer, model?, requestedModel?, thoughtTimeMs? }
export async function saveSelectionFollowup(req, res) {
  const { question, answer, model = null, requestedModel = null, thoughtTimeMs = null } =
    req.body ?? {};

  if (
    typeof question !== "string" ||
    !question.trim() ||
    question.trim().length > MAX_FOLLOWUP_QUESTION_LENGTH
  ) {
    return res.status(400).json({ error: "A valid follow-up question is required" });
  }
  if (
    typeof answer !== "string" ||
    !answer.trim() ||
    Buffer.byteLength(answer, "utf8") > 60000
  ) {
    return res.status(400).json({ error: "A valid follow-up answer is required" });
  }
  if (
    (model !== null && typeof model !== "string") ||
    (requestedModel !== null && typeof requestedModel !== "string") ||
    (typeof model === "string" && model.length > 100) ||
    (typeof requestedModel === "string" && requestedModel.length > 100) ||
    (thoughtTimeMs !== null &&
      (!Number.isInteger(thoughtTimeMs) || thoughtTimeMs < 0))
  ) {
    return res.status(400).json({ error: "Follow-up response metadata is invalid" });
  }

  try {
    const conversationId = req.params.id;
    const userId = req.user.id;
    const conversation = await getUserConversation(userId, conversationId);
    if (!conversation) {
      return res.status(404).json({ error: "Conversation not found" });
    }

    await saveMessagePair(
      conversationId,
      userId,
      question.trim(),
      answer,
      model,
      requestedModel,
      thoughtTimeMs,
    );
    return res.status(201).json({ saved: true });
  } catch (err) {
    console.error("saveSelectionFollowup error:", err);
    return res.status(500).json({ error: "Failed to save follow-up response" });
  }
}

// POST /api/chat  (SSE streaming endpoint)
export async function sendMessage(req, res) {
  const userId = req.user.id;
  const { conversationId, message, model, documentId } = req.body;

  if (!conversationId || !message) {
    return res
      .status(400)
      .json({ error: "conversationId and message are required" });
  }

  const requestedModel = model || DEFAULT_MODEL;
  if (!getProvider(requestedModel)) {
    return res
      .status(400)
      .json({ error: `Unsupported model: ${requestedModel}` });
  }

  try {
    const conversation = await getUserConversation(userId, conversationId);
    if (!conversation) {
      return res.status(404).json({ error: "Conversation not found" });
    }

    // 1. Save the user's message (just the question, not the document)
    await saveMessage(conversationId, userId, "user", message);

    // 2. Fetch conversation history for context
    const dbMessages = await getMessages(conversationId, 20);

    // 3. If a documentId was sent, look up its stored text and attach it to the latest question
    let contextMessages = dbMessages;
    if (documentId) {
      const document = await getDocumentById(userId, documentId);
      if (!document) {
        return res.status(404).json({ error: "Document not found" });
      }
      contextMessages = withDocumentContext(dbMessages, document.text);
    }

    // 4. Set up SSE headers
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders();

    // 5. Stream the reply from the selected provider, with fallback
    const thinkingStartedAt = Date.now();
    let thoughtTimeMs = null;
    const {
      text: fullReply,
      modelUsed,
      reasoningDetails,
    } = await streamWithFallback(
      requestedModel,
      contextMessages,
      (chunkText) => {
        if (thoughtTimeMs === null) {
          thoughtTimeMs = Date.now() - thinkingStartedAt;
        }
        res.write(`data: ${JSON.stringify({ text: chunkText })}\n\n`);
      },
    );
    thoughtTimeMs ??= Date.now() - thinkingStartedAt;

    // 6. Save the complete assistant reply
    await saveMessage(
      conversationId,
      userId,
      "assistant",
      fullReply,
      MODEL_NAMES[modelUsed] || modelUsed,
      MODEL_NAMES[requestedModel] || requestedModel,
      reasoningDetails,
      thoughtTimeMs,
    );

    res.write(
      `data: ${JSON.stringify({ done: true, model: modelUsed, thoughtTimeMs })}\n\n`,
    );
    res.end();
  } catch (err) {
    console.error("sendMessage error:", err);
    if (res.headersSent) {
      const message =
        err.code === "NO_MODEL_RESPONSE"
          ? err.message
          : "Something went wrong";
      res.write(`data: ${JSON.stringify({ error: message })}\n\n`);
      res.end();
    } else {
      res.status(500).json({ error: "Failed to process message" });
    }
  }
}
