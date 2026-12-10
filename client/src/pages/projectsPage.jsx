import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  deleteConversation as deleteConversationRequest,
  listConversations,
  renameConversation as renameConversationRequest,
} from "../api/conversationApi.js";
import {
  createProject as createProjectRequest,
  deleteProject,
  getProject,
  importProject,
  importProjectFolder,
  listProjects,
  sendProjectMessage,
} from "../api/projectApi.js";
import ProjectChatContent from "../components/projects/ProjectChatContent.jsx";
import ProjectDialogs from "../components/projects/ProjectDialogs.jsx";
import ProjectHeader from "../components/projects/ProjectHeader.jsx";
import ProjectsLanding from "../components/projects/ProjectsLanding.jsx";
import ProjectsLayout from "../components/projects/ProjectsLayout.jsx";
import { useConversation } from "../context/useConversation.js";

const PROJECT_MODELS = [
  { id: "nanoOmni", name: "Nemotron 3 Nano Omni" },
  { id: "superVl", name: "Nemotron 3.5 Super VL" },
];
const IMAGE_EXTENSIONS = ["jpg", "jpeg", "png", "webp", "gif", "bmp"];
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const PROJECT_SOURCE_EXTENSIONS = new Set([
  ".c", ".cc", ".cfg", ".conf", ".cpp", ".cs", ".css", ".csv", ".go",
  ".h", ".hpp", ".html", ".java", ".js", ".jsx", ".json", ".jsonc", ".kt",
  ".md", ".mdx", ".mjs", ".mts", ".php", ".py", ".rb", ".rs", ".scss",
  ".sh", ".sql", ".svelte", ".svg", ".toml", ".ts", ".tsx", ".txt", ".vue",
  ".xml", ".yaml", ".yml",
]);
const IGNORED_PROJECT_FOLDERS = new Set([
  ".git", ".next", ".nuxt", ".venv", "__pycache__", "build", "coverage",
  "dist", "node_modules", "target", "vendor", "venv",
]);
const IGNORED_PROJECT_FILES = new Set([
  ".editorconfig", ".gitignore", ".npmrc", "dockerfile", "makefile", "procfile",
]);

function isProjectSourceFile(file) {
  const relativePath = file.webkitRelativePath || file.name;
  const segments = relativePath.split(/[\\/]/);
  const filename = segments[segments.length - 1].toLowerCase();
  if (
    segments.some((segment) => IGNORED_PROJECT_FOLDERS.has(segment.toLowerCase())) ||
    segments.some((segment) => /^\.env(?:\.|$)/i.test(segment)) ||
    /\.(?:pem|key|p12|pfx|crt|cer)$/i.test(filename) ||
    /^(?:package-lock\.json|pnpm-lock\.yaml|yarn\.lock|composer\.lock|cargo\.lock)$/.test(filename)
  ) {
    return false;
  }
  const extension = filename.includes(".")
    ? `.${filename.split(".").pop()}`
    : "";
  return (
    IGNORED_PROJECT_FILES.has(filename) ||
    PROJECT_SOURCE_EXTENSIONS.has(extension)
  );
}

function getErrorMessage(error, fallback) {
  return error.response?.data?.error || error.message || fallback;
}

function validateImage(file) {
  const extension = file.name.split(".").pop()?.toLowerCase();
  if (!IMAGE_EXTENSIONS.includes(extension)) {
    return "Choose a JPG, PNG, WEBP, GIF, or BMP image.";
  }
  if (file.size === 0) return "The selected image is empty.";
  if (file.size > MAX_FILE_BYTES) return "Images must be 10 MB or smaller.";
  return "";
}

function toChatMessages(items, projectId) {
  return (Array.isArray(items) ? items : []).map((item, index) => ({
    id: `project-${projectId}-${index}`,
    role: item.role,
    content: item.content,
    ...(item.role === "assistant"
      ? { model: item.model, thoughtTimeMs: item.thoughtTimeMs }
      : {}),
    ...(item.attachment ? { attachment: item.attachment } : {}),
    ...(Array.isArray(item.attachments)
      ? { attachments: item.attachments }
      : {}),
  }));
}

