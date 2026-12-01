import { Link } from "react-router-dom";

const imageUrlFor = (property) => {
  const image = property?.images?.[0];
  if (!image) return null;
  const imageId = typeof image === "object" ? image._id : image;
  return `${import.meta.env.VITE_API_URL}/api/images/${imageId}`;
};

const ConversationCard = ({ inquiry, children }) => {
  const imageUrl = imageUrlFor(inquiry.property);
  const latestMessage = inquiry.lastMessage;

  return (
    <article
      className={`rounded-2xl border bg-white p-4 shadow-sm transition hover:shadow-md sm:p-5 ${
        inquiry.unreadCount > 0
          ? "border-blue-200 ring-1 ring-blue-100"
          : "border-slate-200"
      }`}
    >
      <div className="flex flex-col gap-4 sm:flex-row">
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={inquiry.property?.title || "Property"}
            className="h-28 w-full rounded-xl object-cover sm:h-24 sm:w-32"
          />
        ) : (
          <div className="flex h-28 w-full items-center justify-center rounded-xl bg-slate-100 text-sm text-slate-500 sm:h-24 sm:w-32">
            No image
          </div>
        )}

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <h2 className="truncate text-lg font-bold text-slate-900">
                {inquiry.property?.title || "Property unavailable"}
              </h2>
              <p className="text-sm text-slate-500">
                {inquiry.property?.location?.city || "Location unavailable"}
                {inquiry.otherParticipant?.name
                  ? ` · ${inquiry.otherParticipant.name}`
                  : ""}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
                {inquiry.status}
              </span>
              {inquiry.unreadCount > 0 && (
                <span className="rounded-full bg-orange-500 px-2.5 py-1 text-xs font-bold text-white">
                  {inquiry.unreadCount} unread
                </span>
              )}
            </div>
          </div>

          <p className="mt-3 line-clamp-2 text-sm text-slate-700">
            <span className="font-semibold">
              {latestMessage?.sender?.name || "Message"}:
            </span>{" "}
            {latestMessage?.message || "Start the conversation"}
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <time className="text-xs text-slate-500">
              {latestMessage?.createdAt
                ? new Date(latestMessage.createdAt).toLocaleString()
                : new Date(inquiry.createdAt).toLocaleString()}
            </time>
            <Link
              to={`/conversations/${inquiry._id}`}
              className="rounded-lg bg-[#073763] px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-900"
            >
              Open Conversation
            </Link>
          </div>
        </div>
      </div>

      {children && <div className="mt-4 border-t border-slate-100 pt-4">{children}</div>}
    </article>
  );
};

export default ConversationCard;
