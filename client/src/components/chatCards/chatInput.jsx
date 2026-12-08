import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  ArrowUp,
  Check,
  ChevronDown,
  FileText,
  LoaderCircle,
  Paperclip,
  X,
} from "lucide-react";

const models = [
  { id: "groq", name: "GPT-oss-120b" },
  { id: "glm", name: "Dots 3 Note Preview" },
  { id: "nemotron", name: "Nemotron 3.5 Super VL" },
  { id: "leanstral", name: "Leanstral 1.5" },
];

export function ModelSelector({
  model = "groq",
  onModelChange,
  align = "left",
}) {
  const [isModelMenuOpen, setIsModelMenuOpen] = useState(false);
  const modelMenuRef = useRef(null);
  const modelButtonRef = useRef(null);
  const selectedModel =
    models.find((option) => option.id === model) || models[0];

  useEffect(() => {
    if (!isModelMenuOpen) return undefined;

    const closeOnOutsideClick = (event) => {
      if (!modelMenuRef.current?.contains(event.target)) {
        setIsModelMenuOpen(false);
      }
    };
    const closeOnEscape = (event) => {
      if (event.key === "Escape") {
        setIsModelMenuOpen(false);
        modelButtonRef.current?.focus();
      }
    };

    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [isModelMenuOpen]);

  return (
    <div className="relative shrink-0" ref={modelMenuRef}>
      <button
        ref={modelButtonRef}
        type="button"
        onClick={() => setIsModelMenuOpen((open) => !open)}
        aria-label={`Select model, currently ${selectedModel.name}`}
        aria-expanded={isModelMenuOpen}
        aria-controls="chat-model-menu"
        className="inline-flex h-8 w-fit max-w-[min(70vw,280px)] cursor-pointer items-center gap-1.5 rounded-lg px-2 text-left text-[14px] font-semibold text-neutral-900 transition hover:bg-black/5 focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-0 focus-visible:outline-neutral-400 dark:text-neutral-100 dark:hover:bg-white/10"
      >
        <span className="truncate">{selectedModel.name}</span>
        <ChevronDown
          aria-hidden="true"
          className={`h-4 w-4 shrink-0 opacity-70 transition-transform ${isModelMenuOpen ? "rotate-180" : ""}`}
        />
      </button>

      {isModelMenuOpen && (
        <div
          id="chat-model-menu"
          role="group"
          aria-label="Choose an AI model"
          className={`absolute top-[calc(100%+8px)] z-50 flex max-h-[min(70vh,390px)] w-[min(360px,calc(100vw-32px))] flex-col overflow-hidden rounded-[24px] border border-neutral-200 bg-white p-3 text-left shadow-2xl shadow-black/10 dark:border-neutral-700 dark:bg-[#252525] dark:shadow-black/40 ${
            align === "right" ? "right-0" : "left-0"
          }`}
        >
          <p className="shrink-0 px-2.5 pt-1.5 pb-2 text-[14px] font-medium text-neutral-500 dark:text-neutral-400">
            Model
          </p>
          <div className="min-h-0 overflow-y-auto">
            {models.map((option) => {
              const isSelected = option.id === model;
              return (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => {
                    onModelChange?.(option.id);
                    setIsModelMenuOpen(false);
                  }}
                  className={`flex w-full cursor-pointer items-center justify-between rounded-xl px-2.5 py-2.5 text-left transition ${
                    isSelected
                      ? "text-neutral-900 dark:text-white"
                      : "text-neutral-700 hover:bg-neutral-50 dark:text-neutral-200 dark:hover:bg-white/5"
                  }`}
                >
                  <span className="min-w-0 text-[14px] font-light">
                    {option.name}
                  </span>
                  {isSelected && (
                    <Check
                      aria-hidden="true"
                      className="h-4 w-4 shrink-0 text-neutral-900 dark:text-white"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function ChatInput({
  onSend,
  isSending = false,
  error = "",
  placeholder = "Ask PulseAI",
  maxLength,
  compact = false,
  disabled = false,
  allowAttachments = true,
  inputId = "chat-prompt-textarea",
}) {
  const [draft, setDraft] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const [fileError, setFileError] = useState("");
  const textareaRef = useRef(null);
  const fileInputRef = useRef(null);
  const displayedError = fileError || error;

  const handleFileSelection = (file) => {
    setFileError("");
    setSelectedFile(null);
    if (!file) return;

    const extension = file.name.split(".").pop()?.toLowerCase();
    const expectedMimeType = {
      pdf: "application/pdf",
      docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      txt: "text/plain",
    }[extension];
    const isCompatibleTextMimeType =
      extension === "txt" &&
      ["", "text/plain", "application/octet-stream"].includes(file.type);

    if (
      !expectedMimeType ||
      (file.type && file.type !== expectedMimeType && !isCompatibleTextMimeType)
    ) {
      setFileError("Choose a valid PDF, DOCX, or TXT file.");
      return;
    }
    if (file.size === 0) {
      setFileError(
        "The selected file is empty. Choose a valid PDF, DOCX, or TXT file.",
      );
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setFileError("Files must be 10 MB or smaller.");
      return;
    }

    setSelectedFile(file);
  };

  const adjustTextareaHeight = useCallback(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    textarea.style.height = "auto";
    const sh = textarea.scrollHeight;
    const newHeight = Math.min(Math.max(sh, 26), 220);
    textarea.style.height = `${newHeight}px`;
    textarea.style.overflowY = sh > 220 ? "auto" : "hidden";
  }, []);

  useLayoutEffect(() => {
    adjustTextareaHeight();
  }, [draft, selectedFile, adjustTextareaHeight]);

  const handleSubmit = (event) => {
    event?.preventDefault?.();
    const trimmed = draft.trim();
    if (!trimmed || isSending || disabled) return;
    setDraft("");
    onSend?.(trimmed, selectedFile);
    setSelectedFile(null);
    if (textareaRef.current) {
      textareaRef.current.style.height = "26px";
      textareaRef.current.style.overflowY = "hidden";
    }
  };

  const handleKeyDown = (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      handleSubmit(event);
    }
  };

  const hasDraft = Boolean(draft.trim());
  return (
    <div className="w-full shrink-0 px-4 pb-3 sm:px-6">
      {displayedError && (
        <p
          className="mx-auto mb-2 max-w-[760px] text-center text-[13px] text-red-600 dark:text-red-400"
          role="alert"
        >
          {displayedError}
        </p>
      )}

      {/* Hidden File Input */}
      {allowAttachments && (
        <input
          ref={fileInputRef}
          type="file"
          className="sr-only"
          accept="application/pdf,.pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,.docx,text/plain,.txt"
          onChange={(event) => {
            handleFileSelection(event.target.files?.[0] || null);
            event.target.value = "";
          }}
          aria-label="Attach files"
        />
      )}

      {/* Main Prompt Card - Unified shape */}
      <form
        onSubmit={handleSubmit}
        className={`mx-auto flex w-full ${
          compact
            ? "max-w-[840px] rounded-2xl px-3 py-2 shadow-lg"
            : "max-w-[760px] rounded-2xl px-3 py-2 shadow-xs"
        } border border-neutral-300/80 bg-[#f4f4f4] transition-colors duration-150 focus-within:border-neutral-400 focus-within:shadow-md dark:border-white/10 dark:bg-[#212121] dark:focus-within:border-neutral-500`}
      >
        <label className="sr-only" htmlFor={inputId}>
          Ask PulseAI
        </label>

        <div className="flex min-w-0 flex-1 flex-col">
          {allowAttachments && selectedFile && (
            <div className="mb-1.5 flex max-w-full items-center gap-2 self-start rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-[12px] text-neutral-700 dark:border-neutral-700 dark:bg-[#252525] dark:text-neutral-200">
              <FileText
                aria-hidden="true"
                className="h-4 w-4 shrink-0 text-neutral-500"
              />
              <span
                className="max-w-[240px] truncate"
                title={selectedFile.name}
              >
                {selectedFile.name}
              </span>
              <button
                type="button"
                onClick={() => {
                  setSelectedFile(null);
                  setFileError("");
                }}
                className="grid h-5 w-5 cursor-pointer shrink-0 place-items-center rounded-full text-neutral-500 hover:bg-black/5 hover:text-neutral-900 dark:hover:bg-white/10 dark:hover:text-white"
                aria-label={`Remove ${selectedFile.name}`}
                title="Remove file"
              >
                <X aria-hidden="true" className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <div className="flex min-w-0 items-end gap-2">
            {allowAttachments && (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-full text-neutral-600 transition hover:bg-black/5 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-white/10 dark:hover:text-white"
                title="Attach files"
                aria-label="Attach files"
              >
                <Paperclip className="h-5 w-5" />
              </button>
            )}

            <textarea
              ref={textareaRef}
              id={inputId}
              value={draft}
              onChange={(event) => {
                setDraft(event.target.value);
                adjustTextareaHeight();
              }}
              onKeyDown={handleKeyDown}
              placeholder={placeholder}
              maxLength={maxLength}
              disabled={isSending || disabled}
              rows={1}
              className={`min-h-[26px] min-w-0 flex-1 resize-none bg-transparent leading-relaxed text-[#0d0d0d] outline-none placeholder:text-neutral-400 dark:text-[#ececec] dark:placeholder:text-neutral-500 ${
                compact ? "text-[16px]" : "text-[15px]"
              }`}
            />

            <button
              type="submit"
              disabled={!hasDraft || isSending || disabled}
              aria-label="Send message"
              title="Send message"
              className={`grid h-8 w-8 shrink-0 place-items-center rounded-full transition-all ${
                hasDraft && !isSending && !disabled
                  ? "cursor-pointer bg-neutral-900 text-white hover:opacity-90 dark:bg-white dark:text-black"
                  : "cursor-not-allowed bg-neutral-200 text-neutral-400 dark:bg-[#383838] dark:text-neutral-500"
              }`}
            >
              {isSending ? (
                <LoaderCircle className="h-4 w-4 animate-spin" />
              ) : (
                <ArrowUp className="h-4 w-4 stroke-[2.5]" />
              )}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

export default ChatInput;
