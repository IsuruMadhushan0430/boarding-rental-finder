import { useState } from "react";
import AppointmentTimeFields from "./AppointmentTimeFields";
import { requestAppointment } from "../../services/appointmentService";
import {
  getSriLankaDateOffset,
  toSriLankaDateTimeIso,
} from "../../utils/appointmentFormat";

function RequestViewingModal({ property, onClose, onSuccess }) {
  const [date, setDate] = useState(getSriLankaDateOffset(1));
  const [time, setTime] = useState("10:00");
  const [viewingType, setViewingType] = useState("in-person");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleTimeChange = (field, value) => {
    if (field === "date") setDate(value);
    if (field === "time") setTime(value);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    try {
      setLoading(true);
      const response = await requestAppointment(property._id, {
        preferredDateTime: toSriLankaDateTimeIso(date, time),
        viewingType,
        message: message.trim(),
      });
      onSuccess(response);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          requestError.message ||
          "Unable to send the viewing request."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[1100] flex items-center justify-center bg-slate-950/60 p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !loading) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="request-viewing-title"
        className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-7"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-orange-600">
              Viewing request
            </p>
            <h2
              id="request-viewing-title"
              className="mt-1 text-2xl font-bold text-slate-900"
            >
              Request a property viewing
            </h2>
            <p className="mt-1 text-sm text-slate-600">{property.title}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            aria-label="Close dialog"
            className="rounded-full p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-50"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              className="h-5 w-5"
            >
              <path d="m6 6 12 12M18 6 6 18" />
            </svg>
          </button>
        </div>

        {error && (
          <p role="alert" className="mt-5 rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          <AppointmentTimeFields
            date={date}
            time={time}
            onChange={handleTimeChange}
            prefix="viewing-request"
          />

          <label className="block text-sm font-medium text-slate-700">
            Viewing method
            <select
              value={viewingType}
              onChange={(event) => setViewingType(event.target.value)}
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5"
            >
              <option value="in-person">In person</option>
              <option value="virtual">Virtual</option>
            </select>
          </label>

          <label className="block text-sm font-medium text-slate-700">
            Message to landlord (optional)
            <textarea
              rows="3"
              maxLength={1000}
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              placeholder="Add any details that will help arrange the viewing."
              className="mt-1 block w-full resize-y rounded-lg border border-slate-300 px-3 py-2.5"
            />
            <span className="mt-1 block text-right text-xs text-slate-500">
              {message.length}/1000
            </span>
          </label>

          <p className="text-xs leading-5 text-slate-500">
            Times are interpreted in Sri Lanka time (Asia/Colombo). The landlord
            will confirm the request or suggest another time.
          </p>

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="rounded-xl border border-slate-300 px-5 py-3 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="rounded-xl bg-blue-700 px-5 py-3 font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? "Sending request..." : "Send viewing request"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export default RequestViewingModal;
