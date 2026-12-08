import { useCallback, useEffect, useRef, useState } from "react";
import { Check, LoaderCircle, Save, Sparkles, X } from "lucide-react";
import ChatCard from "./chatCard.jsx";
import ChatInput from "./chatInput.jsx";

function SelectionFollowupPanel({
  selectedText,
  initialQuestion,
  initialRequestId,
  isAuthenticated,
  model,
  onModelChange,
  width,
  onResize,
  onClose,
  onSend,
  onSave,
}) {
  const [messages, setMessages] = useState([]);
  const [error, setError] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [isSavingResponse, setIsSavingResponse] = useState(false);
  const [pendingAssistantId, setPendingAssistantId] = useState(null);
  const messageEndRef = useRef(null);
  const resizeStartRef = useRef(null);
  const handledInitialRequestRef = useRef(null);

  function resizePanel(event) {
    const resizeStart = resizeStartRef.current;
    if (!resizeStart) return;

    const maxWidth = Math.max(320, Math.min(720, window.innerWidth * 0.65));
    const nextWidth = Math.min(
      maxWidth,
      Math.max(320, resizeStart.width + resizeStart.x - event.clientX),
    );
    onResize(nextWidth);
  }

  useEffect(() => {
    messageEndRef.current?.scrollIntoView({ block: "end" });
  }, [messages]);

  const handleSubmit = useCallback(
    async (question) => {
      question = question.trim();
      if (!question || isSending) return;

      const timestamp = Date.now();
      const userMessageId = `selection-user-${timestamp}`;
      const assistantMessageId = `selection-assistant-${timestamp}`;
      const history = messages
        .filter(
          (message) =>
            ["user", "assistant"].includes(message.role) &&
            typeof message.content === "string" &&
            message.content.trim(),
        )
        .slice(-12)
        .map(({ role, content }) => ({ role, content }));

      setError("");
      setIsSending(true);
      setPendingAssistantId(assistantMessageId);
      setMessages((current) => [
        ...current,
        { id: userMessageId, role: "user", content: question },
        { id: assistantMessageId, role: "assistant", content: "" },
      ]);

      try {
        const result = await onSend({
          selectedText,
          question,
          history,
          model,
          onText: (text) => {
            setMessages((current) =>
              current.map((message) =>
                message.id === assistantMessageId
                  ? { ...message, content: (message.content || "") + text }
                  : message,
              ),
            );
          },
        });

        setMessages((current) =>
          current.map((message) =>
            message.id === assistantMessageId
              ? {
                  ...message,
                  content: result.text || message.content,
                  model: result.model || model,
                  requestedModel: model,
                  thoughtTimeMs: result.thoughtTimeMs,
                  completed: true,
                }
              : message,
          ),
        );
      } catch (requestError) {
        setError(
          requestError.response?.data?.error ||
            requestError.message ||
            "Could not answer this follow-up.",
        );
        setMessages((current) =>
          current.filter(
            (message) =>
              message.id !== assistantMessageId || Boolean(message.content),
          ),
        );
      } finally {
        setIsSending(false);
        setPendingAssistantId(null);
      }
    },
    [isSending, messages, model, onSend, selectedText],
  );

  useEffect(() => {
    if (
      !initialQuestion ||
      initialRequestId == null ||
      handledInitialRequestRef.current === initialRequestId
    ) {
      return;
    }

    handledInitialRequestRef.current = initialRequestId;
    void handleSubmit(initialQuestion);
  }, [handleSubmit, initialQuestion, initialRequestId]);

  async function handleSaveResponse() {
    if (!isAuthenticated || isSavingResponse) return;

    const unsavedExchanges = [];
    for (let index = 0; index < messages.length - 1; index += 1) {
      const question = messages[index];
      const answer = messages[index + 1];
      if (
        question.role === "user" &&
        answer.role === "assistant" &&
        answer.completed &&
        answer.content?.trim() &&
        !answer.saved
      ) {
        unsavedExchanges.push({
          question: question.content,
          answer: answer.content,
          model: answer.model || model,
          requestedModel: answer.requestedModel || model,
          thoughtTimeMs: answer.thoughtTimeMs ?? null,
          answerId: answer.id,
        });
        index += 1;
      }
    }

    if (unsavedExchanges.length === 0) return;

    setError("");
    setIsSavingResponse(true);
    try {
      for (const exchange of unsavedExchanges) {
        const { answerId, ...payload } = exchange;
        await onSave(payload);
        setMessages((current) =>
          current.map((message) =>
            message.id === answerId ? { ...message, saved: true } : message,
          ),
        );
      }
    } catch (requestError) {
      setError(
        requestError.response?.data?.error ||
          requestError.message ||
          "Could not save the response.",
      );
    } finally {
      setIsSavingResponse(false);
    }
  }

  const hasUnsavedResponse = messages.some(
    (message) =>
      message.role === "assistant" &&
      message.completed &&
      message.content &&
      !message.saved,
  );
  const hasSavedResponse = messages.some(
    (message) => message.role === "assistant" && message.saved,
  );

  return (
    <aside
      className="absolute inset-y-0 right-0 z-30 flex w-full flex-col border-l border-neutral-200 bg-white shadow-2xl dark:border-neutral-800 dark:bg-black md:w-[var(--selection-panel-width)]"
      style={{ "--selection-panel-width": `${width}px` }}
      aria-label="Ask about selected text"
    >
      <div
        role="separator"
        aria-label="Resize selected text chat"
        aria-orientation="vertical"
        aria-valuemin={320}
        aria-valuemax={Math.max(
          320,
          Math.min(720, Math.round(window.innerWidth * 0.65)),
        )}
        aria-valuenow={width}
        aria-valuetext={`${width} pixels`}
        tabIndex={0}
        title="Drag to resize; use the left and right arrow keys"
        className="absolute inset-y-0 left-0 z-10 hidden w-2 -translate-x-1/2 cursor-col-resize touch-none items-center justify-center bg-transparent outline-none after:h-full after:w-px after:bg-neutral-300 hover:after:w-[3px] hover:after:bg-violet-500 focus-visible:after:w-[3px] focus-visible:after:bg-violet-500 dark:after:bg-neutral-700 md:flex"
        onPointerDown={(event) => {
          event.preventDefault();
          event.currentTarget.setPointerCapture(event.pointerId);
          resizeStartRef.current = {
            x: event.clientX,
            width,
          };
        }}
        onPointerMove={resizePanel}
        onPointerUp={() => {
          resizeStartRef.current = null;
        }}
        onPointerCancel={() => {
          resizeStartRef.current = null;
        }}
        onKeyDown={(event) => {
          if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
          event.preventDefault();
          const direction = event.key === "ArrowLeft" ? 1 : -1;
          const maxWidth = Math.max(
            320,
            Math.min(720, window.innerWidth * 0.65),
          );
          onResize(Math.min(maxWidth, Math.max(320, width + direction * 24)));
        }}
      />
      <header className="flex h-[68px] shrink-0 items-center justify-between border-b border-neutral-200 px-4 dark:border-neutral-800">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-violet-100 text-violet-700 dark:bg-violet-400/15 dark:text-violet-300">
            <Sparkles aria-hidden="true" className="h-[18px] w-[18px]" />
          </span>
          <div className="min-w-0">
            <h2 className="truncate text-[15px] font-semibold text-neutral-900 dark:text-white">
              Ask Pulse AI
            </h2>
            <p className="text-[12px] text-neutral-500 dark:text-neutral-400">
              Follow up on an answer
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={handleSaveResponse}
            disabled={
              !isAuthenticated ||
              !hasUnsavedResponse ||
              isSending ||
              isSavingResponse
            }
            className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-[12px] font-medium text-neutral-600 transition hover:bg-neutral-100 hover:text-neutral-900 disabled:cursor-not-allowed disabled:opacity-50 dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-white"
            aria-label={
              hasSavedResponse && !hasUnsavedResponse
                ? "Response saved"
                : "Save response"
            }
            title={
              !isAuthenticated
                ? "Sign in to save responses"
                : "Save completed responses to this chat"
            }
          >
            {isSavingResponse ? (
              <LoaderCircle
                aria-hidden="true"
                className="h-4 w-4 animate-spin"
              />
            ) : hasSavedResponse && !hasUnsavedResponse ? (
              <Check aria-hidden="true" className="h-4 w-4" />
            ) : (
              <Save aria-hidden="true" className="h-4 w-4" />
            )}
            <span>
              {hasSavedResponse && !hasUnsavedResponse
                ? "Saved"
                : "Save response"}
            </span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-neutral-500 transition hover:bg-neutral-100 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-white"
            aria-label="Close selected text chat"
            title="Close"
          >
            <X aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>
      </header>

      <div className="chat-scroll min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
        {messages.length === 0 ? (
          <p className="mt-4 text-center text-[13px] leading-relaxed text-neutral-500 dark:text-neutral-400">
            Ask a question about this passage. The selected text will be included
            as context.
          </p>
        ) : (
          <div className="flex flex-col gap-5">
            {messages.map((message) => (
              <ChatCard
                key={message.id}
                message={message}
                isPending={
                  isSending && message.id === pendingAssistantId
                }
              />
            ))}
            <div ref={messageEndRef} />
          </div>
        )}
      </div>

      <ChatInput
        onSend={handleSubmit}
        model={model}
        onModelChange={onModelChange}
        isSending={isSending}
        error={error}
        allowAttachments={false}
        inputId="selection-chat-prompt-textarea"
        showModelSelector={false}
        showVoiceInput={false}
        placeholder="Ask PulseAI"
        maxLength={4000}
      />
    </aside>
  );
}

export default SelectionFollowupPanel;
