import { useEffect, useState } from "react";
import { getAuditLogs } from "../services/auditLogService";

const actions = [
  "AUTH_LOGIN_SUCCESS",
  "AUTH_LOGIN_FAILED",
  "USER_REGISTERED",
  "PROPERTY_SUBMITTED_FOR_APPROVAL",
  "PROPERTY_UPDATED",
  "PROPERTY_DELETED",
  "PROPERTY_APPROVED",
  "PROPERTY_REJECTED",
  "PROPERTY_AVAILABILITY_CHANGED",
  "LANDLORD_VERIFICATION_SUBMITTED",
  "LANDLORD_VERIFICATION_UPDATED",
  "LANDLORD_VERIFICATION_UNDER_REVIEW",
  "LANDLORD_VERIFICATION_APPROVED",
  "LANDLORD_VERIFICATION_REJECTED",
  "LANDLORD_VERIFICATION_RESUBMISSION_REQUESTED",
  "LANDLORD_VERIFICATION_DOCUMENT_VIEWED",
  "APPOINTMENT_REQUESTED",
  "APPOINTMENT_ACCEPTED",
  "APPOINTMENT_DECLINED",
  "APPOINTMENT_ALTERNATIVE_PROPOSED",
  "APPOINTMENT_ALTERNATIVE_ACCEPTED",
  "APPOINTMENT_ALTERNATIVE_REJECTED",
  "APPOINTMENT_CANCELLED",
  "APPOINTMENT_COMPLETED",
  "USER_SUSPENDED",
  "USER_REACTIVATED",
  "REPORT_SUBMITTED",
  "REPORT_REVIEWED",
];

function AdminAuditLogs() {
  const [filters, setFilters] = useState({
    action: "",
    entityType: "",
    actor: "",
    startDate: "",
    endDate: "",
  });
  const [appliedFilters, setAppliedFilters] = useState({});
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ logs: [], pagination: {} });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getAuditLogs({ ...appliedFilters, page, limit: 20 })
      .then((response) => {
        if (active) setData(response);
      })
      .catch((requestError) => {
        if (active) {
          setError(
            requestError.response?.data?.message ||
              "Unable to load audit events."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [appliedFilters, page]);

  const applyFilters = (event) => {
    event.preventDefault();
    setLoading(true);
    setError("");
    const next = Object.fromEntries(
      Object.entries(filters).filter(([, value]) => value)
    );
    setAppliedFilters(next);
    setPage(1);
  };

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6 lg:py-12">
      <div className="mx-auto max-w-7xl">
        <header className="mb-7">
          <p className="text-sm font-semibold uppercase tracking-wide text-orange-600">
            Administration
          </p>
          <h1 className="mt-2 text-3xl font-bold text-slate-900">Audit log</h1>
          <p className="mt-2 text-slate-600">
            Read-only history of account, listing, review, and appointment actions.
          </p>
        </header>

        <form
          onSubmit={applyFilters}
          className="mb-6 grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-2 lg:grid-cols-5"
        >
          <label className="text-sm font-medium text-slate-700">
            Action
            <select
              value={filters.action}
              onChange={(event) =>
                setFilters((current) => ({ ...current, action: event.target.value }))
              }
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
            >
              <option value="">All actions</option>
              {actions.map((action) => (
                <option key={action} value={action}>
                  {action.replaceAll("_", " ").toLowerCase()}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium text-slate-700">
            Entity
            <select
              value={filters.entityType}
              onChange={(event) =>
                setFilters((current) => ({ ...current, entityType: event.target.value }))
              }
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
            >
              <option value="">All entities</option>
              {["User", "Property", "Appointment", "Inquiry", "LandlordVerification", "Report"].map(
                (entity) => (
                  <option key={entity} value={entity}>
                    {entity.replace("LandlordVerification", "Landlord verification")}
                  </option>
                )
              )}
            </select>
          </label>
          <label className="text-sm font-medium text-slate-700">
            Actor name or ID
            <input
              maxLength={100}
              value={filters.actor}
              onChange={(event) =>
                setFilters((current) => ({ ...current, actor: event.target.value }))
              }
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </label>
          <label className="text-sm font-medium text-slate-700">
            From
            <input
              type="date"
              value={filters.startDate}
              onChange={(event) =>
                setFilters((current) => ({ ...current, startDate: event.target.value }))
              }
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </label>
          <label className="text-sm font-medium text-slate-700">
            To
            <input
              type="date"
              value={filters.endDate}
              onChange={(event) =>
                setFilters((current) => ({ ...current, endDate: event.target.value }))
              }
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </label>
          <div className="flex gap-2 sm:col-span-2 lg:col-span-5">
            <button
              type="submit"
              className="rounded-lg bg-blue-800 px-5 py-2.5 font-semibold text-white hover:bg-blue-900"
            >
              Apply filters
            </button>
            <button
              type="button"
              onClick={() => {
                setFilters({ action: "", entityType: "", actor: "", startDate: "", endDate: "" });
                setAppliedFilters({});
                setPage(1);
                setLoading(true);
                setError("");
              }}
              className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 font-semibold text-slate-700 hover:bg-slate-50"
            >
              Clear
            </button>
          </div>
        </form>

        {error && (
          <p role="alert" className="mb-4 rounded-lg bg-red-50 p-4 text-red-800">
            {error}
          </p>
        )}

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {loading ? (
            <p className="p-8 text-slate-500">Loading audit history...</p>
          ) : data.logs.length === 0 ? (
            <p className="p-8 text-center text-slate-500">
              No audit events match these filters.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.logs.map((log) => (
                <article key={log._id} className="p-5 sm:px-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900">
                        {log.description}
                      </p>
                      <p className="mt-1 text-sm text-slate-600">
                        {log.actor?.name || "System / unavailable user"}
                        {log.actorRole ? ` · ${log.actorRole}` : ""}
                        {" · "}
                        {log.action.replaceAll("_", " ").toLowerCase()}
                      </p>
                    </div>
                    <time className="text-xs text-slate-500">
                      {new Date(log.createdAt).toLocaleString()}
                    </time>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded-full bg-slate-100 px-3 py-1 font-semibold text-slate-700">
                      {log.entityType}
                    </span>
                    {log.entityId && (
                      <span className="font-mono text-slate-500">{log.entityId}</span>
                    )}
                  </div>
                  {Object.keys(log.metadata || {}).length > 0 && (
                    <pre className="mt-3 overflow-x-auto rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
                      {JSON.stringify(log.metadata, null, 2)}
                    </pre>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>

        {!loading && data.pagination?.totalPages > 1 && (
          <div className="mt-5 flex items-center justify-between">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => {
                setLoading(true);
                setPage((current) => current - 1);
              }}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 font-semibold text-slate-700 disabled:opacity-50"
            >
              Previous
            </button>
            <span className="text-sm text-slate-600">
              Page {data.pagination.page} of {data.pagination.totalPages} ·{" "}
              {data.pagination.total} events
            </span>
            <button
              type="button"
              disabled={page >= data.pagination.totalPages}
              onClick={() => {
                setLoading(true);
                setPage((current) => current + 1);
              }}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 font-semibold text-slate-700 disabled:opacity-50"
            >
              Next
            </button>
          </div>
        )}
      </div>
    </main>
  );
}

export default AdminAuditLogs;
