import {
  getSriLankaCurrentTime,
  getSriLankaToday,
} from "../../utils/appointmentFormat";

function AppointmentTimeFields({ date, time, onChange, prefix = "appointment" }) {
  const today = getSriLankaToday();
  const dateId = `${prefix}-date`;
  const timeId = `${prefix}-time`;

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <label className="block text-sm font-medium text-slate-700" htmlFor={dateId}>
        Date
        <input
          id={dateId}
          type="date"
          value={date}
          min={today}
          onChange={(event) => onChange("date", event.target.value)}
          required
          className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5"
        />
      </label>
      <label className="block text-sm font-medium text-slate-700" htmlFor={timeId}>
        Time (Sri Lanka)
        <input
          id={timeId}
          type="time"
          value={time}
          min={date === today ? getSriLankaCurrentTime() : undefined}
          step="900"
          onChange={(event) => onChange("time", event.target.value)}
          required
          className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5"
        />
      </label>
    </div>
  );
}

export default AppointmentTimeFields;
