import multer from "multer";
import path from "node:path";
import db from "../models/index.js";
import {
  buildProjectContext,
  readProjectArchive,
  readProjectFiles,
} from "../service/Projects/projectArchive.js";
import * as nanoOmni from "../service/Vision/Nemotron3.NanoOmni.js";
import * as superVl from "../service/Vision/Nemotron.3.5SuperVL.js";

const { Project, sequelize } = db;
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
// Messages sent to the model as context vs. messages kept in the project history.
const MODEL_HISTORY_MESSAGES = 12;
const MAX_STORED_MESSAGES = 100;
const IMAGE_TYPES = new Set([
  "image/bmp",
  "image/gif",
  "image/jpeg",
  "image/png",
  "image/webp",
]);
const VISION_MODELS = {
  nanoOmni,
  superVl,
};

const projectStorage = {
  _handleFile(req, file, callback) {
    const chunks = [];
    let size = 0;
    let failed = false;
    const finish = (error, info) => {
      if (failed) return;
      failed = true;
      callback(error, info);
    };

    file.stream.on("data", (chunk) => {
      size += chunk.length;
      req.projectUploadBytes = (req.projectUploadBytes || 0) + chunk.length;
      if (req.projectUploadBytes > MAX_UPLOAD_BYTES) {
        chunks.length = 0;
        finish(new Error("Project uploads must be 10 MB or smaller"));
        file.stream.resume();
        return;
      }
      chunks.push(chunk);
    });
    file.stream.on("error", (error) => finish(error));
    file.stream.on("end", () => {
      if (!failed) {
        finish(null, { buffer: Buffer.concat(chunks, size), size });
      }
    });
  },
  _removeFile(req, file, callback) {
    delete file.buffer;
    callback(null);
  },
};

const zipUpload = multer({
  storage: projectStorage,
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 301, fields: 10, parts: 312 },
  fileFilter: (req, file, callback) => {
    const isZip = path.extname(file.originalname).toLowerCase() === ".zip";
    const isZipMimeType = [
      "application/zip",
      "application/x-zip-compressed",
      "application/octet-stream",
    ].includes(file.mimetype);

    if (
      (isZip && isZipMimeType) ||
      (!isZip && path.extname(file.originalname))
    ) {
      callback(null, true);
    } else {
      callback(new Error("Choose a ZIP archive or project source files"));
    }
  },
});

const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES },
  fileFilter: (req, file, callback) => {
    if (IMAGE_TYPES.has(file.mimetype)) {
      callback(null, true);
    } else {
      callback(
        new Error("Only JPG, JPEG, PNG, WEBP, GIF, or BMP images are allowed"),
      );
    }
  },
});

export function handleProjectZipUpload(req, res, next) {
  zipUpload.fields([
    { name: "file", maxCount: 1 },
    { name: "files", maxCount: 300 },
  ])(req, res, (error) => {
    if (error) return res.status(400).json({ error: error.message });
    req.file = req.files?.file?.[0];
    req.projectFiles = req.files?.files || [];
    next();
  });
}

export function handleProjectImageUpload(req, res, next) {
  imageUpload.fields([
    { name: "images", maxCount: 5 },
    { name: "image", maxCount: 1 },
  ])(req, res, (error) => {
    if (error) return res.status(400).json({ error: error.message });
    const uploadedImages = [
      ...(req.files?.images || []),
      ...(req.files?.image || []),
    ];
    if (uploadedImages.length > 5) {
      return res
        .status(400)
        .json({ error: "Attach up to five images per message" });
    }
    req.projectImages = uploadedImages;
    next();
  });
}

function isMissingTableError(error) {
  return (
    error?.original?.code === "ER_NO_SUCH_TABLE" ||
    error?.parent?.code === "ER_NO_SUCH_TABLE"
  );
}

function sendDatabaseError(res, error, label, fallbackMessage) {
  console.error(`${label} error:`, error);
  if (isMissingTableError(error)) {
    console.error(
      'The "projects" table is missing. Run `npx sequelize-cli db:migrate` in the server folder and restart.',
    );
    return res.status(500).json({
      error:
        "Projects are not set up on the server yet (database migration pending).",
    });
  }
  return res.status(500).json({ error: fallbackMessage });
}

