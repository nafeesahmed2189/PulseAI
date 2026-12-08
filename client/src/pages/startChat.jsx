import { useCallback, useEffect, useRef, useState } from "react";
import { Outlet, useLocation, useNavigate, useParams } from "react-router-dom";
import {
  deleteConversation as deleteConversationRequest,
  extractDocument,
  extractGuestDocument,
  getConversationMessages,
  listConversations,
  renameConversation as renameConversationRequest,
  saveSelectionFollowup as saveSelectionFollowupRequest,
  startGuestSelectionFollowup,
  startGuestMessage,
  startSelectionFollowup,
  startMessage,
} from "../api/conversationApi.js";
import {
  ChevronDown,
  Code,
  Download,
  FileText,
  Info,
  Lightbulb,
  LoaderCircle,
  PanelLeft,
  PanelRight,
  Sparkles,
  Table,
  X,
} from "lucide-react";
import { Link } from "react-router-dom";
import {
  ChatInput,
  ChatMessages,
  MessageMinimap,
  ModelSelector,
} from "../components/chatCards/index.js";
import SelectionFollowupPanel from "../components/chatCards/selectionFollowupPanel.jsx";
import ConversationCard from "../components/conversationCard.jsx";
import { useAuth } from "../context/useAuth.js";
import { useConversation } from "../context/useConversation.js";
import { getDocument, getDocumentFile } from "../api/documentApi.js";

const SUGGESTION_PROMPTS = [
  {
    icon: Code,
    label: "Python script",
    prompt:
      "Write a clean Python script to parse and analyze JSON data with error handling",
  },
  {
    icon: Table,
    label: "Comparison table",
    prompt:
      "Create a detailed financial comparison table for Q1 budgeting with revenue, expenses, and profit",
  },
  {
    icon: Lightbulb,
    label: "Brainstorm ideas",
    prompt:
      "Brainstorm 5 innovative full-stack project ideas with modern UI/UX",
  },
  {
    icon: Sparkles,
    label: "Explain a concept",
    prompt: "Explain how React reconciles virtual DOM in simple, clear terms",
  },
];

async function fetchConversationList() {
  const result = await listConversations();
  if (Array.isArray(result)) return result;
  return Array.isArray(result?.conversations) ? result.conversations : [];
}

function upsertMessage(messages, messageId, update, initialMessage) {
  const hasMessage = messages.some((message) => message.id === messageId);
  if (hasMessage) {
    return messages.map((message) =>
      message.id === messageId ? update(message) : message,
    );
  }

  return [...messages, update(initialMessage)];
}

