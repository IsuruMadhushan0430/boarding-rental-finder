import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import PropertyCard from "../components/property/PropertyCard";
import { getSavedProperties } from "../services/savedPropertyService";
import {
  getComparisonIds,
  setComparisonIds,
} from "../services/comparisonService";

const SavedProperties = () => {
  const [savedProperties, setSavedProperties] = useState([]);
  const [comparisonIds, setComparisonIdsState] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;

    const loadSavedProperties = async () => {
      try {
        const response = await getSavedProperties();
        if (!active) return;

        const properties = (response.savedProperties || [])
          .map((saved) => saved.property)
          .filter(Boolean);
        const validIds = new Set(properties.map((property) => property._id));
        const selected = getComparisonIds().filter((id) => validIds.has(id));

        setSavedProperties(properties);
        setComparisonIdsState(selected);
        setComparisonIds(selected);
      } catch (err) {
        if (active) {
          setError(
            err.response?.data?.message ||
              "Unable to load your saved properties."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    loadSavedProperties();
    return () => {
      active = false;
    };
  }, []);

  const removeProperty = (propertyId) => {
    setSavedProperties((previous) =>
      previous.filter((property) => property._id !== propertyId)
    );
    const nextIds = comparisonIds.filter((id) => id !== propertyId);
    setComparisonIdsState(nextIds);
    setComparisonIds(nextIds);
    setSuccess("Property removed from your saved list.");
    setError("");
  };

  const toggleComparison = (propertyId) => {
    setError("");
    setSuccess("");

    const nextIds = comparisonIds.includes(propertyId)
      ? comparisonIds.filter((id) => id !== propertyId)
      : [...comparisonIds, propertyId];

    if (nextIds.length > 4) {
      setError("You can compare up to four properties at a time.");
      return;
    }

    setComparisonIdsState(nextIds);
    setComparisonIds(nextIds);
  };

  return (
    <main className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-bold uppercase tracking-[0.16em] text-orange-600">
              Your shortlist
            </p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">
              Saved Properties
            </h1>
            <p className="mt-2 text-slate-600">
              Keep your favourite places together and compare up to four.
            </p>
          </div>
          <Link
            to="/compare-properties"
            className="inline-flex items-center justify-center rounded-xl bg-[#073763] px-5 py-3 font-semibold text-white shadow-sm transition hover:bg-blue-900"
          >
            Compare selected ({comparisonIds.length})
          </Link>
        </div>

        {success && (
          <p role="status" className="mb-5 rounded-lg bg-green-50 p-3 text-sm text-green-800">
            {success}
          </p>
        )}
        {error && (
          <p role="alert" className="mb-5 rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}

        {loading ? (
          <div className="flex items-center justify-center gap-3 py-20 text-slate-600">
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-blue-200 border-t-blue-700" />
            Loading your saved properties...
          </div>
        ) : error && savedProperties.length === 0 ? null : savedProperties.length === 0 ? (
          <section className="rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center shadow-sm">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-orange-50 text-3xl text-orange-500">
              ♡
            </div>
            <h2 className="mt-5 text-xl font-bold text-slate-900">
              Your shortlist is waiting
            </h2>
            <p className="mx-auto mt-2 max-w-md text-slate-600">
              Save properties you like while browsing and they’ll be ready to
              review here.
            </p>
            <Link
              to="/properties"
              className="mt-6 inline-flex rounded-xl bg-orange-500 px-5 py-3 font-semibold text-white transition hover:bg-orange-600"
            >
              Explore properties
            </Link>
          </section>
        ) : (
          <>
            <p className="mb-5 text-sm text-slate-500">
              {savedProperties.length} saved{" "}
              {savedProperties.length === 1 ? "property" : "properties"}
            </p>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {savedProperties.map((property) => (
                <PropertyCard
                  key={property._id}
                  property={property}
                  analyticsSource="saved"
                  initialSaved
                  onSavedChange={(isSaved) => {
                    if (!isSaved) removeProperty(property._id);
                  }}
                  showCompare
                  isCompared={comparisonIds.includes(property._id)}
                  onToggleCompare={toggleComparison}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </main>
  );
};

export default SavedProperties;