function serializeMessages(messages) {
  return (Array.isArray(messages) ? messages : []).map(
    ({ role, content, model, thoughtTimeMs, attachment, attachments }) => ({
      role,
      content,
      model,
      thoughtTimeMs,
      attachment,
      attachments,
    }),
  );
}

export async function listProjects(req, res) {
  try {
    // Count files inside MySQL so the (large) source code is not loaded for the sidebar/list.
    const projects = await Project.findAll({
      where: { userId: req.user.id },
      attributes: [
        "id",
        "name",
        "createdAt",
        "updatedAt",
        [
          sequelize.fn("JSON_LENGTH", sequelize.col("sourceFiles")),
          "fileCount",
        ],
      ],
      order: [["updatedAt", "DESC"]],
    });

    return res.json(
      projects.map((project) => ({
        id: project.id,
        name: project.name,
        fileCount: Number(project.get("fileCount")) || 0,
        createdAt: project.createdAt,
        updatedAt: project.updatedAt,
      })),
    );
  } catch (error) {
    return sendDatabaseError(
      res,
      error,
      "listProjects",
      "Failed to fetch projects",
    );
  }
}

export async function createProject(req, res) {
  try {
    let sourceFiles = [];
    if (req.file) {
      try {
        sourceFiles = await readProjectArchive(req.file.buffer);
      } catch (archiveError) {
        return res.status(422).json({ error: archiveError.message });
      }
    } else if (req.projectFiles?.length) {
      let filePaths = [];
      if (typeof req.body?.filePaths === "string") {
        try {
          filePaths = JSON.parse(req.body.filePaths);
        } catch {
          return res.status(400).json({ error: "Project folder paths are invalid" });
        }
        if (
          !Array.isArray(filePaths) ||
          filePaths.length !== req.projectFiles.length ||
          filePaths.some((filePath) => typeof filePath !== "string")
        ) {
          return res.status(400).json({ error: "Project folder paths are invalid" });
        }
      }
      try {
        sourceFiles = await readProjectFiles(
          req.projectFiles.map((file, index) => ({
            ...file,
            ...(filePaths[index] ? { originalname: filePaths[index] } : {}),
          })),
        );
      } catch (folderError) {
        return res.status(422).json({ error: folderError.message });
      }
    }

    const suppliedName =
      typeof req.body?.name === "string" ? req.body.name.trim() : "";
    if (suppliedName.length > 120) {
      return res.status(400).json({ error: "Project names must be 120 characters or fewer" });
    }
    const archiveName = req.file
      ? path.basename(req.file.originalname, path.extname(req.file.originalname))
      : "";
    const folderName = req.projectFiles?.[0]?.originalname
      ? req.projectFiles[0].originalname.replace(/\\/g, "/").split("/")[0]
      : "";
    const name = (
      suppliedName ||
      archiveName ||
      folderName ||
      "Untitled project"
    ).slice(0, 120);
    const project = await Project.create({
      userId: req.user.id,
      name,
      sourceFiles,
      messages: [],
    });

    return res.status(201).json({
      id: project.id,
      name: project.name,
      fileCount: sourceFiles.length,
      createdAt: project.createdAt,
      updatedAt: project.updatedAt,
    });
  } catch (error) {
    return sendDatabaseError(
      res,
      error,
      "createProject",
      "Failed to analyze the project archive",
    );
  }
}

export async function getProject(req, res) {
  try {
    const project = await Project.findOne({
      where: { id: req.params.id, userId: req.user.id },
    });
    if (!project) {
      return res.status(404).json({ error: "Project not found" });
    }

    return res.json({
      id: project.id,
      name: project.name,
      files: project.sourceFiles.map(({ path: filePath, truncated }) => ({
        path: filePath,
        truncated,
      })),
      messages: serializeMessages(project.messages),
      createdAt: project.createdAt,
      updatedAt: project.updatedAt,
    });
  } catch (error) {
    return sendDatabaseError(
      res,
      error,
      "getProject",
      "Failed to fetch project",
    );
  }
}

export async function deleteProject(req, res) {
  try {
    const deletedCount = await Project.destroy({
      where: { id: req.params.id, userId: req.user.id },
    });
    if (!deletedCount) {
      return res.status(404).json({ error: "Project not found" });
    }
    return res.status(204).end();
  } catch (error) {
    return sendDatabaseError(
      res,
      error,
      "deleteProject",
      "Failed to delete project",
    );
  }
}

