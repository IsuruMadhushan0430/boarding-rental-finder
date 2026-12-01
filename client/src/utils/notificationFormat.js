export const getNotificationPath = (notification) => {
  if (
    typeof notification.targetUrl === "string" &&
    notification.targetUrl.startsWith("/") &&
    !notification.targetUrl.startsWith("//")
  ) {
    return notification.targetUrl;
  }

  const inquiryId =
    typeof notification.relatedInquiry === "object"
      ? notification.relatedInquiry?._id
      : notification.relatedInquiry;
  const appointmentId =
    typeof notification.relatedAppointment === "object"
      ? notification.relatedAppointment?._id
      : notification.relatedAppointment;
  const propertyId =
    typeof notification.relatedProperty === "object"
      ? notification.relatedProperty?._id
      : notification.relatedProperty;

  if (appointmentId) return `/appointments/${appointmentId}`;
  if (inquiryId) return `/conversations/${inquiryId}`;
  if (propertyId) return `/properties/${propertyId}`;
  return "/notifications";
};

export const formatRelativeTime = (dateValue) => {
  const elapsedSeconds = Math.round(
    (new Date(dateValue).getTime() - Date.now()) / 1000
  );
  const units = [
    ["year", 31536000],
    ["month", 2592000],
    ["week", 604800],
    ["day", 86400],
    ["hour", 3600],
    ["minute", 60],
    ["second", 1],
  ];
  const [unit, secondsPerUnit] =
    units.find(([, seconds]) => Math.abs(elapsedSeconds) >= seconds) ||
    units[units.length - 1];

  return new Intl.RelativeTimeFormat(undefined, { numeric: "auto" }).format(
    Math.round(elapsedSeconds / secondsPerUnit),
    unit
  );
};
