import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import VerificationDocuments from "../components/verification/VerificationDocuments";
import {
  getVerification,
  reviewVerification,
} from "../services/landlordVerificationService";

function AdminVerificationDetails() {
  const { id } = useParams();
  const [verification, setVerification] = useState(null);
  const [note, setNote] = useState("");
  const [loadedId, setLoadedId] = useState("");
  const [savingStatus, setSavingStatus] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadVerification = useCallback(async () => {
    const response = await getVerification(id);
    setVerification(response.verification);
  }, [id]);

  useEffect(() => {
    let active = true;
    getVerification(id)
      .then((response) => {
        if (active) setVerification(response.verification);
      })
      .catch((requestError) => {
        if (active) {
          setError(
            requestError.response?.data?.message ||
              "Unable to load this verification application."
          );
        }
      })
      .finally(() => {
        if (active) setLoadedId(id);
      });
    return () => {
      active = false;
    };
  }, [id]);

  const handleReview = async (status) => {
    setSavingStatus(status);
    setError("");
    setSuccess("");
    try {
      const response = await reviewVerification(id, { status, note });
      setSuccess(response.message);
      await loadVerification();
      setNote("");
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Unable to save the review decision."
      );
    } finally {
      setSavingStatus("");
    }
  };

  if (loadedId !== id) {
    return <main className="mx-auto max-w-5xl px-4 py-12">Loading application...</main>;
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6 lg:py-12">
      <div className="mx-auto max-w-5xl">
        <Link
          to="/admin/verifications"
          className="text-sm font-semibold text-blue-800 hover:underline"
        >
          ← All applications
        </Link>
        {error && (
          <p role="alert" className="mt-5 rounded-lg bg-red-50 p-4 text-red-800">
            {error}
          </p>
        )}
        {success && (
          <p role="status" className="mt-5 rounded-lg bg-emerald-50 p-4 text-emerald-800">
            {success}
          </p>
        )}
        {!verification ? (
          <p className="mt-6 rounded-xl bg-white p-8 text-slate-600">
            Verification application not found.
          </p>
        ) : (
          <>
            <header className="mb-6 mt-5 flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-sm font-semibold uppercase tracking-wide text-orange-600">
                  Verification application
                </p>
                <h1 className="mt-2 text-3xl font-bold text-slate-900">
                  {verification.landlord?.name || verification.fullName}
                </h1>
                <p className="mt-2 text-slate-600">
                  {verification.landlord?.email || "Landlord account unavailable"}
                </p>
              </div>
              <span className="rounded-full bg-blue-100 px-4 py-2 text-sm font-semibold capitalize text-blue-800">
                {verification.status.replaceAll("_", " ")}
              </span>
            </header>

            <div className="grid gap-6 lg:grid-cols-2">
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
                <h2 className="text-lg font-bold text-slate-900">Identity details</h2>
                <dl className="mt-5 space-y-4">
                  <div>
                    <dt className="text-xs font-semibold uppercase text-slate-500">Full legal name</dt>
                    <dd className="mt-1 text-slate-800">{verification.fullName}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase text-slate-500">Identification</dt>
                    <dd className="mt-1 text-slate-800">
                      {verification.identificationType.replace("_", " ")}{" "}
                      {verification.maskedIdentificationNumber}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase text-slate-500">Landlord account phone</dt>
                    <dd className="mt-1 text-slate-800">{verification.landlord?.phone || "Not provided"}</dd>
                  </div>
                </dl>
              </section>

              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
                <h2 className="mb-4 text-lg font-bold text-slate-900">Protected identity documents</h2>
                <VerificationDocuments verification={verification} />
              </section>
            </div>

            <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
              <h2 className="text-lg font-bold text-slate-900">Review decision</h2>
              <label className="mt-4 block text-sm font-medium text-slate-700">
                Note for the landlord (required for rejection or resubmission)
                <textarea
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  rows={4}
                  maxLength={1000}
                  className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5"
                />
              </label>
              <div className="mt-5 flex flex-wrap gap-3">
                {[
                  ["under_review", "Mark under review"],
                  ["verified", "Approve and verify"],
                  ["rejected", "Reject"],
                  ["resubmission_required", "Request resubmission"],
                ].map(([status, label]) => (
                  <button
                    key={status}
                    type="button"
                    disabled={Boolean(savingStatus)}
                    onClick={() => handleReview(status)}
                    className={`rounded-lg px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60 ${
                      status === "verified"
                        ? "bg-emerald-700 hover:bg-emerald-800"
                        : status === "rejected"
                          ? "bg-red-700 hover:bg-red-800"
                          : status === "resubmission_required"
                            ? "bg-orange-600 hover:bg-orange-700"
                            : "bg-blue-800 hover:bg-blue-900"
                    }`}
                  >
                    {savingStatus === status ? "Saving..." : label}
                  </button>
                ))}
              </div>
            </section>

            {verification.reviewHistory?.length > 0 && (
              <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
                <h2 className="text-lg font-bold text-slate-900">Review history</h2>
                <ol className="mt-4 space-y-4">
                  {verification.reviewHistory.map((entry, index) => (
                    <li key={`${entry.reviewedAt}-${index}`} className="border-l-2 border-blue-200 pl-4">
                      <p className="font-semibold capitalize text-slate-800">
                        {entry.status.replaceAll("_", " ")} · {entry.reviewer?.name || "Admin"}
                      </p>
                      <p className="mt-1 text-sm text-slate-600">{entry.note || "No review note."}</p>
                      <p className="mt-1 text-xs text-slate-500">
                        {new Date(entry.reviewedAt).toLocaleString()}
                      </p>
                    </li>
                  ))}
                </ol>
              </section>
            )}
          </>
        )}
      </div>
    </main>
  );
}

export default AdminVerificationDetails;