export async function chatWithProject(req, res) {
  const prompt =
    typeof req.body?.message === "string" ? req.body.message.trim() : "";
  const modelName =
    typeof req.body?.model === "string" ? req.body.model : "nanoOmni";

  if (!prompt || prompt.length > 5000) {
    return res.status(400).json({
      error: "A project question between 1 and 5,000 characters is required",
    });
  }
  if (!VISION_MODELS[modelName]) {
    return res.status(400).json({ error: "Unsupported vision model" });
  }
  const images = Array.isArray(req.projectImages) ? req.projectImages : [];
  if (images.length > 5) {
    return res
      .status(400)
      .json({ error: "Attach up to five images per message" });
  }
  if (images.some((image) => !IMAGE_TYPES.has(image.mimetype))) {
    return res
      .status(400)
      .json({ error: "One or more attached image types are not supported" });
  }

  try {
    const project = await Project.findOne({
      where: { id: req.params.id, userId: req.user.id },
    });
    if (!project) {
      return res.status(404).json({ error: "Project not found" });
    }

    const history = Array.isArray(project.messages) ? project.messages : [];
    const modelMessages = history
      .slice(-MODEL_HISTORY_MESSAGES)
      .map((message) => {
        const item = { role: message.role, content: message.content };
        if (
          message.role === "assistant" &&
          message.model === modelName &&
          message.reasoningDetails != null
        ) {
          item.reasoning_details = message.reasoningDetails;
        }
        return item;
      });

    const userContent = images.length
      ? [
          { type: "text", text: prompt },
          ...images.flatMap((image, index) => [
            { type: "text", text: `Image ${index + 1}` },
            {
              type: "image_url",
              image_url: {
                url: `data:${image.mimetype};base64,${image.buffer.toString("base64")}`,
              },
            },
          ]),
        ]
      : prompt;
    const messages = [
      {
        role: "system",
        content: buildProjectContext(project.sourceFiles, prompt),
      },
      ...modelMessages,
      { role: "user", content: userContent },
    ];

    const startedAt = Date.now();
    const { text, reasoningDetails } =
      await VISION_MODELS[modelName].generateReply(messages);
    const thoughtTimeMs = Date.now() - startedAt;

    // Only metadata about the image is stored, never the image itself.
    const attachments = images.map((image, index) => ({
      imageNumber: index + 1,
      name: image.originalname,
      size: image.size,
      extension:
        path.extname(image.originalname).slice(1).toUpperCase() || "IMAGE",
    }));

    const storedHistory = [
      ...history,
      {
        role: "user",
        content: prompt,
        model: modelName,
        ...(attachments.length ? { attachments } : {}),
      },
      {
        role: "assistant",
        content: text,
        model: modelName,
        reasoningDetails,
        thoughtTimeMs,
      },
    ].slice(-MAX_STORED_MESSAGES);

    // Reasoning blobs are large and only the recent context is ever replayed.
    const updatedHistory = storedHistory.map((message, index) => {
      if (
        index >= storedHistory.length - MODEL_HISTORY_MESSAGES ||
        message.reasoningDetails == null
      ) {
        return message;
      }
      const slimMessage = { ...message };
      delete slimMessage.reasoningDetails;
      return slimMessage;
    });

    project.messages = updatedHistory;
    project.changed("messages", true);
    await project.save();

    return res.json({
      answer: text,
      model: modelName,
      messages: serializeMessages(updatedHistory),
    });
  } catch (error) {
    console.error("chatWithProject error:", error);
    if (isMissingTableError(error)) {
      return sendDatabaseError(
        res,
        error,
        "chatWithProject",
        "Failed to analyze the project",
      );
    }

    // Provider failures must never be forwarded as 401: the client logs the user out on 401.
    const providerStatus = Number(error?.status);
    if (providerStatus === 429) {
      return res.status(429).json({
        error:
          "This model is rate limited right now. Wait a moment or switch models.",
      });
    }
    if ([401, 402, 403].includes(providerStatus)) {
      return res.status(502).json({
        error:
          "The AI provider rejected the request (check the OpenRouter key or credits).",
      });
    }
    if (
      providerStatus >= 400 ||
      /no assistant message content/i.test(error?.message || "")
    ) {
      return res.status(502).json({
        error:
          "The AI model could not answer. Try again or pick another model.",
      });
    }
    return res.status(500).json({ error: "Failed to analyze the project" });
  }
}
