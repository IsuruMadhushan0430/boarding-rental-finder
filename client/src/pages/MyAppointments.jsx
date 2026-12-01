import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import AppointmentCard from "../components/appointments/AppointmentCard";
import { useSocket } from "../context/SocketContext";
import {
  cancelAppointment,
  getMyAppointments,
  respondToAlternative,
} from "../services/appointmentService";

const filters = [
  { value: "all", label: "All appointments" },
  { value: "action", label: "Needs my response" },
  { value: "confirmed", label: "Confirmed / accepted" },
  { value: "closed", label: "Past / closed" },
];

function MyAppointments() {
  const { notificationRevision } = useSocket();
  const [appointments, setAppointments] = useState([]);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const fetchAppointments = useCallback(async () => {
    try {
      const response = await getMyAppointments();
      setAppointments(response.appointments || []);
      setError("");
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Unable to load your appointments."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(fetchAppointments);
  }, [fetchAppointments, notificationRevision]);

  const handleAlternative = async (appointment, action) => {
    try {
      setUpdatingId(appointment._id);
      setError("");
      setNotice("");
      const response = await respondToAlternative(appointment._id, action);
      setNotice(response.warning || response.message);
      await fetchAppointments();
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Unable to respond to the alternative time."
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const handleCancel = async (appointment) => {
    if (!window.confirm("Cancel this viewing appointment?")) return;
    try {
      setUpdatingId(appointment._id);
      setError("");
      setNotice("");
      const response = await cancelAppointment(appointment._id);
      setNotice(response.warning || response.message);
      await fetchAppointments();
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Unable to cancel this appointment."
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const filteredAppointments = useMemo(
    () =>
      appointments.filter((appointment) => {
        if (filter === "action") {
          return (
            appointment.status === "pending" ||
            appointment.status === "reschedule_requested"
          );
        }
        if (filter === "confirmed") {
          return ["accepted", "confirmed"].includes(appointment.status);
        }
        if (filter === "closed") {
          return [
            "declined",
            "cancelled",
            "completed",
          ].includes(appointment.status);
        }
        return true;
      }),
    [appointments, filter]
  );

  return (
    <main className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-6xl px-4 py-9 sm:px-6">
        <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-sm font-bold uppercase tracking-[0.16em] text-orange-600">
              Viewing schedule
            </p>
            <h1 className="mt-2 text-3xl font-extrabold text-slate-900">
              My Appointments
            </h1>
            <p className="mt-2 text-slate-600">
              Track landlord responses and manage your property viewings.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/properties"
              className="rounded-xl bg-blue-700 px-4 py-3 font-semibold text-white hover:bg-blue-800"
            >
              Find a property
            </Link>
            <button
              type="button"
              onClick={fetchAppointments}
              className="rounded-xl border border-slate-300 bg-white px-4 py-3 font-semibold text-slate-700 hover:bg-slate-100"
            >
              Refresh
            </button>
          </div>
        </div>

        {error && (
          <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-red-700">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="mb-4 rounded-lg bg-emerald-50 p-3 text-emerald-800">
            {notice}
          </p>
        )}

        <div className="mb-5 flex flex-wrap gap-2">
          {filters.map((item) => (
            <button
              type="button"
              key={item.value}
              onClick={() => setFilter(item.value)}
              className={`rounded-full border px-4 py-2 text-sm font-medium ${
                filter === item.value
                  ? "border-blue-700 bg-blue-700 text-white"
                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="rounded-2xl bg-white py-14 text-center text-slate-500">
            Loading appointments...
          </div>
        ) : filteredAppointments.length === 0 ? (
          <section className="rounded-2xl border border-slate-200 bg-white px-6 py-14 text-center shadow-sm">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-blue-50 text-blue-700">
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                className="h-7 w-7"
              >
                <rect x="3" y="5" width="18" height="16" rx="2" />
                <path d="M16 3v4M8 3v4M3 10h18M12 13v4l2 1" />
              </svg>
            </div>
            <h2 className="mt-4 text-xl font-bold text-slate-900">
              {appointments.length ? "No appointments in this view" : "No viewing appointments yet"}
            </h2>
            <p className="mx-auto mt-2 max-w-lg text-slate-600">
              {appointments.length
                ? "Choose another filter to see your viewing schedule."
                : "Request a viewing from any available property details page. Your requests and landlord updates will appear here."}
            </p>
            {!appointments.length && (
              <Link
                to="/properties"
                className="mt-5 inline-flex rounded-xl bg-orange-500 px-5 py-3 font-semibold text-white hover:bg-orange-600"
              >
                Browse properties
              </Link>
            )}
          </section>
        ) : (
          <div className="space-y-4">
            {filteredAppointments.map((appointment) => {
              const isActive = [
                "pending",
                "accepted",
                "reschedule_requested",
                "confirmed",
              ].includes(appointment.status);
              const updating = updatingId === appointment._id;

              return (
                <AppointmentCard
                  key={appointment._id}
                  appointment={appointment}
                  role="seeker"
                >
                  {appointment.status === "reschedule_requested" && (
                    <div className="mb-4 rounded-xl border border-orange-200 bg-orange-50 p-4">
                      <p className="font-semibold text-orange-950">
                        The landlord suggested a different time.
                      </p>
                      {appointment.landlordNote && (
                        <p className="mt-1 text-sm text-orange-900">
                          {appointment.landlordNote}
                        </p>
                      )}
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={updating}
                          onClick={() => handleAlternative(appointment, "accept")}
                          className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                        >
                          {updating ? "Updating..." : "Accept new time"}
                        </button>
                        <button
                          type="button"
                          disabled={updating}
                          onClick={() => handleAlternative(appointment, "reject")}
                          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                        >
                          Decline new time
                        </button>
                      </div>
                    </div>
                  )}
                  {appointment.message && (
                    <p className="mb-4 text-sm text-slate-600">
                      <span className="font-semibold text-slate-800">Your note:</span>{" "}
                      {appointment.message}
                    </p>
                  )}
                  {appointment.declineReason && (
                    <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">
                      Landlord reason: {appointment.declineReason}
                    </p>
                  )}
                  {isActive && (
                    <button
                      type="button"
                      disabled={updating}
                      onClick={() => handleCancel(appointment)}
                      className="rounded-lg border border-red-200 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                    >
                      {updating ? "Cancelling..." : "Cancel appointment"}
                    </button>
                  )}
                </AppointmentCard>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}

export default MyAppointments;
