import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import SavedSearchForm from "../components/savedSearches/SavedSearchForm";
import {
  deleteSavedSearch,
  getSavedSearches,
  getSearchResultsPath,
  toggleSavedSearchAlert,
  updateSavedSearch,
} from "../services/savedSearchService";

const formatPrice = (value) =>
  value === undefined || value === null
    ? ""
    : `LKR ${Number(value).toLocaleString()}`;

const SavedSearches = () => {
  const [savedSearches, setSavedSearches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);

  const loadSavedSearches = useCallback(async () => {
    try {
      const response = await getSavedSearches();
      setSavedSearches(response.savedSearches || []);
      setError("");
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Unable to load your saved searches."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(loadSavedSearches);
  }, [loadSavedSearches]);

  const handleToggleAlerts = async (savedSearch) => {
    try {
      setError("");
      setNotice("");
      const response = await toggleSavedSearchAlert(savedSearch._id);
      setSavedSearches((previous) =>
        previous.map((item) =>
          item._id === savedSearch._id ? response.savedSearch : item
        )
      );
      setNotice(response.message);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Unable to update alert settings."
      );
    }
  };

  const handleDelete = async (savedSearch) => {
    if (!window.confirm(`Delete the saved search "${savedSearch.name}"?`)) {
      return;
    }
    try {
      await deleteSavedSearch(savedSearch._id);
      setSavedSearches((previous) =>
        previous.filter((item) => item._id !== savedSearch._id)
      );
      setNotice("Saved search deleted.");
      setError("");
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Unable to delete this saved search."
      );
    }
  };

  const handleEdit = async (data) => {
    if (!editing) return;
    try {
      setSaving(true);
      const response = await updateSavedSearch(editing._id, data);
      setSavedSearches((previous) =>
        previous.map((item) =>
          item._id === editing._id ? response.savedSearch : item
        )
      );
      setEditing(null);
      setNotice("Saved search updated.");
      setError("");
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-6xl px-4 py-9 sm:px-6">
        <header className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-sm font-bold uppercase tracking-[0.16em] text-orange-600">
              Stay ahead of new listings
            </p>
            <h1 className="mt-2 text-3xl font-extrabold text-slate-900">
              Saved Searches
            </h1>
            <p className="mt-2 max-w-2xl text-slate-600">
              Manage your search criteria and choose how often BoardingHub
              notifies you about newly approved matches.
            </p>
          </div>
          <Link
            to="/properties"
            className="inline-flex justify-center rounded-xl bg-[#073763] px-5 py-3 font-semibold text-white transition hover:bg-blue-900"
          >
            Find Properties
          </Link>
        </header>

        {error && (
          <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-red-700">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="mb-4 rounded-xl bg-green-50 p-3 text-green-800">
            {notice}
          </p>
        )}

        {loading ? (
          <div className="grid gap-4 md:grid-cols-2">
            {[1, 2].map((item) => (
              <div
                key={item}
                className="h-56 animate-pulse rounded-2xl bg-white shadow-sm"
              />
            ))}
          </div>
        ) : error && savedSearches.length === 0 ? (
          <section className="rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center shadow-sm">
            <h2 className="text-lg font-bold text-slate-900">
              Saved searches could not be loaded
            </h2>
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                void loadSavedSearches();
              }}
              className="mt-4 rounded-xl bg-[#073763] px-5 py-3 font-semibold text-white hover:bg-blue-900"
            >
              Try again
            </button>
          </section>
        ) : savedSearches.length === 0 ? (
          <section className="rounded-3xl border border-slate-200 bg-white px-6 py-16 text-center shadow-sm">
            <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-orange-50 text-orange-600">
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                className="h-8 w-8"
              >
                <circle cx="10.8" cy="10.8" r="6.8" />
                <path d="m16 16 4.5 4.5" strokeLinecap="round" />
              </svg>
            </span>
            <h2 className="mt-5 text-xl font-bold text-slate-900">
              No saved searches yet
            </h2>
            <p className="mx-auto mt-2 max-w-lg text-slate-600">
              Save filters from the property search page and we’ll alert you
              when a newly approved property matches.
            </p>
            <Link
              to="/properties"
              className="mt-6 inline-flex rounded-xl bg-orange-500 px-5 py-3 font-semibold text-white hover:bg-orange-600"
            >
              Explore properties
            </Link>
          </section>
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {savedSearches.map((savedSearch) => {
              const { filters } = savedSearch;
              const budget = [
                formatPrice(filters.minPrice),
                formatPrice(filters.maxPrice),
              ].filter(Boolean);
              const location = [filters.city, filters.district]
                .filter(Boolean)
                .join(", ");

              return (
                <article
                  key={savedSearch._id}
                  className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md sm:p-6"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="break-words text-xl font-bold text-slate-900">
                        {savedSearch.name}
                      </h2>
                      <p className="mt-1 text-sm text-slate-500">
                        Created{" "}
                        {new Date(savedSearch.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-bold ${
                        savedSearch.alertEnabled
                          ? "bg-green-100 text-green-800"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {savedSearch.alertEnabled ? "Alerts on" : "Alerts off"}
                    </span>
                  </div>

                  <div className="mt-5 grid grid-cols-2 gap-3 text-sm">
                    <div className="rounded-xl bg-slate-50 p-3">
                      <p className="text-xs font-semibold uppercase text-slate-400">Location</p>
                      <p className="mt-1 font-medium text-slate-800">{location || "Any location"}</p>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3">
                      <p className="text-xs font-semibold uppercase text-slate-400">Budget</p>
                      <p className="mt-1 font-medium text-slate-800">
                        {budget.length === 2 ? `${budget[0]} – ${budget[1]}` : budget[0] || "Any price"}
                      </p>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3">
                      <p className="text-xs font-semibold uppercase text-slate-400">Property</p>
                      <p className="mt-1 font-medium text-slate-800">{filters.propertyType || "Any type"}</p>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3">
                      <p className="text-xs font-semibold uppercase text-slate-400">Room</p>
                      <p className="mt-1 font-medium text-slate-800">{filters.roomType || "Any room"}</p>
                    </div>
                  </div>

                  {filters.search && (
                    <p className="mt-4 text-sm text-slate-600">
                      Keyword: <span className="font-semibold text-slate-800">{filters.search}</span>
                    </p>
                  )}
                  {filters.facilities?.length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-2">
                      {filters.facilities.map((facility) => (
                        <span
                          key={facility}
                          className="rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-800"
                        >
                          {facility}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                    <span className="text-sm text-slate-600">
                      {savedSearch.notificationFrequency === "daily" ? "Daily digest" : "Instant alerts"}
                    </span>
                    <div className="flex flex-wrap gap-2">
                      <Link
                        to={getSearchResultsPath(filters)}
                        className="rounded-lg bg-blue-50 px-3 py-2 text-sm font-semibold text-blue-800 hover:bg-blue-100"
                      >
                        View matches
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleToggleAlerts(savedSearch)}
                        className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        {savedSearch.alertEnabled ? "Pause alerts" : "Enable alerts"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditing(savedSearch)}
                        className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(savedSearch)}
                        className="rounded-lg px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {editing && (
        <SavedSearchForm
          initialSearch={editing.filters}
          initialName={editing.name}
          initialFrequency={editing.notificationFrequency}
          onClose={() => setEditing(null)}
          onSubmit={handleEdit}
          saving={saving}
          submitLabel="Update search"
          dialogTitle="Edit saved search"
        />
      )}
    </main>
  );
};

export default SavedSearches;