function ProjectsPage() {
  const navigate = useNavigate();
  const { projectId } = useParams();
  const { selectConversation, clearConversation } = useConversation();

  const zipInputRef = useRef(null);
  const folderInputRef = useRef(null);
  const chatScrollRef = useRef(null);
  const projectMenuRef = useRef(null);

  // Sidebar (same behaviour as the main chat page)
  const [conversations, setConversations] = useState([]);
  const [isLoadingConversations, setIsLoadingConversations] = useState(true);
  const [searchValue, setSearchValue] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(
    () =>
      typeof window === "undefined" ||
      window.matchMedia("(min-width: 768px)").matches,
  );

  // Project list view
  const [projects, setProjects] = useState(null);
  const [projectsError, setProjectsError] = useState("");
  const [listReloadKey, setListReloadKey] = useState(0);
  const [importState, setImportState] = useState(null);
  const [isCreateProjectOpen, setIsCreateProjectOpen] = useState(false);
  const [newProjectName, setNewProjectName] = useState("");
  const [isCreatingProject, setIsCreatingProject] = useState(false);

  // Single project chat view
  const [project, setProject] = useState(null);
  const [loadedProjectId, setLoadedProjectId] = useState(null);
  const [projectLoadError, setProjectLoadError] = useState("");
  const [messages, setMessages] = useState([]);
  const [model, setModel] = useState(PROJECT_MODELS[0].id);
  const [isSending, setIsSending] = useState(false);
  const [pendingAssistantId, setPendingAssistantId] = useState(null);
  const [isProjectMenuOpen, setIsProjectMenuOpen] = useState(false);
  const [isFilesDialogOpen, setIsFilesDialogOpen] = useState(false);

  const [deletingId, setDeletingId] = useState(null);
  const [error, setError] = useState("");

  const isImporting = importState?.status === "uploading";
  const activeProject =
    project && projectId && String(project.id) === String(projectId)
      ? project
      : null;
  const isLoadingProject =
    Boolean(projectId) && String(loadedProjectId) !== String(projectId);
  const isLoadingList = !projectId && projects === null && !projectsError;

  // ---- data loading -------------------------------------------------------

  useEffect(() => {
    let isActive = true;
    listConversations()
      .then((result) => {
        if (!isActive) return;
        const list = Array.isArray(result) ? result : result?.conversations;
        setConversations(Array.isArray(list) ? list : []);
      })
      .catch(() => {
        // The sidebar simply stays empty; project loading reports its own errors.
      })
      .finally(() => {
        if (isActive) setIsLoadingConversations(false);
      });
    return () => {
      isActive = false;
    };
  }, []);

  useEffect(() => {
    if (projectId) return undefined;
    let isActive = true;
    listProjects()
      .then((items) => {
        if (!isActive) return;
        setProjects(Array.isArray(items) ? items : []);
        setProjectsError("");
      })
      .catch((requestError) => {
        if (isActive) {
          setProjectsError(
            getErrorMessage(requestError, "Could not load your projects."),
          );
        }
      });
    return () => {
      isActive = false;
    };
  }, [projectId, listReloadKey]);

  useEffect(() => {
    if (!projectId) return undefined;
    let isActive = true;
    getProject(projectId)
      .then((result) => {
        if (!isActive) return;
        setProject(result);
        setMessages(toChatMessages(result.messages, result.id));
        setProjectLoadError("");
        setError("");
        setLoadedProjectId(projectId);
      })
      .catch((requestError) => {
        if (!isActive) return;
        setProject(null);
        setMessages([]);
        setProjectLoadError(
          getErrorMessage(requestError, "Could not load this project."),
        );
        setLoadedProjectId(projectId);
      });
    return () => {
      isActive = false;
    };
  }, [projectId]);

  useEffect(() => {
    if (!isProjectMenuOpen) return undefined;
    const closeOnOutsideClick = (event) => {
      if (!projectMenuRef.current?.contains(event.target)) {
        setIsProjectMenuOpen(false);
      }
    };
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setIsProjectMenuOpen(false);
    };
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [isProjectMenuOpen]);

  // ---- sidebar handlers (mirror the main chat page) -----------------------

  function closeSidebarOnMobile() {
    if (window.matchMedia("(max-width: 767px)").matches) {
      setIsSidebarOpen(false);
    }
  }

  function handleNewChat() {
    clearConversation();
    closeSidebarOnMobile();
    navigate("/");
  }

  function handleSelectConversation(conversation) {
    selectConversation(conversation);
    closeSidebarOnMobile();
    navigate(`/chat/${conversation.id}`);
  }

  async function handleRenameConversation(conversation, title) {
    try {
      const updated = await renameConversationRequest(conversation.id, title);
      setConversations((current) => [
        updated,
        ...current.filter((item) => String(item.id) !== String(updated.id)),
      ]);
    } catch (requestError) {
      throw new Error(
        getErrorMessage(requestError, "Could not rename this chat."),
        { cause: requestError },
      );
    }
  }

  async function handleDeleteConversation(conversation) {
    try {
      await deleteConversationRequest(conversation.id);
      setConversations((current) =>
        current.filter((item) => String(item.id) !== String(conversation.id)),
      );
    } catch (requestError) {
      const message = getErrorMessage(
        requestError,
        "Could not delete this chat.",
      );
      setError(message);
      throw new Error(message, { cause: requestError });
    }
  }

  // ---- project actions ----------------------------------------------------

  async function handleImport(file) {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".zip")) {
      setImportState({
        fileName: file.name,
        status: "error",
        message: "Choose a ZIP archive to import.",
      });
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setImportState({
        fileName: file.name,
        status: "error",
        message: "ZIP files must be 10 MB or smaller.",
      });
      return;
    }

    setError("");
    setImportState({ fileName: file.name, status: "uploading", progress: 0 });
    try {
      const imported = await importProject(file, (progress) =>
        setImportState((current) =>
          current?.status === "uploading" ? { ...current, progress } : current,
        ),
      );
      setImportState(null);
      navigate(`/projects/${imported.id}`);
    } catch (requestError) {
      setImportState({
        fileName: file.name,
        status: "error",
        message: getErrorMessage(
          requestError,
          "Could not import this codebase.",
        ),
      });
    } finally {
      if (zipInputRef.current) zipInputRef.current.value = "";
    }
  }

  async function handleImportFolder(fileList) {
    if (!fileList?.length) return;
    const sourceFiles = Array.from(fileList).filter(isProjectSourceFile);
    if (sourceFiles.length === 0) {
      setImportState({
        fileName: fileList[0]?.webkitRelativePath?.split(/[\\/]/)[0] || "Folder",
        status: "error",
        message: "No supported source files were found in that folder.",
      });
      return;
    }
    if (sourceFiles.length > 300) {
      setImportState({
        fileName: fileList[0]?.webkitRelativePath?.split(/[\\/]/)[0] || "Folder",
        status: "error",
        message: "Choose a folder with 300 or fewer source files.",
      });
      return;
    }
    const totalBytes = sourceFiles.reduce((sum, file) => sum + file.size, 0);
    if (totalBytes > MAX_FILE_BYTES) {
      setImportState({
        fileName: fileList[0]?.webkitRelativePath?.split(/[\\/]/)[0] || "Folder",
        status: "error",
        message: "Selected source files must total 10 MB or less.",
      });
      return;
    }

    const folderName =
      fileList[0]?.webkitRelativePath?.split(/[\\/]/)[0] || "Project folder";
    setError("");
    setImportState({ fileName: folderName, status: "uploading", progress: 0 });
    try {
      const imported = await importProjectFolder(sourceFiles, (progress) =>
        setImportState((current) =>
          current?.status === "uploading" ? { ...current, progress } : current,
        ),
      );
      setProjects((current) =>
        current
          ? [
              imported,
              ...current.filter((item) => String(item.id) !== String(imported.id)),
            ]
          : current,
      );
      setImportState(null);
      navigate(`/projects/${imported.id}`);
    } catch (requestError) {
      setImportState({
        fileName: folderName,
        status: "error",
        message: getErrorMessage(requestError, "Could not import this folder."),
      });
    } finally {
      if (folderInputRef.current) folderInputRef.current.value = "";
    }
  }

  async function handleCreateBlankProject(event) {
    event.preventDefault();
    const name = newProjectName.trim();
    if (!name || isCreatingProject) return;

    setIsCreatingProject(true);
    setError("");
    try {
      const created = await createProjectRequest(name);
      setProjects((current) =>
        current
          ? [
              created,
              ...current.filter((item) => String(item.id) !== String(created.id)),
            ]
          : current,
      );
      setIsCreateProjectOpen(false);
      setNewProjectName("");
      navigate(`/projects/${created.id}`);
    } catch (requestError) {
      setError(getErrorMessage(requestError, "Could not create a project."));
    } finally {
      setIsCreatingProject(false);
    }
  }

  async function handleDeleteProject(target) {
    if (
      !target ||
      !window.confirm(
        `Delete "${target.name}" and its imported files? This cannot be undone.`,
      )
    ) {
      return;
    }

    setDeletingId(target.id);
    setError("");
    setIsProjectMenuOpen(false);
    try {
      await deleteProject(target.id);
      setProjects((current) =>
        current
          ? current.filter((item) => String(item.id) !== String(target.id))
          : current,
      );
      if (String(projectId) === String(target.id)) {
        setProject(null);
        setMessages([]);
        setLoadedProjectId(null);
        navigate("/projects", { replace: true });
      }
    } catch (requestError) {
      setError(getErrorMessage(requestError, "Could not delete this project."));
    } finally {
      setDeletingId(null);
    }
  }

  async function handleSend(rawPrompt, attachedImages = []) {
    const prompt = rawPrompt.trim();
    if (!prompt || isSending || !activeProject) return;
    const images = Array.isArray(attachedImages)
      ? attachedImages
      : attachedImages
        ? [attachedImages]
        : [];
    const attachments = images.map((image, index) => ({
      imageNumber: index + 1,
      name: image.name,
      size: image.size,
      extension: image.name.split(".").pop()?.toUpperCase() || "IMAGE",
      uploadProgress: 0,
      uploadStatus: "uploading",
    }));

    const timestamp = Date.now();
    const userMessageId = `local-user-${timestamp}`;
    const assistantMessageId = `local-assistant-${timestamp}`;

    setError("");
    setIsSending(true);
    setPendingAssistantId(assistantMessageId);
    setMessages((current) => [
      ...current,
      {
        id: userMessageId,
        role: "user",
        content: prompt,
        ...(attachments.length ? { attachments } : {}),
      },
      { id: assistantMessageId, role: "assistant", content: "" },
    ]);

    try {
      const result = await sendProjectMessage(activeProject.id, {
        message: prompt,
        model,
        images,
        onUploadProgress: (uploadProgress) =>
          setMessages((current) =>
            current.map((item) =>
              item.id === userMessageId && item.attachments
                ? {
                    ...item,
                    attachments: item.attachments.map((attachment) => ({
                      ...attachment,
                      uploadProgress,
                    })),
                  }
                : item,
            ),
          ),
      });

      const savedReply = Array.isArray(result.messages)
        ? result.messages[result.messages.length - 1]
        : null;
      setMessages((current) =>
        current.map((item) => {
          if (item.id === assistantMessageId) {
            return {
              ...item,
              content: result.answer,
              model: result.model || model,
              thoughtTimeMs: savedReply?.thoughtTimeMs,
            };
          }
          if (item.id === userMessageId && item.attachments) {
            return {
              ...item,
              attachments: item.attachments.map((attachment) => ({
                ...attachment,
                uploadStatus: "uploaded",
              })),
            };
          }
          return item;
        }),
      );
    } catch (requestError) {
      setMessages((current) =>
        current
          .filter((item) => item.id !== assistantMessageId)
          .map((item) =>
            item.id === userMessageId && item.attachments
              ? {
                  ...item,
                  attachments: item.attachments.map((attachment) => ({
                    ...attachment,
                    uploadStatus: "failed",
                  })),
                }
              : item,
          ),
      );
      setError(
        getErrorMessage(requestError, "Could not analyze your question."),
      );
    } finally {
      setIsSending(false);
      setPendingAssistantId(null);
    }
  }

  // ---- views --------------------------------------------------------------

  const fileCount = activeProject?.files?.length ?? 0;
  const mainContent = projectId ? (
    <>
      <ProjectHeader
        project={activeProject}
        projectLoadError={projectLoadError}
        fileCount={fileCount}
        model={model}
        modelOptions={PROJECT_MODELS}
        onModelChange={setModel}
        isSidebarOpen={isSidebarOpen}
        menuRef={projectMenuRef}
        isMenuOpen={isProjectMenuOpen}
        onToggleMenu={() => setIsProjectMenuOpen((open) => !open)}
        onViewFiles={() => {
          setIsProjectMenuOpen(false);
          setIsFilesDialogOpen(true);
        }}
        onDeleteProject={handleDeleteProject}
        isDeleting={Boolean(deletingId)}
        onClose={() => navigate("/projects")}
      />
      <ProjectChatContent
        isLoading={isLoadingProject}
        project={activeProject}
        projectLoadError={projectLoadError}
        fileCount={fileCount}
        messages={messages}
        chatScrollRef={chatScrollRef}
        isSending={isSending}
        pendingAssistantId={pendingAssistantId}
        error={error}
        composerKey={projectId}
        onSend={handleSend}
        validateImage={validateImage}
        onBackToProjects={() => navigate("/projects")}
      />
    </>
  ) : (
    <ProjectsLanding
      projects={projects}
      projectsError={projectsError}
      listError={error || projectsError}
      isLoadingList={isLoadingList}
      importState={importState}
      isImporting={isImporting}
      zipInputRef={zipInputRef}
      folderInputRef={folderInputRef}
      deletingId={deletingId}
      onCreateProject={() => setIsCreateProjectOpen(true)}
      onImportZip={() => zipInputRef.current?.click()}
      onImportFolder={() => folderInputRef.current?.click()}
      onImportFile={handleImport}
      onImportFolderFiles={handleImportFolder}
      onDismissImport={() => setImportState(null)}
      onRetry={() => {
        setProjectsError("");
        setListReloadKey((key) => key + 1);
      }}
      onOpenProject={(item) => navigate(`/projects/${item.id}`)}
      onDeleteProject={handleDeleteProject}
    />
  );

  return (
    <ProjectsLayout
      isSidebarOpen={isSidebarOpen}
      onCloseSidebar={() => setIsSidebarOpen(false)}
      onOpenSidebar={() => setIsSidebarOpen(true)}
      onToggleSidebar={() => setIsSidebarOpen((open) => !open)}
      conversations={conversations}
      isSearching={isSearching}
      searchValue={searchValue}
      isLoadingConversations={isLoadingConversations}
      onNewChat={handleNewChat}
      onToggleSearch={() => {
        setIsSearching((current) => !current);
        setSearchValue("");
      }}
      onSearchChange={setSearchValue}
      onSelectConversation={handleSelectConversation}
      onRenameConversation={handleRenameConversation}
      onDeleteConversation={handleDeleteConversation}
    >
      {mainContent}
      <ProjectDialogs
        isCreateProjectOpen={isCreateProjectOpen}
        isCreatingProject={isCreatingProject}
        newProjectName={newProjectName}
        error={error}
        onCreateProject={handleCreateBlankProject}
        onNameChange={setNewProjectName}
        onCloseCreate={() => setIsCreateProjectOpen(false)}
        isFilesDialogOpen={isFilesDialogOpen}
        project={activeProject}
        fileCount={fileCount}
        onCloseFiles={() => setIsFilesDialogOpen(false)}
      />
    </ProjectsLayout>
  );
}

export default ProjectsPage;
