import { PanelLeft } from "lucide-react";
import ConversationCard from "../conversationCard.jsx";

function ProjectsLayout({
  isSidebarOpen,
  onCloseSidebar,
  onOpenSidebar,
  onToggleSidebar,
  conversations,
  isSearching,
  searchValue,
  isLoadingConversations,
  onNewChat,
  onToggleSearch,
  onSearchChange,
  onSelectConversation,
  onRenameConversation,
  onDeleteConversation,
  children,
}) {
  return (
    <main className="relative flex h-svh w-full overflow-hidden bg-[#f1f1f2] dark:bg-black">
      {isSidebarOpen && (
        <div
          className="fixed inset-0 z-20 bg-black/20 md:hidden"
          onClick={onCloseSidebar}
          aria-hidden="true"
        />
      )}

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
            onToggleSidebar={onToggleSidebar}
            conversations={conversations}
            activeConversationId={null}
            isSearching={isSearching}
            searchValue={searchValue}
            isLoading={isLoadingConversations}
            onNewChat={onNewChat}
            onToggleSearch={onToggleSearch}
            onSearchChange={onSearchChange}
            onSelectConversation={onSelectConversation}
            onRenameConversation={onRenameConversation}
            onDeleteConversation={onDeleteConversation}
          />
        </div>
      </div>

      <section
        className={`relative flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-white dark:bg-black ${
          isSidebarOpen ? "z-0" : "z-40"
        }`}
      >
        {!isSidebarOpen && (
          <button
            type="button"
            onClick={onOpenSidebar}
            className="absolute top-3.5 left-3.5 z-30 grid h-8.5 w-8.5 place-items-center rounded-lg border border-neutral-200/70 bg-white/90 text-neutral-600 shadow-2xs backdrop-blur-sm transition hover:bg-neutral-100 hover:text-neutral-900 dark:border-neutral-700/70 dark:bg-[#212121]/90 dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-white"
            aria-label="Open sidebar"
            title="Open sidebar"
          >
            <PanelLeft className="h-[18px] w-[18px]" />
          </button>
        )}

        {children}

        <button
          type="button"
          className="absolute right-4 bottom-4 z-10 grid h-7 w-7 place-items-center rounded-full border border-neutral-300/80 bg-white text-[13px] font-medium text-neutral-600 shadow-2xs transition hover:bg-neutral-50 dark:border-neutral-800 dark:bg-[#181818] dark:text-neutral-400 dark:hover:bg-[#252525] dark:hover:text-white"
          aria-label="Help"
          title="Help"
        >
          ?
        </button>
      </section>
    </main>
  );
}

export default ProjectsLayout;
