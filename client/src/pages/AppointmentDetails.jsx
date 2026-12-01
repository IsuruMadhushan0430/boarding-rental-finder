import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  appointmentStatusClass,
  appointmentStatusLabel,
  formatAppointmentDateTime,
  getPropertyImageUrl,
} from "../utils/appointmentFormat";
import { getAppointment } from "../services/appointmentService";

function AppointmentDetails() {
  const { id } = useParams();
  const { user } = useAuth();
  const [appointment, setAppointment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchAppointment = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const response = await getAppointment(id);
      setAppointment(response.appointment);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Unable to load appointment details."
      );
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void Promise.resolve().then(fetchAppointment);
  }, [fetchAppointment]);

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-50 px-4 py-16 text-center text-slate-600">
        Loading appointment details...
      </main>
    );
  }

  if (error || !appointment) {
    return (
      <main className="min-h-screen bg-slate-50 px-4 py-16">
        <section className="mx-auto max-w-2xl rounded-2xl bg-white p-8 text-center shadow-sm">
          <h1 className="text-2xl font-bold text-slate-900">
            Appointment unavailable
          </h1>
          <p role="alert" className="mt-3 text-slate-600">
            {error || "This appointment could not be found."}
          </p>
          <Link
            to={user?.role === "landlord" ? "/landlord/appointments" : "/my-appointments"}
            className="mt-6 inline-flex rounded-xl bg-blue-700 px-5 py-3 font-semibold text-white hover:bg-blue-800"
          >
            Back to appointments
          </Link>
        </section>
      </main>
    );
  }

  const property = appointment.property || {};
  const participant =
    user?.role === "landlord" ? appointment.seeker : appointment.landlord;
  const backPath =
    user?.role === "landlord" ? "/landlord/appointments" : "/my-appointments";
  const image = property.images?.[0];

  return (
    <main className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-5xl px-4 py-9 sm:px-6">
        <Link
          to={backPath}
          className="text-sm font-semibold text-blue-700 hover:underline"
        >
          Back to appointments
        </Link>

        <div className="mt-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <p className="text-sm font-bold uppercase tracking-[0.16em] text-orange-600">
              Appointment details
            </p>
            <h1 className="mt-2 text-3xl font-extrabold text-slate-900">
              {property.title || "Property viewing"}
            </h1>
            <p className="mt-2 text-slate-600">
              {[property.location?.address, property.location?.city, property.location?.district]
                .filter(Boolean)
                .join(", ")}
            </p>
          </div>
          <span
            className={`inline-flex w-fit rounded-full px-4 py-2 text-sm font-semibold ${appointmentStatusClass(appointment.status)}`}
          >
            {appointmentStatusLabel(appointment.status)}
          </span>
        </div>

        <div className="mt-7 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
          <div className="space-y-6">
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              {image ? (
                <img
                  src={getPropertyImageUrl(image)}
                  alt={property.title || "Property"}
                  className="h-64 w-full object-cover sm:h-80"
                />
              ) : (
                <div className="flex h-64 items-center justify-center bg-slate-100 text-slate-500">
                  No property image
                </div>
              )}
              <div className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                <div>
                  <p className="text-xl font-bold text-slate-900">
                    Rs. {Number(property.price || 0).toLocaleString("en-LK")} / month
                  </p>
                  <p className="mt-1 text-sm text-slate-600">
                    {property.propertyType} / {property.roomType}
                  </p>
                </div>
                {property._id && (
                  <Link
                    to={`/properties/${property._id}`}
                    className="rounded-xl border border-blue-700 px-4 py-2.5 text-center font-semibold text-blue-700 hover:bg-blue-50"
                  >
                    View property
                  </Link>
                )}
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <h2 className="text-xl font-bold text-slate-900">Viewing schedule</h2>
              <dl className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <dt className="text-sm text-slate-500">Requested time</dt>
                  <dd className="mt-1 font-semibold text-slate-900">
                    {formatAppointmentDateTime(appointment.preferredDateTime)}
                  </dd>
                </div>
                <div>
                  <dt className="text-sm text-slate-500">Confirmed time</dt>
                  <dd className="mt-1 font-semibold text-slate-900">
                    {formatAppointmentDateTime(appointment.confirmedDateTime)}
                  </dd>
                </div>
                {appointment.proposedDateTime && (
                  <div className="sm:col-span-2">
                    <dt className="text-sm text-slate-500">Alternative proposed</dt>
                    <dd className="mt-1 font-semibold text-orange-800">
                      {formatAppointmentDateTime(appointment.proposedDateTime)}
                    </dd>
                  </div>
                )}
                <div>
                  <dt className="text-sm text-slate-500">Viewing type</dt>
                  <dd className="mt-1 font-semibold capitalize text-slate-900">
                    {appointment.viewingType?.replace("-", " ")}
                  </dd>
                </div>
                <div>
                  <dt className="text-sm text-slate-500">Requested</dt>
                  <dd className="mt-1 font-semibold text-slate-900">
                    {formatAppointmentDateTime(appointment.createdAt)}
                  </dd>
                </div>
              </dl>
            </section>

            {(appointment.message ||
              appointment.landlordNote ||
              appointment.declineReason ||
              appointment.cancellationReason) && (
              <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                <h2 className="text-xl font-bold text-slate-900">Messages and notes</h2>
                {appointment.message && (
                  <p className="rounded-xl bg-slate-50 p-4 text-sm leading-6 text-slate-700">
                    <strong className="block text-slate-900">Seeker message</strong>
                    {appointment.message}
                  </p>
                )}
                {appointment.landlordNote && (
                  <p className="rounded-xl bg-orange-50 p-4 text-sm leading-6 text-orange-950">
                    <strong className="block">Landlord note</strong>
                    {appointment.landlordNote}
                  </p>
                )}
                {appointment.declineReason && (
                  <p className="rounded-xl bg-red-50 p-4 text-sm leading-6 text-red-900">
                    <strong className="block">Decline reason</strong>
                    {appointment.declineReason}
                  </p>
                )}
                {appointment.cancellationReason && (
                  <p className="rounded-xl bg-slate-100 p-4 text-sm leading-6 text-slate-700">
                    <strong className="block">Cancellation reason</strong>
                    {appointment.cancellationReason}
                  </p>
                )}
              </section>
            )}

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <h2 className="text-xl font-bold text-slate-900">Appointment history</h2>
              <ol className="mt-4 space-y-4">
                {(appointment.statusHistory || []).map((item, index) => (
                  <li
                    key={`${item.status}-${item.at}-${index}`}
                    className="flex gap-3"
                  >
                    <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-blue-600" />
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900">
                        {appointmentStatusLabel(item.status)}
                        {item.actor?.name ? ` - ${item.actor.name}` : ""}
                      </p>
                      {item.note && (
                        <p className="mt-1 text-sm text-slate-600">{item.note}</p>
                      )}
                      <p className="mt-1 text-xs text-slate-500">
                        {formatAppointmentDateTime(item.at)}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          </div>

          <aside className="space-y-6">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <h2 className="text-xl font-bold text-slate-900">
                {user?.role === "landlord" ? "Seeker" : "Landlord"}
              </h2>
              <p className="mt-3 text-lg font-semibold text-slate-900">
                {participant?.name || "Participant"}
              </p>
              {user?.role === "landlord" && participant?.email && (
                <a
                  href={`mailto:${participant.email}`}
                  className="mt-2 block break-all text-sm text-blue-700 hover:underline"
                >
                  {participant.email}
                </a>
              )}
              {participant?.phone && (
                <a
                  href={`tel:${participant.phone}`}
                  className="mt-2 block text-sm text-blue-700 hover:underline"
                >
                  {participant.phone}
                </a>
              )}
              {appointment.inquiry?._id && (
                <Link
                  to={`/conversations/${appointment.inquiry._id}`}
                  className="mt-5 inline-flex w-full justify-center rounded-xl border border-blue-700 px-4 py-3 font-semibold text-blue-700 hover:bg-blue-50"
                >
                  Open inquiry conversation
                </Link>
              )}
            </section>
            <p className="rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm leading-6 text-blue-900">
              All appointment times are shown in Sri Lanka time
              (Asia/Colombo).
            </p>
          </aside>
        </div>
      </div>
    </main>
  );
}

export default AppointmentDetails;
