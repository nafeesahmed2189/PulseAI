import { forwardRef, useEffect, useRef, useState } from "react";
import {
  BookOpenText,
  Check,
  ChevronDown,
  Clipboard,
  LoaderCircle,
  MessageSquareText,
} from "lucide-react";
import ChatCard from "./chatCard.jsx";
import ChatEmptyState from "./chatEmptyState.jsx";

const ChatMessages = forwardRef(function ChatMessages(
  {
    title = "",
    messages = [],
    isLoading = false,
    isSending = false,
    pendingAssistantId = null,
    onSelectPrompt,
    onAskSelection,
    className = "",
  },
  scrollRef,
) {
  const messageEndRef = useRef(null);
  const shouldFollowMessagesRef = useRef(true);
  const [isAtBottom, setIsAtBottom] = useState(true);
  const [selectionAction, setSelectionAction] = useState(null);
  const [copyError, setCopyError] = useState("");

  function showSelectionAction() {
    if (!onAskSelection || typeof window === "undefined") return;

    const selection = window.getSelection();
    const selectedText = selection?.toString().trim();
    if (!selection || !selectedText || selection.isCollapsed) {
      setSelectionAction(null);
      return;
    }

    const range = selection.getRangeAt(0);
    const anchorArticle = selection.anchorNode?.parentElement?.closest(
      '[aria-label="Assistant response"]',
    );
    const focusArticle = selection.focusNode?.parentElement?.closest(
      '[aria-label="Assistant response"]',
    );
    const messageElement = anchorArticle?.closest("[data-message-id]");
    if (
      !anchorArticle ||
      anchorArticle !== focusArticle ||
      messageElement?.dataset.messageId === String(pendingAssistantId)
    ) {
      setSelectionAction(null);
      return;
    }

    const bounds = range.getBoundingClientRect();
    const popupWidth = Math.min(290, window.innerWidth - 16);
    const left = Math.min(
      Math.max(8, bounds.left + bounds.width / 2 - popupWidth / 2),
      window.innerWidth - popupWidth - 8,
    );
    const top =
      bounds.top > 56
        ? bounds.top - 48
        : Math.min(bounds.bottom + 8, window.innerHeight - 48);

    setSelectionAction({
      text: selectedText,
      messageId: messageElement?.dataset.messageId,
      range: range.cloneRange(),
      copied: false,
      top: Math.max(8, top),
      left,
    });
    setCopyError("");
  }

  async function copySelection() {
    try {
      await navigator.clipboard.writeText(selectionAction.text);
      setSelectionAction((current) =>
        current ? { ...current, copied: true } : current,
      );
      setCopyError("");
    } catch (error) {
      console.error("Could not copy selected text:", error);
      setCopyError("Could not copy selected text.");
    }
  }

  useEffect(() => {
    if (shouldFollowMessagesRef.current) {
      messageEndRef.current?.scrollIntoView({ block: "end" });
    }
  }, [messages]);

  useEffect(() => {
    const range = selectionAction?.range;
    if (!range || !window.CSS?.highlights || !window.Highlight) return;

    window.CSS.highlights.set(
      "pulsechat-selection",
      new window.Highlight(range),
    );
    return () => window.CSS.highlights.delete("pulsechat-selection");
  }, [selectionAction]);

  return (
    <div className="relative min-h-0 flex-1">
      <div
        ref={scrollRef}
        onMouseUp={showSelectionAction}
        onKeyUp={showSelectionAction}
        onScroll={(event) => {
          const element = event.currentTarget;
          setSelectionAction(null);
          const atBottom =
            element.scrollHeight - element.scrollTop - element.clientHeight <
            72;
          shouldFollowMessagesRef.current = atBottom;
          setIsAtBottom(atBottom);
        }}
        className={`chat-scroll h-full overflow-y-auto px-4 pb-3 sm:px-8 ${className || "pt-4"}`}
      >
        {isLoading ? (
          <div className="flex h-full items-center justify-center text-[13px] text-[#888] dark:text-neutral-400">
            <LoaderCircle
              aria-hidden="true"
              className="mr-2 h-4 w-4 animate-spin"
            />
            Loading conversation...
          </div>
        ) : messages.length === 0 ? (
          <ChatEmptyState onSelectPrompt={onSelectPrompt} />
        ) : (
          <div className="mx-auto flex w-full max-w-[760px] flex-col gap-6">
            {messages.map((message) => (
              <div key={message.id} data-message-id={message.id}>
                <ChatCard
                  message={message}
                  isPending={isSending && message.id === pendingAssistantId}
                />
              </div>
            ))}
            <div ref={messageEndRef} />
          </div>
        )}
      </div>
      {messages.length > 0 && !isAtBottom && (
        <button
          type="button"
          onClick={() => {
            shouldFollowMessagesRef.current = true;
            scrollRef.current?.scrollTo({
              top: scrollRef.current.scrollHeight,
              behavior: "smooth",
            });
          }}
          className="absolute bottom-4 left-1/2 z-20 grid h-10 w-10 -translate-x-1/2 place-items-center rounded-full border border-neutral-200 bg-white text-neutral-700 shadow-md transition hover:bg-neutral-50 dark:border-neutral-700 dark:bg-[#2a2a2a] dark:text-neutral-200 dark:hover:bg-[#333]"
          aria-label="Scroll to latest message"
          title="Scroll to latest message"
        >
          <ChevronDown aria-hidden="true" className="h-5 w-5" />
        </button>
      )}
      {selectionAction && (
        <div
          className="fixed z-50 flex h-10 items-center rounded-xl border border-neutral-200 bg-white px-1 text-[13px] font-medium text-neutral-800 shadow-lg dark:border-neutral-700 dark:bg-[#303030] dark:text-neutral-100"
          style={{ top: selectionAction.top, left: selectionAction.left }}
        >
          <button
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={copySelection}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 transition hover:bg-neutral-100 dark:hover:bg-[#3a3a3a]"
            aria-label={selectionAction.copied ? "Copied selected text" : "Copy selected text"}
            title={copyError || (selectionAction.copied ? "Copied!" : "Copy")}
          >
            {selectionAction.copied ? (
              <Check aria-hidden="true" className="h-4 w-4 text-emerald-500" />
            ) : (
              <Clipboard aria-hidden="true" className="h-4 w-4" />
            )}
            <span>Copy</span>
          </button>
          <span aria-hidden="true" className="h-5 w-px bg-neutral-200 dark:bg-neutral-700" />
          <button
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              onAskSelection?.({
                text: selectionAction.text,
                messageId: selectionAction.messageId,
              });
              setSelectionAction(null);
            }}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 transition hover:bg-neutral-100 dark:hover:bg-[#3a3a3a]"
          >
            <MessageSquareText aria-hidden="true" className="h-4 w-4" />
            <span>Ask PulseAI</span>
          </button>
          <span aria-hidden="true" className="h-5 w-px bg-neutral-200 dark:bg-neutral-700" />
          <button
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              onAskSelection?.({
                text: selectionAction.text,
                messageId: selectionAction.messageId,
                initialQuestion: "Explain the selected text in clear, simple terms.",
                initialRequestId: Date.now(),
              });
              setSelectionAction(null);
            }}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 transition hover:bg-neutral-100 dark:hover:bg-[#3a3a3a]"
          >
            <BookOpenText aria-hidden="true" className="h-4 w-4" />
            <span>Explain</span>
          </button>
          <span className="sr-only" aria-live="polite">{copyError}</span>
        </div>
      )}
    </div>
  );
});

export default ChatMessages;
