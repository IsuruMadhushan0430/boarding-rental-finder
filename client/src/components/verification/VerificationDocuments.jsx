import { useEffect, useRef, useState } from "react";
import { getVerificationDocument } from "../../services/landlordVerificationService";

function VerificationDocuments({ verification }) {
  const [documentUrls, setDocumentUrls] = useState({});
  const [loadingId, setLoadingId] = useState("");
  const [error, setError] = useState("");
  const documentUrlsRef = useRef({});

  useEffect(
    () => () => {
      Object.values(documentUrlsRef.current).forEach((url) =>
        URL.revokeObjectURL(url)
      );
    },
    []
  );

  const loadDocument = async (documentId) => {
    setLoadingId(documentId);
    setError("");
    try {
      const blob = await getVerificationDocument(
        verification._id,
        documentId
      );
      const url = URL.createObjectURL(blob);
      if (documentUrlsRef.current[documentId]) {
        URL.revokeObjectURL(documentUrlsRef.current[documentId]);
      }
      documentUrlsRef.current[documentId] = url;
      setDocumentUrls((current) => {
        return { ...current, [documentId]: url };
      });
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Unable to load the protected document."
      );
    } finally {
      setLoadingId("");
    }
  };

  if (!verification?.documents?.length) {
    return <p className="text-sm text-slate-500">No documents uploaded.</p>;
  }

  return (
    <div>
      <ul className="space-y-3">
        {verification.documents.map((document, index) => (
          <li
            key={document._id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4"
          >
            <div>
              <p className="font-semibold text-slate-800">
                Identity document {index + 1}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {document.contentType} ·{" "}
                {Math.max(1, Math.round(document.size / 1024))} KB
              </p>
            </div>
            {documentUrls[document._id] ? (
              <a
                href={documentUrls[document._id]}
                target="_blank"
                rel="noreferrer"
                className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
              >
                Open document
              </a>
            ) : (
              <button
                type="button"
                disabled={loadingId === document._id}
                onClick={() => loadDocument(document._id)}
                className="rounded-lg border border-blue-200 bg-white px-4 py-2 text-sm font-semibold text-blue-700 disabled:opacity-60"
              >
                {loadingId === document._id ? "Loading..." : "Load securely"}
              </button>
            )}
          </li>
        ))}
      </ul>
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

export default VerificationDocuments;
