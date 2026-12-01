import { useCallback, useEffect, useMemo, useState } from "react";
import StatCard from "../components/StatCard";
import ConversationCard from "../components/chat/ConversationCard";
import { useSocket } from "../context/SocketContext";
import {
  getConversations,
} from "../services/messageService";
import { updateInquiryStatus } from "../services/inquiryService";

const statuses = ["All", "Pending", "Responded", "Closed"];

function LandlordInquiries() {
  const { conversationRevision } = useSocket();
  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [updatingId, setUpdatingId] = useState(null);
  const [filter, setFilter] = useState("All");
  const [search, setSearch] = useState("");

  const fetchConversations = useCallback(async () => {
    try {
      const response = await getConversations({ limit: 50 });
      setConversations(response.conversations || []);
      setError("");
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Unable to load inquiries."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(fetchConversations);
  }, [conversationRevision, fetchConversations]);

  const handleStatusChange = async (id, status) => {
    try {
      setUpdatingId(id);
      setError("");
      setNotice("");

      const response = await updateInquiryStatus(id, status);
      setConversations((previous) =>
        previous.map((conversation) =>
          conversation._id === id
            ? { ...conversation, status }
            : conversation
        )
      );
      if (response.warning) setNotice(response.warning);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Failed to update inquiry status."
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const pending = conversations.filter(
    (conversation) => conversation.status === "Pending"
  ).length;
  const responded = conversations.filter(
    (conversation) => conversation.status === "Responded"
  ).length;
  const closed = conversations.filter(
    (conversation) => conversation.status === "Closed"
  ).length;

  const filteredConversations = useMemo(() => {
    const query = search.trim().toLowerCase();
    return conversations.filter((conversation) => {
      const matchesStatus =
        filter === "All" || conversation.status === filter;
      const matchesSearch =
        !query ||
        [
          conversation.property?.title,
          conversation.property?.location?.city,
          conversation.otherParticipant?.name,
          conversation.phone,
          conversation.lastMessage?.message,
        ]
          .filter(Boolean)
          .some((value) => value.toLowerCase().includes(query));
      return matchesStatus && matchesSearch;
    });
  }, [conversations, filter, search]);

  if (loading && conversations.length === 0) {
    return <p className="p-6 text-slate-600">Loading inquiries...</p>;
  }

  return (
    <main className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-sm font-bold uppercase tracking-[0.16em] text-orange-600">
              Landlord inbox
            </p>
            <h1 className="mt-2 text-3xl font-extrabold text-slate-900">
              Received Inquiries
            </h1>
            <p className="mt-2 text-slate-600">
              Manage requests and reply to prospective tenants.
            </p>
          </div>
          <button
            type="button"
            onClick={fetchConversations}
            className="rounded-xl border border-slate-300 bg-white px-4 py-3 font-semibold text-slate-700 hover:bg-slate-100"
          >
            Refresh
          </button>
        </div>

        {error && (
          <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-red-700">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="mb-4 rounded-lg bg-amber-50 p-3 text-amber-800">
            {notice}
          </p>
        )}

        <div className="mb-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard title="Total Inquiries" value={conversations.length} icon="message" tone="blue" />
          <StatCard title="Pending" value={pending} icon="clock" tone="amber" />
          <StatCard title="Responded" value={responded} icon="check" tone="green" />
          <StatCard title="Closed" value={closed} icon="archive" tone="slate" />
        </div>

        <label className="mb-5 block">
          <span className="sr-only">Search conversations</span>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by property, seeker, phone or message"
            className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
          />
        </label>

        <div className="mb-5 flex flex-wrap gap-2">
          {statuses.map((status) => (
            <button
              type="button"
              key={status}
              onClick={() => setFilter(status)}
              className={`rounded-full border px-4 py-2 text-sm font-medium ${
                filter === status
                  ? "border-blue-700 bg-blue-700 text-white"
                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
              }`}
            >
              {status}
            </button>
          ))}
        </div>

        {filteredConversations.length === 0 ? (
          <section className="rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center">
            <h2 className="font-semibold text-slate-900">
              No inquiries found
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Inquiries matching your filters will appear here.
            </p>
          </section>
        ) : (
          <div className="space-y-4">
            {filteredConversations.map((conversation) => (
              <ConversationCard
                key={conversation._id}
                inquiry={conversation}
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                  <div className="space-y-1 text-sm text-slate-600">
                    <p>
                      <strong className="text-slate-800">Seeker:</strong>{" "}
                      {conversation.name ||
                        conversation.otherParticipant?.name ||
                        "Seeker"}
                    </p>
                    {conversation.phone && (
                      <p>
                        <strong className="text-slate-800">Phone:</strong>{" "}
                        <a
                          href={`tel:${conversation.phone}`}
                          className="text-blue-700 hover:underline"
                        >
                          {conversation.phone}
                        </a>
                      </p>
                    )}
                  </div>
                  <label className="text-sm font-medium text-slate-700">
                    Update status
                    <select
                      value={conversation.status}
                      disabled={updatingId === conversation._id}
                      onChange={(event) =>
                        handleStatusChange(conversation._id, event.target.value)
                      }
                      className="mt-1 block w-full rounded-lg border border-slate-300 bg-white p-2 disabled:opacity-60 sm:min-w-44"
                    >
                      <option value="Pending">Pending</option>
                      <option value="Responded">Responded</option>
                      <option value="Closed">Closed</option>
                    </select>
                    {updatingId === conversation._id && (
                      <span className="mt-1 block text-xs text-slate-500">
                        Updating...
                      </span>
                    )}
                  </label>
                </div>
              </ConversationCard>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}

export default LandlordInquiries;
