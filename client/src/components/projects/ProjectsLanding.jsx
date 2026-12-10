import {
  FileArchive,
  FolderCode,
  LoaderCircle,
  Plus,
  Trash2,
  X,
} from "lucide-react";

function formatDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function ProjectsLanding({
  projects,
  projectsError,
  listError,
  isLoadingList,
  importState,
  isImporting,
  zipInputRef,
  folderInputRef,
  deletingId,
  onCreateProject,
  onImportZip,
  onImportFolder,
  onImportFile,
  onImportFolderFiles,
  onDismissImport,
  onRetry,
  onOpenProject,
  onDeleteProject,
}) {
  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-12 pt-16 sm:px-8 sm:pt-12">
      <div className="mx-auto w-full max-w-[760px] text-left">
        <div className="flex items-center justify-between gap-3">
          <h1 className="m-0 text-[28px] font-semibold tracking-tight text-[#0d0d0d] dark:text-white">
            Projects
          </h1>
          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={onCreateProject}
              className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full bg-neutral-900 px-4 text-[14px] font-medium text-white transition hover:opacity-90 dark:bg-white dark:text-black"
            >
              <Plus className="h-4 w-4" />
              Start blank
            </button>
            <button
              type="button"
              onClick={onImportZip}
              disabled={isImporting}
              className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full border border-neutral-300 px-4 text-[14px] font-medium text-neutral-800 transition hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-neutral-700 dark:text-neutral-100 dark:hover:bg-neutral-900"
            >
              <FileArchive className="h-4 w-4" />
              Import ZIP
            </button>
            <button
              type="button"
              onClick={onImportFolder}
              disabled={isImporting}
              className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full border border-neutral-300 px-4 text-[14px] font-medium text-neutral-800 transition hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-neutral-700 dark:text-neutral-100 dark:hover:bg-neutral-900"
            >
              <FolderCode className="h-4 w-4" />
              Import folder
            </button>
          </div>
        </div>
        <p className="mt-2 text-[14px] leading-6 text-neutral-500 dark:text-neutral-400">
          Import a codebase as a ZIP, then ask questions about it, get files
          explained, or plan your next feature. Source files and screenshots are
          sent to the selected AI model when you ask a question; project files
          are never changed.
        </p>

        <input
          ref={zipInputRef}
          type="file"
          accept=".zip,application/zip"
          className="sr-only"
          aria-label="Import codebase ZIP"
          onChange={(event) => onImportFile(event.target.files?.[0])}
        />
        <input
          ref={folderInputRef}
          type="file"
          className="sr-only"
          aria-label="Import project folder"
          webkitdirectory=""
          directory=""
          multiple
          onChange={(event) => onImportFolderFiles(event.target.files)}
        />

        {listError && (
          <div
            role="alert"
            className="mt-5 flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[14px] text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300"
          >
            <span>{listError}</span>
            {projectsError && (
              <button
                type="button"
                onClick={onRetry}
                className="shrink-0 rounded-lg px-2.5 py-1 text-[13px] font-medium hover:bg-red-100 dark:hover:bg-red-500/10"
              >
                Retry
              </button>
            )}
          </div>
        )}

        {importState && (
          <div
            role="status"
            className={`mt-5 flex items-center gap-3 rounded-[22px] border px-4 py-3.5 text-left shadow-sm ${
              importState.status === "error"
                ? "border-red-200 bg-red-50 dark:border-red-900/60 dark:bg-red-950/30"
                : "border-neutral-200 bg-white dark:border-neutral-700 dark:bg-[#2a2a2d]"
            }`}
          >
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-neutral-100 text-neutral-600 dark:bg-neutral-700 dark:text-neutral-200">
              {importState.status === "uploading" ? (
                <LoaderCircle className="h-5 w-5 animate-spin" />
              ) : (
                <FileArchive className="h-5 w-5" />
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[14px] font-semibold text-neutral-900 dark:text-neutral-100">
                {importState.fileName}
              </span>
              <span
                className={`mt-0.5 block text-[12px] ${
                  importState.status === "error"
                    ? "text-red-600 dark:text-red-400"
                    : "text-neutral-500 dark:text-neutral-400"
                }`}
              >
                {importState.status === "error"
                  ? importState.message
                  : importState.progress >= 100
                    ? "Upload complete. Scanning files…"
                    : `Uploading ${importState.progress}%`}
              </span>
              {importState.status === "uploading" && (
                <span className="mt-2 block h-1 overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-600">
                  <span
                    className="block h-full rounded-full bg-blue-500 transition-[width] duration-150"
                    style={{ width: `${importState.progress}%` }}
                  />
                </span>
              )}
            </span>
            {importState.status === "error" && (
              <button
                type="button"
                onClick={onDismissImport}
                aria-label="Dismiss"
                className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-neutral-500 hover:bg-black/5 dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        )}

        <div className="mt-6" aria-live="polite">
          {isLoadingList ? (
            <div className="space-y-2">
              <div className="h-[68px] animate-pulse rounded-2xl bg-black/5 dark:bg-white/5" />
              <div className="h-[68px] w-11/12 animate-pulse rounded-2xl bg-black/5 dark:bg-white/5" />
            </div>
          ) : projects?.length ? (
            <ul className="space-y-2">
              {projects.map((item) => (
                <li
                  key={item.id}
                  className="group flex items-center gap-1 rounded-2xl border border-neutral-200 bg-white pr-2 transition hover:bg-neutral-50 dark:border-white/10 dark:bg-[#171717] dark:hover:bg-[#212121]"
                >
                  <button
                    type="button"
                    onClick={() => onOpenProject(item)}
                    className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl px-4 py-3.5 text-left"
                  >
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300">
                      <FolderCode className="h-5 w-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span
                        className="block truncate text-[15px] font-medium text-[#0d0d0d] dark:text-white"
                        title={item.name}
                      >
                        {item.name}
                      </span>
                      <span className="mt-0.5 block text-[12.5px] text-neutral-500 dark:text-neutral-400">
                        {item.fileCount} {item.fileCount === 1 ? "file" : "files"}
                        {formatDate(item.updatedAt)
                          ? ` · Updated ${formatDate(item.updatedAt)}`
                          : ""}
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteProject(item)}
                    disabled={deletingId === item.id}
                    aria-label={`Delete ${item.name}`}
                    title="Delete project"
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-neutral-500 transition hover:bg-black/5 hover:text-red-600 disabled:opacity-40 dark:text-neutral-400 dark:hover:bg-white/10 dark:hover:text-red-400"
                  >
                    {deletingId === item.id ? (
                      <LoaderCircle className="h-4 w-4 animate-spin" />
                    ) : (
                      <Trash2 className="h-4 w-4" />
                    )}
                  </button>
                </li>
              ))}
            </ul>
          ) : projects ? (
            <div className="flex flex-col items-center rounded-2xl border border-dashed border-neutral-300 px-6 py-14 text-center dark:border-neutral-700">
              <span className="mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300">
                <FolderCode className="h-6 w-6" />
              </span>
              <h2 className="m-0 text-[17px] font-semibold text-[#0d0d0d] dark:text-white">
                No projects yet
              </h2>
              <p className="mt-1.5 max-w-sm text-[14px] leading-6 text-neutral-500 dark:text-neutral-400">
                Start with an empty workspace, or bring in a ZIP or local source
                folder.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={onCreateProject}
                  className="inline-flex h-10 items-center gap-2 rounded-full bg-neutral-900 px-4 text-[14px] font-medium text-white transition hover:opacity-90 dark:bg-white dark:text-black"
                >
                  <Plus className="h-4 w-4" />
                  Start blank
                </button>
                <button
                  type="button"
                  onClick={onImportZip}
                  disabled={isImporting}
                  className="inline-flex h-10 items-center gap-2 rounded-full border border-neutral-300 px-4 text-[14px] font-medium text-[#0d0d0d] transition hover:bg-neutral-50 disabled:opacity-50 dark:border-neutral-600 dark:text-white dark:hover:bg-neutral-800"
                >
                  <FileArchive className="h-4 w-4" />
                  Import ZIP
                </button>
                <button
                  type="button"
                  onClick={onImportFolder}
                  disabled={isImporting}
                  className="inline-flex h-10 items-center gap-2 rounded-full border border-neutral-300 px-4 text-[14px] font-medium text-[#0d0d0d] transition hover:bg-neutral-50 disabled:opacity-50 dark:border-neutral-600 dark:text-white dark:hover:bg-neutral-800"
                >
                  <FolderCode className="h-4 w-4" />
                  Import folder
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export default ProjectsLanding;
