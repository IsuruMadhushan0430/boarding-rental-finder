import { useCallback, useEffect, useMemo, useState } from "react";
import ConversationCard from "../components/chat/ConversationCard";
import { useSocket } from "../context/SocketContext";
import { getConversations } from "../services/messageService";

function MyInquiries() {
  const { conversationRevision } = useSocket();
  const [conversations, setConversations] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchConversations = useCallback(async () => {
    try {
      const response = await getConversations({ limit: 50 });
      setConversations(response.conversations || []);
      setError("");
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Unable to load your conversations."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(fetchConversations);
  }, [conversationRevision, fetchConversations]);

  const filteredConversations = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return conversations;
    return conversations.filter((conversation) =>
      [
        conversation.property?.title,
        conversation.property?.location?.city,
        conversation.otherParticipant?.name,
        conversation.lastMessage?.message,
      ]
        .filter(Boolean)
        .some((value) => value.toLowerCase().includes(query))
    );
  }, [conversations, search]);

  return (
    <main className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-5xl px-4 py-9 sm:px-6">
        <div className="mb-6">
          <p className="text-sm font-bold uppercase tracking-[0.16em] text-orange-600">
            Your messages
          </p>
          <h1 className="mt-2 text-3xl font-extrabold text-slate-900">
            My Inquiries
          </h1>
          <p className="mt-2 text-slate-600">
            Continue conversations with property landlords.
          </p>
        </div>

        <label className="mb-5 block">
          <span className="sr-only">Search conversations</span>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by property or landlord"
            className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
          />
        </label>

        {error && (
          <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-red-700">
            {error}
          </p>
        )}

        {loading ? (
          <p className="rounded-xl bg-white py-12 text-center text-slate-500">
            Loading conversations...
          </p>
        ) : filteredConversations.length === 0 ? (
          <section className="rounded-2xl border border-slate-200 bg-white px-6 py-14 text-center shadow-sm">
            <h2 className="text-xl font-bold text-slate-900">
              {search ? "No matching conversations" : "No inquiries yet"}
            </h2>
            <p className="mt-2 text-slate-600">
              {search
                ? "Try another property or landlord name."
                : "Your property inquiries and messages will appear here."}
            </p>
          </section>
        ) : (
          <div className="space-y-4">
            {filteredConversations.map((conversation) => (
              <ConversationCard key={conversation._id} inquiry={conversation} />
            ))}
          </div>
        )}
      </div>
    </main>
  );
}

export default MyInquiries;
