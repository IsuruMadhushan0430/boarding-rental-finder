import { useCallback, useEffect, useMemo, useState } from "react";
import AppointmentCard from "../components/appointments/AppointmentCard";
import AppointmentDecisionModal from "../components/appointments/AppointmentDecisionModal";
import StatCard from "../components/StatCard";
import { useSocket } from "../context/SocketContext";
import {
  completeAppointment,
  getReceivedAppointments,
  respondToAppointment,
} from "../services/appointmentService";

const filters = [
  { value: "all", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "scheduled", label: "Scheduled" },
  { value: "closed", label: "Completed / closed" },
];

function LandlordAppointments() {
  const { notificationRevision } = useSocket();
  const [appointments, setAppointments] = useState([]);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);
  const [dialog, setDialog] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const fetchAppointments = useCallback(async () => {
    try {
      const response = await getReceivedAppointments();
      setAppointments(response.appointments || []);
      setError("");
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Unable to load received appointments."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(fetchAppointments);
  }, [fetchAppointments, notificationRevision]);

  const runAction = async (appointmentId, action, throwOnError = false) => {
    try {
      setUpdatingId(appointmentId);
      setError("");
      setNotice("");
      const response = await respondToAppointment(appointmentId, action);
      setNotice(response.warning || response.message);
      await fetchAppointments();
      return response;
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Unable to update this appointment."
      );
      if (throwOnError) throw requestError;
      return undefined;
    } finally {
      setUpdatingId(null);
    }
  };

  const handleComplete = async (appointment) => {
    try {
      setUpdatingId(appointment._id);
      setError("");
      setNotice("");
      const response = await completeAppointment(appointment._id);
      setNotice(response.warning || response.message);
      await fetchAppointments();
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Unable to mark the viewing complete."
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const pending = appointments.filter(
    (appointment) => appointment.status === "pending"
  ).length;
  const scheduled = appointments.filter((appointment) =>
    ["accepted", "confirmed", "reschedule_requested"].includes(
      appointment.status
    )
  ).length;
  const completed = appointments.filter(
    (appointment) => appointment.status === "completed"
  ).length;

  const filteredAppointments = useMemo(() => {
    const query = search.trim().toLowerCase();
    return appointments.filter((appointment) => {
      let matchesFilter = true;
      if (filter === "pending") matchesFilter = appointment.status === "pending";
      if (filter === "scheduled") {
        matchesFilter = [
          "accepted",
          "confirmed",
          "reschedule_requested",
        ].includes(appointment.status);
      }
      if (filter === "closed") {
        matchesFilter = [
          "completed",
          "declined",
          "cancelled",
        ].includes(appointment.status);
      }
      const matchesSearch =
        !query ||
        [
          appointment.property?.title,
          appointment.property?.location?.city,
          appointment.seeker?.name,
          appointment.seeker?.phone,
          appointment.seeker?.email,
        ]
          .filter(Boolean)
          .some((value) => value.toLowerCase().includes(query));
      return matchesFilter && matchesSearch;
    });
  }, [appointments, filter, search]);

  return (
    <main className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-sm font-bold uppercase tracking-[0.16em] text-orange-600">
              Landlord schedule
            </p>
            <h1 className="mt-2 text-3xl font-extrabold text-slate-900">
              Viewing Appointments
            </h1>
            <p className="mt-2 text-slate-600">
              Review requests, confirm a time, or suggest an alternative.
            </p>
          </div>
          <button
            type="button"
            onClick={fetchAppointments}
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
          <p role="status" className="mb-4 rounded-lg bg-emerald-50 p-3 text-emerald-800">
            {notice}
          </p>
        )}

        <div className="mb-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard title="Total Requests" value={appointments.length} icon="message" tone="blue" />
          <StatCard title="Pending" value={pending} icon="clock" tone="amber" />
          <StatCard title="Scheduled" value={scheduled} icon="check" tone="green" />
          <StatCard title="Completed" value={completed} icon="archive" tone="slate" />
        </div>

        <label className="mb-5 block">
          <span className="sr-only">Search appointments</span>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by property, seeker, email or phone"
            className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
          />
        </label>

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
            <h2 className="text-xl font-bold text-slate-900">
              {appointments.length ? "No matching appointments" : "No viewing requests yet"}
            </h2>
            <p className="mt-2 text-slate-600">
              New property viewing requests will appear here.
            </p>
          </section>
        ) : (
          <div className="space-y-4">
            {filteredAppointments.map((appointment) => {
              const updating = updatingId === appointment._id;
              return (
                <AppointmentCard
                  key={appointment._id}
                  appointment={appointment}
                  role="landlord"
                >
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                    <div className="space-y-1 text-sm text-slate-600">
                      <p>
                        <strong className="text-slate-800">Seeker:</strong>{" "}
                        {appointment.seeker?.name || "Seeker"}
                      </p>
                      {appointment.seeker?.email && (
                        <p>
                          <a
                            href={`mailto:${appointment.seeker.email}`}
                            className="text-blue-700 hover:underline"
                          >
                            {appointment.seeker.email}
                          </a>
                        </p>
                      )}
                      {appointment.seeker?.phone && (
                        <p>
                          <a
                            href={`tel:${appointment.seeker.phone}`}
                            className="text-blue-700 hover:underline"
                          >
                            {appointment.seeker.phone}
                          </a>
                        </p>
                      )}
                      {appointment.message && (
                        <p className="pt-2">
                          <strong className="text-slate-800">Message:</strong>{" "}
                          {appointment.message}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {appointment.status === "pending" && (
                        <>
                          <button
                            type="button"
                            disabled={updating}
                            onClick={() =>
                              runAction(appointment._id, { action: "accept" })
                            }
                            className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                          >
                            {updating ? "Updating..." : "Accept time"}
                          </button>
                          <button
                            type="button"
                            disabled={updating}
                            onClick={() =>
                              setDialog({ appointment, mode: "propose" })
                            }
                            className="rounded-lg border border-orange-300 px-4 py-2 text-sm font-semibold text-orange-800 hover:bg-orange-50 disabled:opacity-50"
                          >
                            Suggest another time
                          </button>
                          <button
                            type="button"
                            disabled={updating}
                            onClick={() =>
                              setDialog({ appointment, mode: "decline" })
                            }
                            className="rounded-lg border border-red-200 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                          >
                            Decline
                          </button>
                        </>
                      )}
                      {appointment.status === "accepted" && (
                        <>
                          <button
                            type="button"
                            disabled={updating}
                            onClick={() =>
                              setDialog({ appointment, mode: "propose" })
                            }
                            className="rounded-lg border border-orange-300 px-4 py-2 text-sm font-semibold text-orange-800 hover:bg-orange-50 disabled:opacity-50"
                          >
                            Suggest another time
                          </button>
                          <button
                            type="button"
                            disabled={updating}
                            onClick={() => handleComplete(appointment)}
                            className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                          >
                            Mark completed
                          </button>
                        </>
                      )}
                      {appointment.status === "confirmed" && (
                        <button
                          type="button"
                          disabled={updating}
                          onClick={() => handleComplete(appointment)}
                          className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                        >
                          Mark completed
                        </button>
                      )}
                      {appointment.status === "reschedule_requested" && (
                        <p className="rounded-lg bg-orange-50 px-3 py-2 text-sm text-orange-900">
                          Waiting for the seeker to respond to the proposed time.
                        </p>
                      )}
                    </div>
                  </div>
                </AppointmentCard>
              );
            })}
          </div>
        )}
      </div>

      {dialog && (
        <AppointmentDecisionModal
          mode={dialog.mode}
          onClose={() => setDialog(null)}
          onSubmit={(data) =>
            runAction(dialog.appointment._id, data, true)
          }
        />
      )}
    </main>
  );
}

export default LandlordAppointments;
