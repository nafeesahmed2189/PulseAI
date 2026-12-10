import { LoaderCircle, X } from "lucide-react";

function ProjectDialogs({
  isCreateProjectOpen,
  isCreatingProject,
  newProjectName,
  error,
  onCreateProject,
  onNameChange,
  onCloseCreate,
  isFilesDialogOpen,
  project,
  fileCount,
  onCloseFiles,
}) {
  return (
    <>
      {isCreateProjectOpen && (
        <div
          className="fixed inset-0 z-[70] grid place-items-center bg-black/50 p-4"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !isCreatingProject) {
              onCloseCreate();
            }
          }}
        >
          <form
            onSubmit={onCreateProject}
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-project-title"
            className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-5 text-left shadow-2xl dark:border-neutral-700 dark:bg-[#252525]"
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h2
                  id="create-project-title"
                  className="m-0 text-lg font-semibold text-neutral-900 dark:text-white"
                >
                  Start a blank project
                </h2>
                <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                  No files needed. You can brainstorm, plan, and ask about
                  screenshots right away.
                </p>
              </div>
              <button
                type="button"
                onClick={onCloseCreate}
                disabled={isCreatingProject}
                aria-label="Close dialog"
                className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-neutral-500 hover:bg-neutral-100 disabled:opacity-40 dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <label
              htmlFor="new-project-name"
              className="mb-1.5 block text-[13px] font-medium text-neutral-700 dark:text-neutral-300"
            >
              Project name
            </label>
            <input
              id="new-project-name"
              autoFocus
              required
              maxLength={120}
              value={newProjectName}
              onChange={(event) => onNameChange(event.target.value)}
              placeholder="e.g. Recipe planner"
              className="h-10 w-full rounded-lg border border-neutral-300 bg-white px-3 text-sm text-neutral-900 outline-none focus:border-neutral-500 dark:border-neutral-600 dark:bg-[#1b1b1b] dark:text-white"
            />
            {error && (
              <p
                className="mt-2 text-[13px] text-red-600 dark:text-red-400"
                role="alert"
              >
                {error}
              </p>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={isCreatingProject}
                onClick={onCloseCreate}
                className="h-9 rounded-lg px-3 text-[13px] font-medium text-neutral-700 transition hover:bg-neutral-100 disabled:opacity-50 dark:text-neutral-300 dark:hover:bg-white/10"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!newProjectName.trim() || isCreatingProject}
                className="inline-flex h-9 items-center gap-2 rounded-lg bg-neutral-900 px-4 text-[13px] font-medium text-white transition hover:bg-neutral-700 disabled:opacity-50 dark:bg-white dark:text-black dark:hover:bg-neutral-200"
              >
                {isCreatingProject && (
                  <LoaderCircle className="h-4 w-4 animate-spin" />
                )}
                Create project
              </button>
            </div>
          </form>
        </div>
      )}

      {isFilesDialogOpen && project && (
        <div
          className="fixed inset-0 z-[70] grid place-items-center bg-black/50 p-4"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) onCloseFiles();
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="project-files-title"
            className="flex max-h-[80vh] w-full max-w-md flex-col rounded-2xl border border-neutral-200 bg-white p-5 text-left shadow-2xl dark:border-neutral-700 dark:bg-[#252525]"
          >
            <div className="mb-4 flex items-center justify-between">
              <h2
                id="project-files-title"
                className="m-0 text-lg font-semibold text-neutral-900 dark:text-white"
              >
                Files in context ({fileCount})
              </h2>
              <button
                type="button"
                onClick={onCloseFiles}
                aria-label="Close file list"
                className="grid h-8 w-8 place-items-center rounded-full hover:bg-neutral-100 dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ul className="min-h-0 flex-1 space-y-1 overflow-y-auto pr-1 text-[13px] text-neutral-800 dark:text-neutral-200">
              {(project.files || []).map((file) => (
                <li
                  key={file.path}
                  className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 hover:bg-neutral-100 dark:hover:bg-white/5"
                >
                  <span
                    className="truncate font-mono text-[12.5px]"
                    title={file.path}
                  >
                    {file.path}
                  </span>
                  {file.truncated && (
                    <span className="shrink-0 text-[11px] text-amber-600 dark:text-amber-400">
                      truncated
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </>
  );
}

export default ProjectDialogs;
