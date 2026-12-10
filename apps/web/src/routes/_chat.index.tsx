// FILE: _chat.index.tsx
// Purpose: The Home landing at "/". Home reuses the stored home-chat draft without
//          changing the URL, and its chat surface summarizes recent work instead of
//          offering a composer.
// Layer: Routing
// Depends on: the shared restore/create route surface, the home-chat new-chat handler, and the
//             single chat surface so the draft landing keeps the normal chat pane.

import type { ThreadId } from "@fhra/contracts";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { SingleChatSurface } from "../components/chat/SingleChatSurface";
import { SplashScreen } from "../components/SplashScreen";
import { useComposerDraftStore } from "../composerDraftStore";
import type { DiffRouteSearch } from "../diffRouteSearch";
import { useHandleNewChat } from "../hooks/useHandleNewChat";
import { threadRouteTarget } from "../lib/threadRoutes";
import { EMPTY_THREAD_IDS, useStore } from "../store";
import { useWorkspacePathsStore } from "../workspacePathsStore";
import { useTranslation } from "~/i18n";

const EMPTY_LANDING_SEARCH: DiffRouteSearch = {};

/**
 * Home at "/": one stable landing that reuses the home-chat draft (client-only until the
 * first send) and never redirects to a last-visited thread. Keeping the draft off the URL is
 * the point — returning Home should not look like opening an old conversation. The draft only
 * hosts the landing: the home chat surface shows recent work, and the sidebar starts a chat.
 */
function HomeChatIndexRouteView() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const threadsHydrated = useStore((store) => store.threadsHydrated);
  const homeDir = useWorkspacePathsStore((store) => store.homeDir);
  const chatWorkspaceRoot = useWorkspacePathsStore((store) => store.chatWorkspaceRoot);
  const { handleNewChat } = useHandleNewChat();
  const [draftThreadId, setDraftThreadId] = useState<ThreadId | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const prepareInFlightRef = useRef(false);

  const prepareLandingDraft = useEffectEvent(async () => {
    if (prepareInFlightRef.current) {
      return;
    }
    prepareInFlightRef.current = true;
    const result = await handleNewChat({ navigation: { deferNavigation: true } });
    prepareInFlightRef.current = false;
    if (!result.ok) {
      setErrorMessage(result.error);
      return;
    }
    if (!result.threadId) {
      setErrorMessage(t("chat:unableToPrepareANewChat"));
      return;
    }
    setErrorMessage(null);
    setDraftThreadId(result.threadId);
  });

  useEffect(() => {
    if (!threadsHydrated || !homeDir) {
      return;
    }
    void prepareLandingDraft();
  }, [attempt, homeDir, threadsHydrated]);

  const draftProjectId = useComposerDraftStore((store) =>
    draftThreadId ? (store.draftThreadsByThreadId[draftThreadId]?.projectId ?? null) : null,
  );
  const draftPromoted = useComposerDraftStore((store) =>
    draftThreadId ? store.draftThreadsByThreadId[draftThreadId]?.promotedTo !== undefined : false,
  );
  const threadExists = useStore((store) =>
    draftThreadId ? (store.threadIds ?? EMPTY_THREAD_IDS).includes(draftThreadId) : false,
  );

  useEffect(() => {
    if (!draftThreadId || (!draftPromoted && !threadExists)) {
      return;
    }
    // The first send promotes the draft into a durable thread; the conversation then owns
    // its own route. Replace so Back does not return to a landing that no longer exists.
    void navigate({
      ...threadRouteTarget(draftThreadId),
      replace: true,
      search: () => ({}),
    });
  }, [draftPromoted, draftThreadId, navigate, threadExists]);

  if (errorMessage) {
    return (
      <SplashScreen errorMessage={errorMessage} onRetry={() => setAttempt((value) => value + 1)} />
    );
  }
  if (!draftThreadId || !draftProjectId) {
    return <SplashScreen />;
  }

  return (
    <SingleChatSurface
      threadId={draftThreadId}
      search={EMPTY_LANDING_SEARCH}
      projectId={draftProjectId}
    />
  );
}

function ChatIndexRouteView() {
  return <HomeChatIndexRouteView />;
}

export const Route = createFileRoute("/_chat/")({
  component: ChatIndexRouteView,
});
