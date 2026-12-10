import {
  ChevronDown,
  FolderCode,
  Info,
  LoaderCircle,
  Trash2,
  X,
} from "lucide-react";
import { ModelSelector } from "../chatCards/index.js";

function ProjectHeader({
  project,
  projectLoadError,
  fileCount,
  model,
  modelOptions,
  onModelChange,
  isSidebarOpen,
  menuRef,
  isMenuOpen,
  onToggleMenu,
  onViewFiles,
  onDeleteProject,
  isDeleting,
  onClose,
}) {
  return (
    <header className="relative z-20 flex h-[68px] shrink-0 items-center justify-between gap-3 bg-transparent px-4">
      <div
        className={`flex min-w-0 items-center gap-2 ${
          !isSidebarOpen ? "ml-12" : ""
        }`}
      >
        <div className="-translate-y-1">
          <ModelSelector
            model={model}
            onModelChange={onModelChange}
            options={modelOptions}
          />
        </div>
        <div className="relative min-w-0" ref={menuRef}>
          <button
            type="button"
            onClick={onToggleMenu}
            disabled={!project}
            aria-expanded={isMenuOpen}
            className="flex h-11 max-w-[min(42vw,320px)] items-center gap-2.5 rounded-full bg-neutral-100 px-4 text-left text-[14px] font-medium text-neutral-800 transition hover:bg-neutral-200 disabled:opacity-60 dark:bg-[#303030] dark:text-neutral-100 dark:hover:bg-[#393939]"
          >
            <FolderCode className="h-[18px] w-[18px] shrink-0 text-neutral-500 dark:text-neutral-400" />
            <span className="truncate">
              {project?.name ||
                (projectLoadError ? "Project unavailable" : "Loading project…")}
            </span>
            <ChevronDown className="h-4 w-4 shrink-0 text-neutral-500" />
          </button>
          {isMenuOpen && project && (
            <div className="absolute top-[calc(100%+8px)] left-0 z-50 w-[min(360px,calc(100vw-32px))] rounded-2xl border border-neutral-200 bg-white p-3 text-left shadow-2xl dark:border-neutral-700 dark:bg-[#303030]">
              <div className="flex min-w-0 items-start gap-3 px-2 py-2">
                <FolderCode className="mt-0.5 h-5 w-5 shrink-0 text-neutral-500" />
                <div className="flex min-w-0 flex-col">
                  <strong className="truncate text-[14px] font-semibold text-neutral-900 dark:text-white">
                    {project.name}
                  </strong>
                  <span className="text-[13px] text-neutral-500 dark:text-neutral-400">
                    {fileCount} {fileCount === 1 ? "file" : "files"} in context
                  </span>
                </div>
              </div>
              <div className="my-2 border-t border-neutral-200 dark:border-neutral-600" />
              <button
                type="button"
                onClick={onViewFiles}
                className="flex min-h-10 w-full items-center gap-3 rounded-lg px-2 text-left text-[14px] text-neutral-800 hover:bg-neutral-100 dark:text-neutral-100 dark:hover:bg-white/10"
              >
                <Info className="h-5 w-5 text-neutral-500" />
                View files
              </button>
              <button
                type="button"
                onClick={() => onDeleteProject(project)}
                className="flex min-h-10 w-full items-center gap-3 rounded-lg px-2 text-left text-[14px] text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
              >
                <Trash2 className="h-5 w-5" />
                Delete project
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {isDeleting && (
          <LoaderCircle className="h-5 w-5 animate-spin text-neutral-500" />
        )}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close project"
          title="Close"
          className="grid h-10 w-10 place-items-center rounded-full bg-neutral-100 text-neutral-700 transition hover:bg-neutral-200 dark:bg-[#303030] dark:text-neutral-200 dark:hover:bg-[#393939]"
        >
          <X className="h-5 w-5" />
        </button>
      </div>
    </header>
  );
}

export default ProjectHeader;
