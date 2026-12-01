import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useSocket } from "../../context/SocketContext";
import {
  getMessages,
  markMessagesRead,
  sendMessage as postMessage,
} from "../../services/messageService";

const mergeMessages = (current, incoming) => {
  const messagesById = new Map(current.map((message) => [message._id, message]));
  incoming.forEach((message) => messagesById.set(message._id, message));
  return [...messagesById.values()].sort(
    (first, second) =>
      new Date(first.createdAt).getTime() - new Date(second.createdAt).getTime()
  );
};

const ChatWindow = ({ inquiryId }) => {
  const { user } = useAuth();
  const { socket, connected, connectionError } = useSocket();
  const [conversation, setConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [sending, setSending] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const scrollContainer = useRef(null);
  const bottomRef = useRef(null);
  const preserveScrollRef = useRef(false);

  const loadLatest = useCallback(async () => {
    const response = await getMessages(inquiryId, { page: 1, limit: 50 });
    setConversation(response.conversation);
    setMessages((current) => mergeMessages(current, response.messages));
    setPage(1);
    setHasMore(response.pagination.hasMore);
    return response.messages;
  }, [inquiryId]);

  useEffect(() => {
    let active = true;
    const loadConversation = async () => {
      try {
        setLoading(true);
        setError("");
        const response = await getMessages(inquiryId, { page: 1, limit: 50 });
        if (!active) return;
        setConversation(response.conversation);
        setMessages(response.messages);
        setPage(1);
        setHasMore(response.pagination.hasMore);
        await markMessagesRead(inquiryId);
        if (active) {
          setMessages((current) =>
            current.map((message) =>
              message.sender?._id?.toString() === user?._id?.toString()
                ? message
                : { ...message, isRead: true }
            )
          );
        }
      } catch (requestError) {
        if (active) {
          setError(
            requestError.response?.data?.message ||
              "Unable to load this conversation."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    loadConversation();
    return () => {
      active = false;
    };
  }, [inquiryId, user?._id]);

  useEffect(() => {
    if (!socket || !connected) return undefined;

    const onNewMessage = (message) => {
      if (message.inquiry?.toString() !== inquiryId) return;
      setMessages((current) => mergeMessages(current, [message]));
      if (
        message.receiver?._id?.toString() === user?._id?.toString() &&
        document.visibilityState === "visible"
      ) {
        markMessagesRead(inquiryId).catch((requestError) => {
          setError(
            requestError.response?.data?.message ||
              "Unable to update message read status."
          );
        });
      }
    };
    const onMessageRead = (event) => {
      if (event.inquiryId !== inquiryId) return;
      setMessages((current) =>
        current.map((message) =>
          message.sender?._id?.toString() === user?._id?.toString() &&
          !message.isInitial
            ? { ...message, isRead: true, readAt: event.readAt }
            : message
        )
      );
    };
    const onInquiryStatusUpdated = (event) => {
      if (event.inquiryId === inquiryId) {
        setConversation((current) =>
          current ? { ...current, status: event.status } : current
        );
      }
    };

    socket.emit("join_conversation", { inquiryId }, (result) => {
      if (!result?.success) {
        setError(result?.message || "Unable to join this conversation.");
      }
    });
    socket.on("new_message", onNewMessage);
    socket.on("message_read", onMessageRead);
    socket.on("inquiry_status_updated", onInquiryStatusUpdated);

    return () => {
      socket.off("new_message", onNewMessage);
      socket.off("message_read", onMessageRead);
      socket.off("inquiry_status_updated", onInquiryStatusUpdated);
      socket.emit("leave_conversation", { inquiryId });
    };
  }, [connected, inquiryId, socket, user?._id]);

  useEffect(() => {
    if (connected || loading) return undefined;

    const timer = window.setInterval(async () => {
      try {
        const latestMessages = await loadLatest();
        if (document.visibilityState === "visible" && latestMessages.length) {
          await markMessagesRead(inquiryId);
        }
      } catch (requestError) {
        setError(
          requestError.response?.data?.message ||
            "Unable to refresh messages while disconnected."
        );
      }
    }, 10000);

    return () => window.clearInterval(timer);
  }, [connected, inquiryId, loadLatest, loading]);

  useEffect(() => {
    if (!messages.length || loading) return;
    if (preserveScrollRef.current) {
      preserveScrollRef.current = false;
      return;
    }
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [loading, messages]);

  useEffect(() => {
    const markVisibleConversationRead = async () => {
      if (
        document.visibilityState !== "visible" ||
        loading ||
        !conversation
      ) {
        return;
      }

      try {
        await markMessagesRead(inquiryId);
      } catch (requestError) {
        setError(
          requestError.response?.data?.message ||
            "Unable to update message read status."
        );
      }
    };

    document.addEventListener("visibilitychange", markVisibleConversationRead);
    return () =>
      document.removeEventListener(
        "visibilitychange",
        markVisibleConversationRead
      );
  }, [conversation, inquiryId, loading]);

  const loadOlderMessages = async () => {
    if (!hasMore || loadingOlder) return;

    const container = scrollContainer.current;
    const previousHeight = container?.scrollHeight || 0;
    const previousTop = container?.scrollTop || 0;
    const nextPage = page + 1;

    try {
      setLoadingOlder(true);
      const response = await getMessages(inquiryId, {
        page: nextPage,
        limit: 50,
      });
      preserveScrollRef.current = true;
      setMessages((current) => mergeMessages(response.messages, current));
      setPage(nextPage);
      setHasMore(response.pagination.hasMore);
      requestAnimationFrame(() => {
        if (container) {
          container.scrollTop =
            previousTop + container.scrollHeight - previousHeight;
        }
      });
    } catch (requestError) {
      setError(
        requestError.response?.data?.message || "Unable to load older messages."
      );
    } finally {
      setLoadingOlder(false);
    }
  };

  const handleSend = async () => {
    if (!text.trim() || sending || conversation?.status === "Closed") return;

    try {
      setSending(true);
      setError("");
      setNotice("");
      const response = await postMessage(inquiryId, text);
      setMessages((current) => mergeMessages(current, [response.message]));
      setText("");
      if (response.warning) setNotice(response.warning);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message || "Unable to send your message."
      );
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      handleSend();
    }
  };

  return (
    <section className="flex min-h-[70vh] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-4 sm:px-6">
        <div className="min-w-0">
          <Link
            to={user?.role === "landlord" ? "/landlord/inquiries" : "/my-inquiries"}
            className="text-sm font-medium text-blue-700 hover:underline"
          >
            ← Back to conversations
          </Link>
          <h1 className="mt-1 truncate text-lg font-bold text-slate-900">
            {conversation?.property?.title || "Conversation"}
          </h1>
          <p className="text-sm text-slate-500">
            {conversation?.otherParticipant?.name || "Conversation participant"}
          </p>
        </div>
        <div
          className={`rounded-full px-3 py-1 text-xs font-semibold ${
            connected
              ? "bg-green-50 text-green-700"
              : "bg-amber-50 text-amber-800"
          }`}
          role="status"
        >
          {connected ? "Live" : connectionError ? "Reconnecting" : "Offline"}
        </div>
      </header>

      {error && (
        <p role="alert" className="mx-4 mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700 sm:mx-6">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="mx-4 mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800 sm:mx-6">
          {notice}
        </p>
      )}

      <div
        ref={scrollContainer}
        className="flex-1 space-y-4 overflow-y-auto bg-slate-50 px-4 py-5 sm:px-6"
      >
        {loading ? (
          <p className="py-12 text-center text-slate-500">Loading messages...</p>
        ) : (
          <>
            {hasMore && (
              <div className="text-center">
                <button
                  type="button"
                  onClick={loadOlderMessages}
                  disabled={loadingOlder}
                  className="rounded-full border border-slate-300 bg-white px-4 py-2 text-sm text-slate-700 disabled:opacity-60"
                >
                  {loadingOlder ? "Loading..." : "Load older messages"}
                </button>
              </div>
            )}
            {messages.map((message) => {
              const isSent =
                message.sender?._id?.toString() === user?._id?.toString();
              return (
                <div
                  key={message._id}
                  className={`flex ${isSent ? "justify-end" : "justify-start"}`}
                >
                  <article
                    className={`max-w-[85%] rounded-2xl px-4 py-3 shadow-sm sm:max-w-[72%] ${
                      isSent
                        ? "rounded-br-md bg-[#073763] text-white"
                        : "rounded-bl-md border border-slate-200 bg-white text-slate-800"
                    }`}
                  >
                    <p className={`mb-1 text-xs font-semibold ${isSent ? "text-blue-100" : "text-slate-500"}`}>
                      {isSent ? "You" : message.sender?.name || "Participant"}
                    </p>
                    <p className="whitespace-pre-wrap break-words text-sm leading-6">
                      {message.message}
                    </p>
                    <div className={`mt-2 flex items-center justify-end gap-2 text-[11px] ${isSent ? "text-blue-100" : "text-slate-400"}`}>
                      <time>{new Date(message.createdAt).toLocaleString()}</time>
                      {isSent && !message.isInitial && (
                        <span>{message.isRead ? "Read" : "Sent"}</span>
                      )}
                    </div>
                  </article>
                </div>
              );
            })}
            <div ref={bottomRef} />
          </>
        )}
      </div>

      <footer className="border-t border-slate-200 bg-white p-4 sm:p-5">
        {conversation?.status === "Closed" ? (
          <p className="rounded-lg bg-slate-100 p-3 text-center text-sm text-slate-600">
            This conversation is closed.
          </p>
        ) : (
          <div className="flex items-end gap-3">
            <textarea
              value={text}
              onChange={(event) => setText(event.target.value)}
              onKeyDown={handleKeyDown}
              maxLength={3000}
              rows={2}
              placeholder="Write a message... (Enter to send, Shift+Enter for a new line)"
              className="min-h-12 flex-1 resize-y rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
              aria-label="Message"
            />
            <button
              type="button"
              onClick={handleSend}
              disabled={!text.trim() || sending}
              className="rounded-xl bg-orange-500 px-5 py-3 font-semibold text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {sending ? "Sending..." : "Send"}
            </button>
          </div>
        )}
      </footer>
    </section>
  );
};

export default ChatWindow;
