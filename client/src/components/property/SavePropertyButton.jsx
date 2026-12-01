import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import {
  getSavedPropertyStatus,
  removeSavedProperty,
  saveProperty,
} from "../../services/savedPropertyService";

const SavePropertyButton = ({
  propertyId,
  initialSaved,
  onSavedChange,
  showLabel = false,
}) => {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [isSaved, setIsSaved] = useState(Boolean(initialSaved));
  const [checking, setChecking] = useState(initialSaved === undefined);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (initialSaved !== undefined) {
      setIsSaved(initialSaved);
      setChecking(false);
      return undefined;
    }

    if (user?.role !== "seeker") {
      setChecking(false);
      return undefined;
    }

    let active = true;
    setChecking(true);
    getSavedPropertyStatus(propertyId)
      .then(({ isSaved: saved }) => {
        if (active) setIsSaved(saved);
      })
      .catch((err) => {
        if (active) {
          setError(
            err.response?.data?.message ||
              "Unable to check saved property status."
          );
        }
      })
      .finally(() => {
        if (active) setChecking(false);
      });

    return () => {
      active = false;
    };
  }, [initialSaved, propertyId, user?.role]);

  const handleClick = async () => {
    setMessage("");
    setError("");

    if (!user) {
      navigate("/login", {
        state: { from: `${location.pathname}${location.search}` },
      });
      return;
    }

    if (user.role !== "seeker") {
      setError("Only seeker accounts can save properties.");
      return;
    }

    try {
      setSaving(true);
      const response = isSaved
        ? await removeSavedProperty(propertyId)
        : await saveProperty(propertyId);
      const nextSaved = response.isSaved;
      setIsSaved(nextSaved);
      onSavedChange?.(nextSaved);
      setMessage(nextSaved ? "Property saved." : "Property removed.");
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to update saved property."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={showLabel ? "space-y-2" : "absolute right-3 top-3 z-10"}>
      <button
        type="button"
        onClick={handleClick}
        disabled={checking || saving}
        aria-label={isSaved ? "Remove from saved properties" : "Save property"}
        aria-pressed={isSaved}
        className={`inline-flex items-center justify-center gap-2 rounded-full border border-white/80 bg-white/95 text-rose-600 shadow-md transition hover:scale-105 hover:bg-white disabled:cursor-wait disabled:opacity-70 ${
          showLabel ? "w-full rounded-xl px-4 py-3 font-semibold" : "h-11 w-11"
        }`}
      >
        {checking || saving ? (
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-rose-200 border-t-rose-600" />
        ) : (
          <svg
            viewBox="0 0 24 24"
            className="h-5 w-5"
            fill={isSaved ? "currentColor" : "none"}
            stroke="currentColor"
            strokeWidth="1.8"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M20.8 8.7c0 5.2-8.8 10-8.8 10S3.2 13.9 3.2 8.7A4.7 4.7 0 0 1 12 6.3a4.7 4.7 0 0 1 8.8 2.4Z"
            />
          </svg>
        )}
        {showLabel && (
          <span>{isSaved ? "Saved Property" : "Save Property"}</span>
        )}
      </button>
      {(message || error) && (
        <p
          role={error ? "alert" : "status"}
          className={`text-xs ${error ? "text-red-600" : "text-green-700"}`}
        >
          {error || message}
        </p>
      )}
    </div>
  );
};

export default SavePropertyButton;
