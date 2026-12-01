import { useCallback, useEffect, useState } from "react";
import VerificationDocuments from "../../components/verification/VerificationDocuments";
import {
  getMyVerification,
  submitVerification,
} from "../../services/landlordVerificationService";

const statusLabels = {
  not_submitted: "Not submitted",
  pending: "Pending review",
  under_review: "Under review",
  verified: "Verified",
  rejected: "Rejected",
  resubmission_required: "Resubmission required",
};

const statusStyles = {
  not_submitted: "bg-slate-100 text-slate-700",
  pending: "bg-amber-100 text-amber-800",
  under_review: "bg-blue-100 text-blue-800",
  verified: "bg-emerald-100 text-emerald-800",
  rejected: "bg-red-100 text-red-800",
  resubmission_required: "bg-orange-100 text-orange-800",
};

function LandlordVerification() {
  const [data, setData] = useState(null);
  const [form, setForm] = useState({
    fullName: "",
    identificationType: "national_id",
    identificationNumber: "",
  });
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadVerification = useCallback(async () => {
    try {
      const response = await getMyVerification();
      setData(response);
      if (response.verification) {
        setForm((current) => ({
          ...current,
          fullName: response.verification.fullName || "",
          identificationType:
            response.verification.identificationType || "national_id",
        }));
      }
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Unable to load your verification status."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    getMyVerification()
      .then((response) => {
        if (!active) return;
        setData(response);
        if (response.verification) {
          setForm((current) => ({
            ...current,
            fullName: response.verification.fullName || "",
            identificationType:
              response.verification.identificationType || "national_id",
          }));
        }
      })
      .catch((requestError) => {
        if (active) {
          setError(
            requestError.response?.data?.message ||
              "Unable to load your verification status."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const canEdit =
    Boolean(data) &&
    ["not_submitted", "rejected", "resubmission_required"].includes(data.status);

  const handleChange = (event) => {
    setForm((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    setSuccess("");

    const formData = new FormData();
    Object.entries(form).forEach(([key, value]) => formData.append(key, value));
    Array.from(files).forEach((file) => formData.append("documents", file));

    try {
      const response = await submitVerification(formData);
      setSuccess(response.message);
      setFiles([]);
      await loadVerification();
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Unable to submit your verification."
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <main className="mx-auto max-w-4xl px-4 py-12">Loading verification status...</main>;
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6 lg:py-12">
      <div className="mx-auto max-w-4xl">
        <header className="mb-7">
          <p className="text-sm font-semibold uppercase tracking-wide text-orange-600">
            Landlord account
          </p>
          <h1 className="mt-2 text-3xl font-bold text-slate-900">
            Landlord verification
          </h1>
          <p className="mt-2 max-w-2xl text-slate-600">
            Submit your identity information for review. Your documents are encrypted
            and are only available to you and authorized administrators.
          </p>
        </header>

        <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Application status</h2>
              <p className="mt-1 text-sm text-slate-500">
                Verified status may be shown on your public listings.
              </p>
            </div>
            <span
              className={`rounded-full px-4 py-2 text-sm font-semibold ${
                statusStyles[data?.status] || statusStyles.not_submitted
              }`}
            >
              {statusLabels[data?.status] || statusLabels.not_submitted}
            </span>
          </div>
          {data?.verification?.adminNotes && (
            <div className="mt-5 rounded-xl border border-orange-200 bg-orange-50 p-4">
              <p className="text-sm font-semibold text-orange-900">Review note</p>
              <p className="mt-1 whitespace-pre-wrap text-sm text-orange-800">
                {data.verification.adminNotes}
              </p>
            </div>
          )}
          {data?.verification?.rejectionReason && (
            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4">
              <p className="text-sm font-semibold text-red-900">Reason</p>
              <p className="mt-1 whitespace-pre-wrap text-sm text-red-800">
                {data.verification.rejectionReason}
              </p>
            </div>
          )}
        </section>

        {error && (
          <p role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            {error}
          </p>
        )}
        {success && (
          <p role="status" className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-800">
            {success}
          </p>
        )}

        {canEdit ? (
          <form
            onSubmit={handleSubmit}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"
          >
            <h2 className="text-xl font-bold text-slate-900">
              {data?.status === "not_submitted"
                ? "Submit your details"
                : "Update your application"}
            </h2>
            <div className="mt-6 grid gap-5 sm:grid-cols-2">
              <label className="text-sm font-medium text-slate-700">
                Full legal name
                <input
                  required
                  maxLength={120}
                  name="fullName"
                  value={form.fullName}
                  onChange={handleChange}
                  autoComplete="name"
                  className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5"
                />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Identification type
                <select
                  name="identificationType"
                  value={form.identificationType}
                  onChange={handleChange}
                  className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5"
                >
                  <option value="national_id">Sri Lankan national ID</option>
                  <option value="passport">Passport</option>
                </select>
              </label>
              <label className="text-sm font-medium text-slate-700">
                Identification number
                <input
                  required
                  maxLength={24}
                  name="identificationNumber"
                  value={form.identificationNumber}
                  onChange={handleChange}
                  autoComplete="off"
                  className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5"
                />
                <span className="mt-1 block text-xs font-normal text-slate-500">
                  Stored encrypted; never included in the verification API response.
                </span>
              </label>
              <label className="text-sm font-medium text-slate-700 sm:col-span-2">
                Identity document (PDF, JPEG or PNG; max 5 MB each)
                <input
                  required
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                  multiple
                  onChange={(event) => setFiles(event.target.files || [])}
                  className="mt-2 block w-full rounded-lg border border-slate-300 bg-white p-3 text-sm"
                />
                <span className="mt-1 block text-xs font-normal text-slate-500">
                  Upload one document, or two files for the front and back of your ID.
                </span>
              </label>
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="mt-6 rounded-lg bg-blue-800 px-5 py-3 font-semibold text-white transition hover:bg-blue-900 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? "Submitting..." : "Submit for verification"}
            </button>
          </form>
        ) : (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
            <h2 className="text-xl font-bold text-slate-900">Submitted information</h2>
            {!data && (
              <p className="mt-3 text-sm text-slate-600">
                Current status could not be loaded. Refresh this page before submitting information.
              </p>
            )}
            {data?.verification && (
              <>
                <dl className="mt-5 grid gap-4 sm:grid-cols-2">
                  <div>
                    <dt className="text-xs font-semibold uppercase text-slate-500">Full legal name</dt>
                    <dd className="mt-1 text-slate-800">{data.verification.fullName}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase text-slate-500">Identification</dt>
                    <dd className="mt-1 text-slate-800">
                      {data.verification.identificationType.replace("_", " ")}{" "}
                      {data.verification.maskedIdentificationNumber}
                    </dd>
                  </div>
                </dl>
                <div className="mt-7">
                  <h3 className="mb-3 font-semibold text-slate-900">Protected documents</h3>
                  <VerificationDocuments verification={data.verification} />
                </div>
              </>
            )}
          </section>
        )}
      </div>
    </main>
  );
}

export default LandlordVerification;
