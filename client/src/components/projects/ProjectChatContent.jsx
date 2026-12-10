import {
  Code,
  Info,
  Lightbulb,
  LoaderCircle,
  Sparkles,
} from "lucide-react";
import {
  ChatInput,
  ChatMessages,
  MessageMinimap,
} from "../chatCards/index.js";

const SUGGESTION_PROMPTS = [
  {
    icon: Code,
    label: "Project overview",
    prompt:
      "Give me a high-level overview of this project: its purpose, main folders, and how the pieces fit together.",
  },
  {
    icon: Sparkles,
    label: "Explain a file",
    prompt:
      "Pick the most important file in this project and explain how it works.",
  },
  {
    icon: Lightbulb,
    label: "Plan a feature",
    prompt:
      "I want to add a new feature. Which files would I need to change and what is the safest approach?",
  },
  {
    icon: Info,
    label: "Find issues",
    prompt:
      "Review this codebase for bugs, security problems, and code that could be simplified.",
  },
];

const EMPTY_PROJECT_PROMPTS = [
  {
    icon: Lightbulb,
    label: "Plan an app",
    prompt:
      "Help me plan a new application. Ask me the key questions first, then suggest an architecture and implementation steps.",
  },
  {
    icon: Code,
    label: "Start coding",
    prompt:
      "I want to build a new application. Help me define the first feature and provide a practical starter implementation.",
  },
];

const IMAGE_ACCEPT =
  "image/jpeg,image/png,image/webp,image/gif,image/bmp,.jpg,.jpeg,.png,.webp,.gif,.bmp";

function ProjectChatContent({
  isLoading,
  project,
  projectLoadError,
  fileCount,
  messages,
  chatScrollRef,
  isSending,
  pendingAssistantId,
  error,
  composerKey,
  onSend,
  validateImage,
  onBackToProjects,
}) {
  if (isLoading) {
    return (
      <div className="flex min-h-0 flex-1 items-center justify-center gap-2 text-[13px] text-[#888] dark:text-neutral-400">
        <LoaderCircle aria-hidden="true" className="h-4 w-4 animate-spin" />
        Loading project...
      </div>
    );
  }

  if (!project) {
    return (
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 px-4 pb-16 text-center">
        <p
          role="alert"
          className="max-w-md text-[15px] text-red-600 dark:text-red-400"
        >
          {projectLoadError || "This project could not be found."}
        </p>
        <button
          type="button"
          onClick={onBackToProjects}
          className="inline-flex h-10 items-center rounded-full bg-neutral-900 px-5 text-[14px] font-medium text-white transition hover:opacity-90 dark:bg-white dark:text-black"
        >
          Back to projects
        </button>
      </div>
    );
  }

  const composer = (
    <ChatInput
      key={composerKey}
      onSend={onSend}
      isSending={isSending}
      error={error}
      maxLength={5000}
      placeholder={
        fileCount === 0
          ? "Describe what you want to build… (paste an image with Ctrl+V)"
          : "Ask about this codebase… (paste an image with Ctrl+V)"
      }
      accept={IMAGE_ACCEPT}
      validateFile={validateImage}
      attachLabel="Attach a screenshot"
      allowImagePaste
      maxAttachments={5}
      disabled={!project}
    />
  );

  if (messages.length > 0) {
    return (
      <>
        <ChatMessages
          ref={chatScrollRef}
          messages={messages}
          isSending={isSending}
          pendingAssistantId={pendingAssistantId}
        />
        <MessageMinimap messages={messages} scrollContainer={chatScrollRef} />
        {composer}
      </>
    );
  }

  const suggestions = fileCount ? SUGGESTION_PROMPTS : EMPTY_PROJECT_PROMPTS;
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-4 pb-10">
      <h1 className="mb-3 max-w-full break-words text-center text-[28px] font-semibold tracking-tight text-[#0d0d0d] sm:text-[34px] dark:text-white">
        {fileCount ? `Ask about ${project.name}` : `Let’s start ${project.name}`}
      </h1>
      {fileCount === 0 && (
        <p className="mb-6 max-w-xl text-center text-[14px] leading-6 text-neutral-500 dark:text-neutral-400">
          This project is ready for a fresh start. Describe your idea, ask for a
          plan, or paste a screenshot with Ctrl+V.
        </p>
      )}
      <div className="w-full max-w-[760px]">
        {composer}
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
          {suggestions.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => onSend(item.prompt)}
              disabled={isSending}
              className="inline-flex items-center gap-2 rounded-full border border-neutral-200/90 bg-white/80 px-3.5 py-1.5 text-[12.5px] font-medium text-neutral-600 shadow-2xs transition hover:border-neutral-300 hover:bg-neutral-50 hover:text-neutral-900 disabled:opacity-50 dark:border-neutral-800 dark:bg-[#181818] dark:text-neutral-300 dark:hover:border-neutral-700 dark:hover:bg-[#212121] dark:hover:text-white"
            >
              <item.icon className="h-3.5 w-3.5 text-neutral-400 dark:text-neutral-500" />
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export default ProjectChatContent;
