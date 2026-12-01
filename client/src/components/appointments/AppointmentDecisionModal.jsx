import { useState } from "react";
import AppointmentTimeFields from "./AppointmentTimeFields";
import {
  getSriLankaDateOffset,
  toSriLankaDateTimeIso,
} from "../../utils/appointmentFormat";

function AppointmentDecisionModal({ mode, onClose, onSubmit }) {
  const [date, setDate] = useState(getSriLankaDateOffset(1));
  const [time, setTime] = useState("10:00");
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const isDecline = mode === "decline";

  const handleTimeChange = (field, value) => {
    if (field === "date") setDate(value);
    if (field === "time") setTime(value);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    try {
      setLoading(true);
      if (isDecline) {
        await onSubmit({ action: "decline", declineReason: reason.trim() });
      } else {
        await onSubmit({
          action: "propose",
          proposedDateTime: toSriLankaDateTimeIso(date, time),
          landlordNote: note.trim(),
        });
      }
      onClose();
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          requestError.message ||
          "Unable to update this appointment."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[1100] flex items-center justify-center bg-slate-950/60 p-4">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="appointment-decision-title"
        className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-7"
      >
        <h2
          id="appointment-decision-title"
          className="text-2xl font-bold text-slate-900"
        >
          {isDecline ? "Decline viewing request" : "Suggest another time"}
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          {isDecline
            ? "Share a brief reason with the seeker."
            : "Choose a Sri Lanka time. The existing confirmed time remains reserved until the seeker responds."}
        </p>
        {error && (
          <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          {isDecline ? (
            <label className="block text-sm font-medium text-slate-700">
              Reason
              <textarea
                rows="4"
                maxLength={500}
                required
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2.5"
              />
            </label>
          ) : (
            <>
              <AppointmentTimeFields
                date={date}
                time={time}
                onChange={handleTimeChange}
                prefix="alternative-viewing"
              />
              <label className="block text-sm font-medium text-slate-700">
                Note to seeker (optional)
                <textarea
                  rows="3"
                  maxLength={1000}
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2.5"
                />
              </label>
            </>
          )}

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
              {loading
                ? "Updating..."
                : isDecline
                  ? "Decline request"
                  : "Send alternative time"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export default AppointmentDecisionModal;
