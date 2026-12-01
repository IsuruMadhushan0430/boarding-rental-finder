import { Link } from "react-router-dom";
import {
  appointmentStatusClass,
  appointmentStatusLabel,
  formatAppointmentDateTime,
  getPropertyImageUrl,
} from "../../utils/appointmentFormat";

function AppointmentCard({ appointment, role, children }) {
  const property = appointment.property || {};
  const otherParticipant =
    role === "landlord" ? appointment.seeker : appointment.landlord;
  const scheduledDate =
    appointment.confirmedDateTime || appointment.preferredDateTime;
  const image = property.images?.[0];

  return (
    <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col sm:flex-row">
        <div className="h-48 shrink-0 bg-slate-100 sm:h-auto sm:w-56">
          {image ? (
            <img
              src={getPropertyImageUrl(image)}
              alt={property.title || "Property"}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full min-h-40 items-center justify-center text-sm text-slate-400">
              No property image
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1 p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-orange-600">
                Property viewing
              </p>
              <h2 className="mt-1 text-xl font-bold text-slate-900">
                {property.title || "Property"}
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                {[property.location?.city, property.location?.district]
                  .filter(Boolean)
                  .join(", ") || "Location not available"}
              </p>
            </div>
            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${appointmentStatusClass(appointment.status)}`}
            >
              {appointmentStatusLabel(appointment.status)}
            </span>
          </div>

          <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                {appointment.confirmedDateTime
                  ? "Confirmed time"
                  : "Requested time"}
              </p>
              <p className="mt-1 font-semibold text-slate-900">
                {formatAppointmentDateTime(scheduledDate)}
              </p>
              {appointment.proposedDateTime && (
                <p className="mt-2 text-orange-800">
                  Alternative:{" "}
                  {formatAppointmentDateTime(appointment.proposedDateTime)}
                </p>
              )}
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                {role === "landlord" ? "Seeker" : "Landlord"}
              </p>
              <p className="mt-1 font-semibold text-slate-900">
                {otherParticipant?.name || "Participant"}
              </p>
              <p className="mt-1 text-slate-600">
                {appointment.viewingType === "virtual"
                  ? "Virtual viewing"
                  : "In-person viewing"}
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-semibold text-blue-800">
              Rs. {Number(property.price || 0).toLocaleString("en-LK")} / month
            </p>
            <Link
              to={`/appointments/${appointment._id}`}
              className="rounded-lg border border-blue-700 px-4 py-2 text-sm font-semibold text-blue-700 transition hover:bg-blue-50"
            >
              Appointment details
            </Link>
          </div>

          {children && <div className="mt-5 border-t border-slate-100 pt-4">{children}</div>}
        </div>
      </div>
    </article>
  );
}

export default AppointmentCard;