function StartChat() {
  const { isAuthenticated } = useAuth();
  const { conversationId: routeConversationId, documentId: routeDocumentId } =
    useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const {
    activeConversation,
    startConversation,
    selectConversation,
    clearConversation,
  } = useConversation();

  const [conversations, setConversations] = useState([]);
  const [messages, setMessages] = useState([]);
  const [searchValue, setSearchValue] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [isLoadingConversations, setIsLoadingConversations] =
    useState(isAuthenticated);
  const [loadedConversationId, setLoadedConversationId] = useState(null);
  const [isCreatingConversation, setIsCreatingConversation] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [pendingAssistantId, setPendingAssistantId] = useState(null);
  const [selectionContext, setSelectionContext] = useState(null);
  const [selectionPanelWidth, setSelectionPanelWidth] = useState(460);
  const [model, setModel] = useState("groq");
  const [error, setError] = useState("");
  const [documentDetails, setDocumentDetails] = useState(null);
  const [documentLoadError, setDocumentLoadError] = useState("");
  const [isDocumentMenuOpen, setIsDocumentMenuOpen] = useState(false);
  const [isDocumentInfoOpen, setIsDocumentInfoOpen] = useState(false);
  const [isDownloadingDocument, setIsDownloadingDocument] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(
    () =>
      typeof window === "undefined" ||
      window.matchMedia("(min-width: 768px)").matches,
  );

  const initialPromptHandled = useRef(false);
  const sendPromptRef = useRef(null);
  const chatScrollRef = useRef(null);
  const guestDocumentTextRef = useRef("");
  const locallyCompletedConversationIdRef = useRef(null);
  const isLoadingMessages =
    Boolean(routeConversationId) &&
    loadedConversationId !== routeConversationId;
  const selectedLibraryDocument =
    routeDocumentId && String(documentDetails?.id) === routeDocumentId
      ? documentDetails
      : null;
  const currentRouteKey = `${routeDocumentId || ""}:${routeConversationId || ""}`;
  const visibleSelectionContext =
    selectionContext?.routeKey === currentRouteKey ? selectionContext : null;
  const refreshConversations = useCallback(async () => {
    if (!isAuthenticated) return [];

    try {
      const list = await fetchConversationList();
      setConversations(list);
      return list;
    } catch (requestError) {
      setError(
        requestError.response?.data?.error ||
          "Could not load your conversations.",
      );
      return [];
    } finally {
      setIsLoadingConversations(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (!routeDocumentId) return undefined;
    let isActive = true;

    getDocument(routeDocumentId)
      .then((document) => {
        if (isActive) {
          setDocumentDetails(document);
          setDocumentLoadError("");
        }
      })
      .catch((requestError) => {
        if (isActive) {
          setDocumentLoadError(
            requestError.response?.data?.error ||
              "Could not load the selected document.",
          );
        }
      });

    return () => {
      isActive = false;
    };
  }, [routeDocumentId]);

  useEffect(() => {
    if (!isAuthenticated) return undefined;

    let isActive = true;
    fetchConversationList()
      .then((list) => {
        if (isActive) setConversations(list);
      })
      .catch((requestError) => {
        if (isActive) {
          setError(
            requestError.response?.data?.error ||
              "Could not load your conversations.",
          );
        }
      })
      .finally(() => {
        if (isActive) setIsLoadingConversations(false);
      });

    return () => {
      isActive = false;
    };
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated || !routeConversationId) {
      locallyCompletedConversationIdRef.current = null;
      return;
    }

    if (locallyCompletedConversationIdRef.current === routeConversationId) {
      return;
    }
    locallyCompletedConversationIdRef.current = null;

    let isActive = true;

    getConversationMessages(routeConversationId)
      .then((result) => {
        if (isActive) setMessages(Array.isArray(result) ? result : []);
      })
      .catch((requestError) => {
        if (isActive) {
          setError(
            requestError.response?.data?.error ||
              "Could not load messages for this conversation.",
          );
        }
      })
      .finally(() => {
        if (isActive) setLoadedConversationId(routeConversationId);
      });

    return () => {
      isActive = false;
    };
  }, [isAuthenticated, routeConversationId]);

  useEffect(() => {
    if (!routeConversationId) return;
    const selectedConversation = conversations.find(
      (conversation) => String(conversation.id) === routeConversationId,
    );
    if (selectedConversation) selectConversation(selectedConversation);
  }, [routeConversationId, conversations, selectConversation]);

  function handleNewChat() {
    setError("");
    setSelectionContext(null);
    if (window.matchMedia("(max-width: 767px)").matches) {
      setIsSidebarOpen(false);
    }
    setMessages([]);
    guestDocumentTextRef.current = "";
    setLoadedConversationId(null);
    clearConversation();
    navigate("/");
  }

  function handleAskSelection(selection) {
    setSelectionContext({ ...selection, routeKey: currentRouteKey });
  }

  function openFollowupPanel() {
    const latestAssistantMessage = [...messages]
      .reverse()
      .find(
        (message) =>
          message.role === "assistant" &&
          typeof message.content === "string" &&
          message.content.trim(),
      );
    if (!latestAssistantMessage) return;

    handleAskSelection({
      text: latestAssistantMessage.content,
      messageId: latestAssistantMessage.id,
    });
  }

  function handleSelectConversation(conversation) {
    selectConversation(conversation);
    setSelectionContext(null);
    setError("");
    if (window.matchMedia("(max-width: 767px)").matches) {
      setIsSidebarOpen(false);
    }
    navigate(`/chat/${conversation.id}`);
  }

  async function handleRenameConversation(conversation, title) {
    setError("");
    try {
      const updatedConversation = await renameConversationRequest(
        conversation.id,
        title,
      );
      setConversations((current) => [
        updatedConversation,
        ...current.filter(
          (item) => String(item.id) !== String(updatedConversation.id),
        ),
      ]);
      if (String(activeConversation?.id) === String(updatedConversation.id)) {
        selectConversation({ ...activeConversation, ...updatedConversation });
      }
    } catch (requestError) {
      const message =
        requestError.response?.data?.error || "Could not rename this chat.";
      setError(message);
      throw new Error(message, { cause: requestError });
    }
  }

  async function handleDeleteConversation(conversation) {
    setError("");
    try {
      await deleteConversationRequest(conversation.id);
      setConversations((current) =>
        current.filter((item) => String(item.id) !== String(conversation.id)),
      );

      if (String(routeConversationId) === String(conversation.id)) {
        setMessages([]);
        setLoadedConversationId(null);
        clearConversation();
        navigate("/", { replace: true });
      }
    } catch (requestError) {
      const message =
        requestError.response?.data?.error || "Could not delete this chat.";
      setError(message);
      throw new Error(message, { cause: requestError });
    }
  }

  async function sendSelectionFollowup({
    selectedText,
    question,
    history,
    model: followupModel,
    onText,
  }) {
    const payload = {
      selectedText,
      question,
      history,
      model: followupModel,
    };

    let result;
    if (isAuthenticated) {
      if (!routeConversationId) {
        throw new Error("Save a chat message before asking about its answer.");
      }
      result = await startSelectionFollowup(
        routeConversationId,
        payload,
        onText,
      );
    } else {
      result = await startGuestSelectionFollowup(payload, onText);
    }

    return result;
  }

  async function handleSaveSelectionResponse(exchange) {
    if (!isAuthenticated || !routeConversationId) {
      throw new Error("Sign in and open a saved chat to save this response.");
    }

    await saveSelectionFollowupRequest(routeConversationId, exchange);

    try {
      const savedMessages = await getConversationMessages(routeConversationId);
      setMessages(Array.isArray(savedMessages) ? savedMessages : []);
    } catch {
      setError(
        "The response was saved, but chat history could not be refreshed.",
      );
    }
    await refreshConversations();
  }

  const sendPrompt = useCallback(
    async (rawPrompt, attachedFile = null, selectedDocumentId = null) => {
      const prompt = rawPrompt.trim();
      if (!prompt || isSending) return;
      if (isAuthenticated && routeConversationId && isLoadingConversations)
        return;

      const existingConversation = conversations.find(
        (item) => String(item.id) === routeConversationId,
      );
      const shouldCreateConversation =
        isAuthenticated && (!routeConversationId || !existingConversation);

      setError("");
      setIsSending(true);
      setIsCreatingConversation(shouldCreateConversation);

      const timestamp = Date.now();
      const userMessageId = `local-user-${timestamp}`;
      const assistantMessageId = `local-assistant-${timestamp}`;
      setPendingAssistantId(assistantMessageId);
      let isDocumentUploaded = false;
      let createdConversationId = null;
      setMessages((current) => [
        ...(isAuthenticated && !routeConversationId ? [] : current),
        {
          id: userMessageId,
          role: "user",
          content: prompt,
          ...(attachedFile?.size > 0
            ? {
                attachment: {
                  name: attachedFile.name,
                  size: attachedFile.size,
                  extension:
                    attachedFile.name.split(".").pop()?.toUpperCase() || "FILE",
                  uploadProgress: 0,
                  uploadStatus: "uploading",
                },
              }
            : {}),
        },
        {
          id: assistantMessageId,
          role: "assistant",
          content: "",
          documentStatus: attachedFile?.size > 0 ? "extracting" : null,
        },
      ]);

      try {
        let conversation = existingConversation || activeConversation;
        if (isAuthenticated && shouldCreateConversation) {
          conversation = await startConversation({ message: prompt });
          setConversations((current) => [
            conversation,
            ...current.filter((item) => item.id !== conversation.id),
          ]);
          selectConversation(conversation);
          createdConversationId = String(conversation.id);
        } else if (
          isAuthenticated &&
          String(conversation?.id) !== routeConversationId
        ) {
          selectConversation(conversation);
        }

        let documentId = selectedDocumentId || routeDocumentId;
        if (attachedFile?.size > 0) {
          if (!isAuthenticated) guestDocumentTextRef.current = "";
          const onUploadProgress = (uploadProgress) => {
            setMessages((current) =>
              current.map((item) =>
                item.id === userMessageId && item.attachment
                  ? {
                      ...item,
                      attachment: { ...item.attachment, uploadProgress },
                    }
                  : item,
              ),
            );
          };
          if (isAuthenticated) {
            const extractedDocument = await extractDocument(
              attachedFile,
              conversation.id,
              onUploadProgress,
            );
            documentId = extractedDocument.documentId;
            if (!documentId) {
              throw new Error(
                "The document service did not return a document ID.",
              );
            }
            window.dispatchEvent(new Event("pulsechat:documents-updated"));
          } else {
            const extractedDocument = await extractGuestDocument(
              attachedFile,
              onUploadProgress,
            );
            if (typeof extractedDocument.text !== "string") {
              throw new Error(
                "The document service did not return extracted text.",
              );
            }
            guestDocumentTextRef.current = extractedDocument.text;
          }
          isDocumentUploaded = true;
          setMessages((current) =>
            current.map((item) =>
              item.id === userMessageId && item.attachment
                ? {
                    ...item,
                    attachment: {
                      ...item.attachment,
                      uploadProgress: 100,
                      uploadStatus: "uploaded",
                    },
                  }
                : item,
            ),
          );
          setMessages((current) =>
            current.map((item) =>
              item.id === assistantMessageId
                ? { ...item, documentStatus: null }
                : item,
            ),
          );
        }

        const guestHistory = [
          ...messages
            .filter(
              (item) =>
                (item.role === "user" || item.role === "assistant") &&
                typeof item.content === "string" &&
                item.content.trim(),
            )
            .map(({ role, content }) => ({
              role,
              content: content.slice(-9000),
            })),
          { role: "user", content: prompt },
        ].slice(-10);
        const {
          text: reply,
          model: respondingModel,
          thoughtTimeMs,
        } = await (isAuthenticated
          ? startMessage(
              conversation.id,
              prompt,
              (text) => {
                setMessages((current) =>
                  upsertMessage(
                    current,
                    assistantMessageId,
                    (item) => ({
                      ...item,
                      content: (item.content || "") + text,
                    }),
                    {
                      id: assistantMessageId,
                      role: "assistant",
                      content: "",
                    },
                  ),
                );
              },
              model,
              documentId,
            )
          : startGuestMessage(
              guestHistory,
              model,
              guestDocumentTextRef.current,
              (text) => {
                setMessages((current) =>
                  upsertMessage(
                    current,
                    assistantMessageId,
                    (item) => ({
                      ...item,
                      content: (item.content || "") + text,
                    }),
                    {
                      id: assistantMessageId,
                      role: "assistant",
                      content: "",
                    },
                  ),
                );
              },
            ));

        setMessages((current) =>
          upsertMessage(
            current,
            assistantMessageId,
            (item) => ({
              ...item,
              content: reply || item.content,
              model: respondingModel || model,
              requestedModel: model,
              thoughtTimeMs,
            }),
            {
              id: assistantMessageId,
              role: "assistant",
              content: reply,
              model: respondingModel || model,
              requestedModel: model,
              thoughtTimeMs,
            },
          ),
        );
        if (createdConversationId) {
          locallyCompletedConversationIdRef.current = createdConversationId;
          setLoadedConversationId(createdConversationId);
          navigate(
            routeDocumentId
              ? `/chat/document/${routeDocumentId}/${createdConversationId}`
              : `/chat/${createdConversationId}`,
            { replace: true },
          );
        } else if (isAuthenticated) {
          await refreshConversations();
        }
      } catch (requestError) {
        setMessages((current) =>
          current
            .filter((item) => item.id !== assistantMessageId)
            .map((item) =>
              item.id === userMessageId &&
              item.attachment &&
              !isDocumentUploaded
                ? {
                    ...item,
                    attachment: {
                      ...item.attachment,
                      uploadStatus: "failed",
                    },
                  }
                : item,
            ),
        );
        setError(
          requestError.response?.data?.error ||
            requestError.message ||
            "Could not send your message.",
        );
      } finally {
        setIsSending(false);
        setIsCreatingConversation(false);
        setPendingAssistantId(null);
      }
    },
    [
      activeConversation,
      conversations,
      isAuthenticated,
      isLoadingConversations,
      isSending,
      messages,
      model,
      navigate,
      refreshConversations,
      routeConversationId,
      routeDocumentId,
      selectConversation,
      startConversation,
    ],
  );

  useEffect(() => {
    sendPromptRef.current = sendPrompt;
  }, [sendPrompt]);

  useEffect(() => {
    const initialMessage = location.state?.initialMessage;
    const selectedDocumentId = location.state?.documentId;
    if (!initialMessage || initialPromptHandled.current) return;

    initialPromptHandled.current = true;
    navigate(location.pathname, { replace: true, state: null });
    sendPromptRef.current?.(initialMessage, null, selectedDocumentId);
  }, [location.key, location.pathname, location.state, navigate]);

  async function handleDownloadSelectedDocument() {
    if (!selectedLibraryDocument || isDownloadingDocument) return;
    setIsDownloadingDocument(true);
    try {
      const file = await getDocumentFile(selectedLibraryDocument.id);
      const url = URL.createObjectURL(
        file instanceof Blob ? file : new Blob([file]),
      );
      const downloadLink = window.document.createElement("a");
      downloadLink.href = url;
      downloadLink.download = selectedLibraryDocument.originalName;
      downloadLink.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (requestError) {
      setError(
        requestError.response?.data?.error ||
          "Could not download the selected document.",
      );
    } finally {
      setIsDownloadingDocument(false);
    }
  }

  function closeSelectedDocument() {
    setIsDocumentMenuOpen(false);
    setIsDocumentInfoOpen(false);
    navigate("/");
  }

  return (
    <main
      className={`relative flex h-svh w-full overflow-hidden ${
        isAuthenticated
          ? "bg-[#f1f1f2] dark:bg-black"
          : "bg-white dark:bg-black"
      }`}
    >
      {/* Overlay backdrop — closes sidebar on mobile when tapped */}
      {isAuthenticated && isSidebarOpen && (
        <div
          className="fixed inset-0 z-20 bg-black/20 md:hidden"
          onClick={() => setIsSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* The sidebar overlays the chat on mobile and sits beside it on desktop. */}
      {isAuthenticated && (
        <div
          className={`absolute inset-y-0 left-0 z-30 h-full overflow-visible transition-all duration-300 ease-in-out md:static md:transition-none ${
            isSidebarOpen
              ? "w-[min(320px,85vw)] translate-x-0 md:w-[260px]"
              : "w-0"
          }`}
        >
          <div className="h-full w-[min(320px,85vw)] shrink-0 overflow-visible md:w-[260px]">
            <ConversationCard
              isOpen={isSidebarOpen}
              onToggleSidebar={() => setIsSidebarOpen((prev) => !prev)}
              conversations={conversations}
              activeConversationId={routeConversationId}
              isSearching={isSearching}
              searchValue={searchValue}
              isLoading={isLoadingConversations}
              isCreating={isCreatingConversation}
              onNewChat={handleNewChat}
              onToggleSearch={() => {
                setIsSearching((current) => !current);
                setSearchValue("");
              }}
              onSearchChange={setSearchValue}
              onSelectConversation={handleSelectConversation}
              onRenameConversation={handleRenameConversation}
              onDeleteConversation={handleDeleteConversation}
            />
          </div>
        </div>
      )}

      {/* Conversation fills the remaining space without a framed panel. */}
      <section
        className={`relative flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-white dark:bg-black ${
          visibleSelectionContext ? "md:pr-[var(--selection-panel-width)] " : ""
        }${isSidebarOpen ? "z-0" : "z-40"}`}
        style={
          visibleSelectionContext
            ? { "--selection-panel-width": `${selectionPanelWidth}px` }
            : undefined
        }
      >
        {routeDocumentId && (
          <header className="relative z-20 flex h-[68px] shrink-0 items-center justify-between gap-3 bg-transparent px-4">
            <div className="flex min-w-0 items-center gap-2">
              <div className="-translate-y-1">
                <ModelSelector model={model} onModelChange={setModel} />
              </div>
              <div className="relative min-w-0">
                <button
                  type="button"
                  onClick={() => setIsDocumentMenuOpen((open) => !open)}
                  disabled={!selectedLibraryDocument}
                  aria-expanded={isDocumentMenuOpen}
                  className="flex h-11 max-w-[min(42vw,320px)] items-center gap-2.5 rounded-full bg-neutral-100 px-4 text-left text-[14px] font-medium text-neutral-800 transition hover:bg-neutral-200 disabled:opacity-60 dark:bg-[#303030] dark:text-neutral-100 dark:hover:bg-[#393939]"
                >
                  <FileText className="h-[18px] w-[18px] shrink-0 text-neutral-500 dark:text-neutral-400" />
                  <span className="truncate">
                    {selectedLibraryDocument?.originalName ||
                      (documentLoadError
                        ? "Document unavailable"
                        : "Loading document…")}
                  </span>
                  <ChevronDown className="h-4 w-4 shrink-0 text-neutral-500" />
                </button>
                {documentLoadError && (
                  <p
                    role="alert"
                    className="absolute top-12 left-4 text-xs text-red-600"
                  >
                    {documentLoadError}
                  </p>
                )}
                {isDocumentMenuOpen && selectedLibraryDocument && (
                  <div className="absolute top-[calc(100%+8px)] left-0 z-50 w-[min(360px,calc(100vw-32px))] rounded-2xl border border-neutral-200 bg-white p-3 text-left shadow-2xl dark:border-neutral-700 dark:bg-[#303030]">
                    <div className="flex min-w-0 items-start gap-3 px-2 py-2">
                      <FileText className="mt-0.5 h-5 w-5 shrink-0 text-neutral-500" />
                      <div className="flex min-w-0 flex-col">
                        <strong className="truncate text-[14px] font-semibold text-neutral-900 dark:text-white">
                          {selectedLibraryDocument.originalName}
                        </strong>
                        <span className="text-[13px] text-neutral-500 dark:text-neutral-400">
                          Library
                        </span>
                      </div>
                    </div>
                    <div className="my-2 border-t border-neutral-200 dark:border-neutral-600" />
                    <button
                      type="button"
                      onClick={() => {
                        setIsDocumentMenuOpen(false);
                        navigate(`/library/${selectedLibraryDocument.id}`);
                      }}
                      className="flex min-h-10 w-full items-center gap-3 rounded-lg px-2 text-left text-[14px] text-neutral-800 hover:bg-neutral-100 dark:text-neutral-100 dark:hover:bg-white/10"
                    >
                      <FileText className="h-5 w-5 text-neutral-500" />
                      View
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsDocumentMenuOpen(false);
                        setIsDocumentInfoOpen(true);
                      }}
                      className="flex min-h-10 w-full items-center gap-3 rounded-lg px-2 text-left text-[14px] text-neutral-800 hover:bg-neutral-100 dark:text-neutral-100 dark:hover:bg-white/10"
                    >
                      <Info className="h-5 w-5 text-neutral-500" />
                      File info
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadSelectedDocument}
                disabled={!selectedLibraryDocument || isDownloadingDocument}
                aria-label="Download document"
                title="Download"
                className="grid h-10 w-10 place-items-center rounded-full bg-neutral-100 text-neutral-700 transition hover:bg-neutral-200 disabled:opacity-50 dark:bg-[#303030] dark:text-neutral-200 dark:hover:bg-[#393939]"
              >
                {isDownloadingDocument ? (
                  <LoaderCircle className="h-5 w-5 animate-spin" />
                ) : (
                  <Download className="h-5 w-5" />
                )}
              </button>
              <button
                type="button"
                onClick={closeSelectedDocument}
                aria-label="Close document"
                title="Close"
                className="grid h-10 w-10 place-items-center rounded-full bg-neutral-100 text-neutral-700 transition hover:bg-neutral-200 dark:bg-[#303030] dark:text-neutral-200 dark:hover:bg-[#393939]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </header>
        )}

        {isDocumentInfoOpen && selectedLibraryDocument && (
          <div
            className="fixed inset-0 z-[70] grid place-items-center bg-black/50 p-4"
            role="presentation"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) {
                setIsDocumentInfoOpen(false);
              }
            }}
          >
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="chat-document-info-title"
              className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-5 text-left shadow-2xl dark:border-neutral-700 dark:bg-[#252525]"
            >
              <div className="mb-4 flex items-center justify-between">
                <h2
                  id="chat-document-info-title"
                  className="m-0 text-lg font-semibold text-neutral-900 dark:text-white"
                >
                  File info
                </h2>
                <button
                  type="button"
                  onClick={() => setIsDocumentInfoOpen(false)}
                  aria-label="Close file info"
                  className="grid h-8 w-8 place-items-center rounded-full hover:bg-neutral-100 dark:hover:bg-white/10"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <dl className="space-y-3 text-[13px]">
                <div className="grid grid-cols-[110px_1fr] gap-3">
                  <dt className="text-neutral-500">Uploader</dt>
                  <dd className="m-0 text-neutral-900 dark:text-neutral-100">
                    {selectedLibraryDocument.uploaderName || "Unknown"}
                  </dd>
                </div>
                <div className="grid grid-cols-[110px_1fr] gap-3">
                  <dt className="text-neutral-500">Created at</dt>
                  <dd className="m-0 text-neutral-900 dark:text-neutral-100">
                    {selectedLibraryDocument.createdAt
                      ? new Date(
                          selectedLibraryDocument.createdAt,
                        ).toLocaleString()
                      : "Unknown"}
                  </dd>
                </div>
                <div className="grid grid-cols-[110px_1fr] gap-3">
                  <dt className="text-neutral-500">Type</dt>
                  <dd className="m-0 text-neutral-900 dark:text-neutral-100">
                    {selectedLibraryDocument.originalName
                      .split(".")
                      .pop()
                      ?.toUpperCase() || "Unknown"}
                  </dd>
                </div>
                <div className="grid grid-cols-[110px_1fr] gap-3">
                  <dt className="text-neutral-500">Recent chat</dt>
                  <dd className="m-0 text-neutral-900 dark:text-neutral-100">
                    {selectedLibraryDocument.conversationName || "No chat"}
                  </dd>
                </div>
              </dl>
            </section>
          </div>
        )}

        {!isAuthenticated && (
          <header className="absolute inset-x-0 top-0 z-20 flex h-[68px] items-center justify-between gap-2 px-5 sm:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <ModelSelector model={model} onModelChange={setModel} />
              <button
                type="button"
                onClick={handleNewChat}
                disabled={isSending}
                className="flex flex-col items-start rounded-md text-left"
                aria-label="Start a new temporary chat"
              >
                <span className="text-[20px] font-semibold tracking-tight text-[#171717] dark:text-white">
                  PulseAI
                </span>
                <span className="text-[10px] text-neutral-500 dark:text-neutral-400 sm:text-[11px]">
                  Temporary chat · Not saved to history
                </span>
              </button>
            </div>
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
              <Link
                to="/login"
                className="inline-flex h-9 items-center justify-center rounded-full bg-[#111] px-3.5 text-[12px] font-semibold text-white transition hover:bg-[#333] sm:h-11 sm:px-5 sm:text-[14px] dark:bg-white dark:text-[#111] dark:hover:bg-neutral-200"
              >
                Log in
              </Link>
              <Link
                to="/signup"
                className="inline-flex h-9 items-center justify-center rounded-full border border-neutral-300 px-3.5 text-[12px] font-medium text-[#171717] transition hover:bg-neutral-50 sm:h-11 sm:px-5 sm:text-[14px] dark:border-neutral-600 dark:text-white dark:hover:bg-neutral-800"
              >
                <span className="sm:hidden">Sign up</span>
                <span className="hidden sm:inline">Sign up for free</span>
              </Link>
            </div>
          </header>
        )}

        {/* Floating open sidebar button when sidebar is collapsed */}
        {isAuthenticated && !isSidebarOpen && (
          <button
            type="button"
            onClick={() => setIsSidebarOpen(true)}
            className="absolute top-3.5 left-3.5 z-30 grid h-8.5 w-8.5 place-items-center rounded-lg border border-neutral-200/70 bg-white/90 text-neutral-600 shadow-2xs backdrop-blur-sm transition hover:bg-neutral-100 hover:text-neutral-900 dark:border-neutral-700/70 dark:bg-[#212121]/90 dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-white"
            aria-label="Open sidebar"
            title="Open sidebar"
          >
            <PanelLeft className="h-[18px] w-[18px]" />
          </button>
        )}

        {isAuthenticated && !routeDocumentId && (
          <header className="absolute inset-x-0 top-0 z-20 flex h-[68px] shrink-0 items-center justify-between bg-white/90 px-4 sm:px-6 dark:bg-black/90">
            <h1
              className={`m-0 min-w-0 max-w-[min(55vw,620px)] truncate px-1 text-[16px] leading-tight font-semibold tracking-normal text-[#0d0d0d] dark:text-white ${
                !isSidebarOpen ? "ml-14" : ""
              }`}
              title={
                activeConversation?.title ||
                conversations.find(
                  (conversation) =>
                    String(conversation.id) === String(routeConversationId),
                )?.title ||
                "New chat"
              }
            >
              {activeConversation?.title ||
                conversations.find(
                  (conversation) =>
                    String(conversation.id) === String(routeConversationId),
                )?.title ||
                "New chat"}
            </h1>
            <div className="flex shrink-0 items-center gap-1.5">
              <ModelSelector
                model={model}
                onModelChange={setModel}
                align="right"
              />
              {messages.some(
                (message) =>
                  message.role === "assistant" &&
                  typeof message.content === "string" &&
                  message.content.trim(),
              ) && (
                <button
                  type="button"
                  onClick={openFollowupPanel}
                  aria-label="Open follow-up chat"
                  title="Follow up"
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-neutral-200 text-neutral-600 transition hover:bg-neutral-100 hover:text-neutral-900 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-white"
                >
                  <PanelRight
                    aria-hidden="true"
                    className="h-[18px] w-[18px]"
                  />
                </button>
              )}
            </div>
          </header>
        )}

        {routeDocumentId && messages.length === 0 ? (
          <div className="flex min-h-0 flex-1 flex-col justify-end px-4 pb-6 pt-20 sm:px-6">
            <div className="mx-auto w-full max-w-[760px]">
              <ChatInput
                key={routeDocumentId}
                onSend={sendPrompt}
                model={model}
                onModelChange={setModel}
                isSending={isSending}
                error={error}
                placeholder="Ask about this file"
                disabled={
                  !selectedLibraryDocument ||
                  Boolean(documentLoadError) ||
                  isSending
                }
              />
            </div>
          </div>
        ) : messages.length === 0 ? (
          <div
            className={`flex min-h-0 flex-1 flex-col items-center justify-center px-4 pb-10 ${
              isAuthenticated ? "" : "pt-20"
            }`}
          >
            <h1
              className={`text-center text-[28px] tracking-tight text-[#0d0d0d] sm:text-[34px] dark:text-white ${
                isAuthenticated ? "mb-6 font-semibold" : "mb-14 font-normal"
              }`}
            >
              {isAuthenticated
                ? "What can I help with?"
                : "Where should we begin?"}
            </h1>
            <div
              className={`w-full ${
                isAuthenticated ? "max-w-[760px]" : "max-w-[960px]"
              }`}
            >
              <ChatInput
                key={routeDocumentId || routeConversationId || "new"}
                onSend={sendPrompt}
                maxLength={isAuthenticated ? undefined : 9000}
                compact={!isAuthenticated}
                placeholder={
                  routeDocumentId ? "Ask about this file" : undefined
                }
                model={model}
                onModelChange={setModel}
                isSending={isSending}
                error={error}
                disabled={Boolean(
                  routeConversationId &&
                  (isLoadingConversations || isLoadingMessages),
                )}
              />

              {isAuthenticated && (
                <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                  {SUGGESTION_PROMPTS.map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => sendPrompt(item.prompt)}
                      className="inline-flex items-center gap-2 rounded-full border border-neutral-200/90 bg-white/80 px-3.5 py-1.5 text-[12.5px] font-medium text-neutral-600 shadow-2xs transition hover:border-neutral-300 hover:bg-neutral-50 hover:text-neutral-900 dark:border-neutral-800 dark:bg-[#181818] dark:text-neutral-300 dark:hover:border-neutral-700 dark:hover:bg-[#212121] dark:hover:text-white"
                    >
                      <item.icon className="h-3.5 w-3.5 text-neutral-400 dark:text-neutral-500" />
                      <span>{item.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          <>
            <ChatMessages
              ref={chatScrollRef}
              className={
                isAuthenticated && !routeDocumentId
                  ? "pt-[84px]"
                  : !isAuthenticated
                    ? "pt-20"
                    : ""
              }
              title={
                activeConversation?.title ||
                conversations.find(
                  (conversation) =>
                    String(conversation.id) === String(routeConversationId),
                )?.title ||
                ""
              }
              messages={messages}
              isLoading={isLoadingMessages}
              isSending={isSending}
              pendingAssistantId={pendingAssistantId}
              onSelectPrompt={sendPrompt}
              onAskSelection={handleAskSelection}
            />
            <MessageMinimap
              messages={messages}
              scrollContainer={chatScrollRef}
            />

            <ChatInput
              key={routeDocumentId || routeConversationId || "new"}
              onSend={sendPrompt}
              maxLength={isAuthenticated ? undefined : 9000}
              placeholder={routeDocumentId ? "Ask about this file" : undefined}
              model={model}
              onModelChange={setModel}
              isSending={isSending}
              error={error}
              disabled={Boolean(
                routeConversationId &&
                (isLoadingConversations || isLoadingMessages),
              )}
            />
          </>
        )}

        {/* Floating Help Circle at bottom right */}
        {isAuthenticated && (
          <button
            type="button"
            className="absolute right-4 bottom-4 z-10 grid h-7 w-7 place-items-center rounded-full border border-neutral-300/80 bg-white text-[13px] font-medium text-neutral-600 shadow-2xs transition hover:bg-neutral-50 dark:border-neutral-800 dark:bg-[#181818] dark:text-neutral-400 dark:hover:bg-[#252525] dark:hover:text-white"
            aria-label="Help"
            title="Help"
          >
            ?
          </button>
        )}
        {visibleSelectionContext && (
          <SelectionFollowupPanel
            selectedText={visibleSelectionContext.text}
            initialQuestion={visibleSelectionContext.initialQuestion}
            initialRequestId={visibleSelectionContext.initialRequestId}
            isAuthenticated={isAuthenticated}
            model={model}
            onModelChange={setModel}
            width={selectionPanelWidth}
            onResize={setSelectionPanelWidth}
            onClose={() => setSelectionContext(null)}
            onSend={sendSelectionFollowup}
            onSave={handleSaveSelectionResponse}
          />
        )}
        <Outlet />
      </section>
    </main>
  );
}

export default StartChat;
