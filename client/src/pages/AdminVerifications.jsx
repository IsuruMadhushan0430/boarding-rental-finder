import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getVerifications } from "../services/landlordVerificationService";

const statuses = [
  "pending",
  "under_review",
  "verified",
  "rejected",
  "resubmission_required",
];

const statusLabel = (status) =>
  ({
    pending: "Pending",
    under_review: "Under review",
    verified: "Verified",
    rejected: "Rejected",
    resubmission_required: "Resubmission",
  })[status] || status;

function AdminVerifications() {
  const [status, setStatus] = useState("pending");
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ verifications: [], statusCounts: {}, pagination: {} });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getVerifications({ page, status })
      .then((response) => {
        if (active) setData(response);
      })
      .catch((requestError) => {
        if (active) {
          setError(
            requestError.response?.data?.message ||
              "Unable to load verification applications."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [page, status]);

  const changeStatus = (value) => {
    if (value === status && page === 1) return;
    setLoading(true);
    setError("");
    setStatus(value);
    setPage(1);
  };

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6 lg:py-12">
      <div className="mx-auto max-w-7xl">
        <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-orange-600">
              Administration
            </p>
            <h1 className="mt-2 text-3xl font-bold text-slate-900">
              Landlord verification
            </h1>
            <p className="mt-2 text-slate-600">
              Review identity applications and update verification status.
            </p>
          </div>
          <Link
            to="/admin/audit-logs"
            className="rounded-lg border border-blue-200 bg-white px-4 py-2.5 font-semibold text-blue-800 hover:bg-blue-50"
          >
            View audit log
          </Link>
        </header>

        <section className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-5">
          {statuses.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => changeStatus(item)}
              className={`rounded-xl border p-4 text-left transition ${
                status === item
                  ? "border-blue-700 bg-blue-50 ring-1 ring-blue-700"
                  : "border-slate-200 bg-white hover:border-slate-300"
              }`}
            >
              <span className="block text-xs font-semibold text-slate-500">
                {statusLabel(item)}
              </span>
              <span className="mt-1 block text-2xl font-bold text-slate-900">
                {data.statusCounts?.[item] || 0}
              </span>
            </button>
          ))}
        </section>

        <div className="mb-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => changeStatus("")}
            className={`rounded-full px-4 py-2 text-sm font-semibold ${
              status === ""
                ? "bg-blue-800 text-white"
                : "border border-slate-300 bg-white text-slate-700"
            }`}
          >
            All applications
          </button>
          {statuses.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => changeStatus(item)}
              className={`rounded-full px-4 py-2 text-sm font-semibold ${
                status === item
                  ? "bg-blue-800 text-white"
                  : "border border-slate-300 bg-white text-slate-700"
              }`}
            >
              {statusLabel(item)}
            </button>
          ))}
        </div>

        {error && (
          <p role="alert" className="mb-4 rounded-lg bg-red-50 p-4 text-red-800">
            {error}
          </p>
        )}

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {loading ? (
            <p className="p-8 text-slate-500">Loading applications...</p>
          ) : data.verifications.length === 0 ? (
            <p className="p-8 text-center text-slate-500">
              No applications match this status.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.verifications.map((verification) => (
                <article
                  key={verification._id}
                  className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:px-6"
                >
                  <div className="min-w-0">
                    <h2 className="truncate font-bold text-slate-900">
                      {verification.landlord?.name || verification.fullName}
                    </h2>
                    <p className="mt-1 truncate text-sm text-slate-600">
                      {verification.landlord?.email || "Account unavailable"} ·{" "}
                      {verification.identificationType.replace("_", " ")}{" "}
                      {verification.maskedIdentificationNumber}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Submitted{" "}
                      {new Date(verification.submittedAt).toLocaleString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700">
                      {statusLabel(verification.status)}
                    </span>
                    <Link
                      to={`/admin/verifications/${verification._id}`}
                      className="rounded-lg bg-blue-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-900"
                    >
                      Review
                    </Link>
                  </div>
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
              Page {data.pagination.page} of {data.pagination.totalPages}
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

export default AdminVerifications;
