const APPOINTMENT_TIME_ZONE = "Asia/Colombo";

const getSriLankaParts = (date = new Date()) => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: APPOINTMENT_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  return Object.fromEntries(parts.map(({ type, value }) => [type, value]));
};

export const formatAppointmentDateTime = (value) => {
  if (!value) return "Not scheduled";
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "Invalid date";
  return new Intl.DateTimeFormat("en-LK", {
    timeZone: APPOINTMENT_TIME_ZONE,
    dateStyle: "full",
    timeStyle: "short",
  }).format(date);
};

export const getSriLankaToday = () => {
  const parts = getSriLankaParts();
  return `${parts.year}-${parts.month}-${parts.day}`;
};

export const getSriLankaDateOffset = (days) => {
  const [year, month, day] = getSriLankaToday().split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return [
    date.getUTCFullYear(),
    String(date.getUTCMonth() + 1).padStart(2, "0"),
    String(date.getUTCDate()).padStart(2, "0"),
  ].join("-");
};

export const getSriLankaCurrentTime = () => {
  const parts = getSriLankaParts();
  const roundedMinutes = (Math.floor(Number(parts.minute) / 15) + 1) * 15;
  const currentMinutes = Number(parts.hour) * 60 + roundedMinutes;
  if (currentMinutes >= 24 * 60) return "23:59";
  const hour = Math.floor(currentMinutes / 60) % 24;
  const minute = currentMinutes % 60;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
};

export const toSriLankaDateTimeIso = (date, time) => {
  if (!date || !time) throw new Error("Choose a date and time.");
  const value = new Date(`${date}T${time}:00+05:30`);
  if (!Number.isFinite(value.getTime())) {
    throw new Error("Choose a valid date and time.");
  }
  if (value.getTime() <= Date.now()) {
    throw new Error("Choose a future date and time.");
  }
  if (value.getUTCMinutes() % 15 !== 0) {
    throw new Error("Choose a time in 15-minute increments.");
  }
  return value.toISOString();
};

export const getPropertyImageUrl = (image) => {
  const imageId = typeof image === "object" ? image?._id : image;
  return imageId
    ? `${import.meta.env.VITE_API_URL}/api/images/${imageId}`
    : "";
};

export const appointmentStatusLabel = (status) =>
  ({
    pending: "Pending",
    accepted: "Accepted",
    declined: "Declined",
    reschedule_requested: "Alternative proposed",
    confirmed: "Confirmed",
    cancelled: "Cancelled",
    completed: "Completed",
  })[status] || status;

export const appointmentStatusClass = (status) =>
  ({
    pending: "bg-amber-100 text-amber-800",
    accepted: "bg-blue-100 text-blue-800",
    declined: "bg-red-100 text-red-800",
    reschedule_requested: "bg-orange-100 text-orange-800",
    confirmed: "bg-emerald-100 text-emerald-800",
    cancelled: "bg-slate-200 text-slate-700",
    completed: "bg-green-100 text-green-800",
  })[status] || "bg-slate-100 text-slate-700";
