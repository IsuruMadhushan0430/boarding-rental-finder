import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import PropertyCard from "../components/property/PropertyCard";
import { getSavedProperties } from "../services/savedPropertyService";
import {
  getComparisonIds,
  MAX_COMPARISON_PROPERTIES,
  setComparisonIds,
} from "../services/comparisonService";

const imageUrlFor = (property) => {
  const image = property.images?.[0];
  if (!image) return null;
  const imageId = typeof image === "object" ? image._id : image;
  return `${import.meta.env.VITE_API_URL}/api/images/${imageId}`;
};

const valueOrDash = (value) =>
  value === null || value === undefined || value === "" ? "—" : value;

const CompareProperties = () => {
  const [savedProperties, setSavedProperties] = useState([]);
  const [comparisonIds, setComparisonIdsState] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;

    const loadProperties = async () => {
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
              "Unable to load saved properties for comparison."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    loadProperties();
    return () => {
      active = false;
    };
  }, []);

  const comparedProperties = useMemo(
    () =>
      comparisonIds
        .map((id) => savedProperties.find((property) => property._id === id))
        .filter(Boolean),
    [comparisonIds, savedProperties]
  );

  const toggleComparison = (propertyId) => {
    setError("");
    const nextIds = comparisonIds.includes(propertyId)
      ? comparisonIds.filter((id) => id !== propertyId)
      : [...comparisonIds, propertyId];

    if (nextIds.length > MAX_COMPARISON_PROPERTIES) {
      setError("You can compare a maximum of four saved properties.");
      return;
    }

    setComparisonIdsState(nextIds);
    setComparisonIds(nextIds);
  };

  const clearComparison = () => {
    setComparisonIdsState([]);
    setComparisonIds([]);
    setError("");
  };

  const removeSavedProperty = (propertyId) => {
    setSavedProperties((previous) =>
      previous.filter((property) => property._id !== propertyId)
    );
    const nextIds = comparisonIds.filter((id) => id !== propertyId);
    setComparisonIdsState(nextIds);
    setComparisonIds(nextIds);
    setSuccess("Property removed from your saved list.");
    setError("");
  };

  const lowestPrice = comparedProperties.length
    ? Math.min(...comparedProperties.map((property) => Number(property.price)))
    : null;
  const facilityCounts = comparedProperties.reduce((counts, property) => {
    new Set(property.facilities || []).forEach((facility) => {
      counts.set(facility, (counts.get(facility) || 0) + 1);
    });
    return counts;
  }, new Map());

  const rows = [
    {
      label: "Property image",
      render: (property) => {
        const image = imageUrlFor(property);
        return image ? (
          <img
            src={image}
            alt={property.title}
            className="mx-auto h-32 w-full max-w-[220px] rounded-lg object-cover"
          />
        ) : (
          <div className="mx-auto flex h-32 max-w-[220px] items-center justify-center rounded-lg bg-slate-100 text-sm text-slate-500">
            No image available
          </div>
        );
      },
    },
    {
      label: "Property title",
      render: (property) => (
        <span className="font-semibold text-slate-900">{property.title}</span>
      ),
    },
    {
      label: "Monthly rental price (LKR)",
      render: (property) => (
        <span
          className={`font-bold ${
            Number(property.price) === lowestPrice
              ? "rounded-md bg-green-100 px-2 py-1 text-green-800"
              : "text-slate-800"
          }`}
        >
          LKR {Number(property.price).toLocaleString("en-LK")}
          {Number(property.price) === lowestPrice && (
            <span className="ml-1 text-xs font-medium">Lowest</span>
          )}
        </span>
      ),
    },
    { label: "City", render: (property) => valueOrDash(property.location?.city) },
    {
      label: "District",
      render: (property) => valueOrDash(property.location?.district),
    },
    {
      label: "Full address",
      render: (property) => valueOrDash(property.location?.address),
    },
    {
      label: "Property type",
      render: (property) => valueOrDash(property.propertyType),
    },
    { label: "Room type", render: (property) => valueOrDash(property.roomType) },
    {
      label: "Available rooms",
      render: (property) => valueOrDash(property.availableRooms),
    },
    {
      label: "Gender preference",
      render: (property) => valueOrDash(property.genderPreference),
    },
    {
      label: "Facilities",
      render: (property) => (
        <div className="flex min-w-36 flex-wrap gap-1.5">
          {(property.facilities || []).length ? (
            property.facilities.map((facility) => {
              const isDifferent =
                comparedProperties.length > 1 &&
                facilityCounts.get(facility) < comparedProperties.length;
              return (
                <span
                  key={facility}
                  className={`rounded-full px-2 py-1 text-xs ${
                    isDifferent
                      ? "bg-orange-100 font-semibold text-orange-800"
                      : "bg-slate-100 text-slate-700"
                  }`}
                  title={isDifferent ? "Not available at every selected property" : ""}
                >
                  {facility}
                </span>
              );
            })
          ) : (
            "None listed"
          )}
        </div>
      ),
    },
    {
      label: "Availability",
      render: (property) => (
        <span className="rounded-full bg-green-50 px-3 py-1 text-sm font-medium text-green-800">
          {property.isAvailable ? "Available" : "Unavailable"}
        </span>
      ),
    },
    {
      label: "Landlord information",
      render: (property) => valueOrDash(property.landlord?.name),
    },
  ];

  return (
    <main className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-bold uppercase tracking-[0.16em] text-orange-600">
              Make an informed choice
            </p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">
              Compare Properties
            </h1>
            <p className="mt-2 text-slate-600">
              Select up to four saved properties to compare side by side.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/saved-properties"
              className="rounded-xl border border-slate-300 bg-white px-4 py-3 font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              Saved properties
            </Link>
            <button
              type="button"
              onClick={clearComparison}
              disabled={comparisonIds.length === 0}
              className="rounded-xl bg-[#073763] px-4 py-3 font-semibold text-white transition hover:bg-blue-900 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Clear comparison
            </button>
          </div>
        </div>

        {error && (
          <p role="alert" className="mb-5 rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}
        {success && (
          <p role="status" className="mb-5 rounded-lg bg-green-50 p-3 text-sm text-green-800">
            {success}
          </p>
        )}

        {loading ? (
          <div className="flex items-center justify-center gap-3 py-16 text-slate-600">
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-blue-200 border-t-blue-700" />
            Loading saved properties...
          </div>
        ) : error && savedProperties.length === 0 ? null : savedProperties.length === 0 ? (
          <section className="rounded-2xl border border-slate-200 bg-white px-6 py-14 text-center shadow-sm">
            <h2 className="text-xl font-bold text-slate-900">
              Save properties before comparing
            </h2>
            <p className="mt-2 text-slate-600">
              Your saved properties will appear here as comparison choices.
            </p>
            <Link
              to="/properties"
              className="mt-5 inline-flex rounded-xl bg-orange-500 px-5 py-3 font-semibold text-white hover:bg-orange-600"
            >
              Browse properties
            </Link>
          </section>
        ) : (
          <>
            <section className="mb-8">
              <h2 className="mb-4 text-lg font-bold text-slate-900">
                Choose saved properties{" "}
                <span className="font-normal text-slate-500">
                  ({comparisonIds.length}/{MAX_COMPARISON_PROPERTIES} selected)
                </span>
              </h2>
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                {savedProperties.map((property) => (
                  <PropertyCard
                    key={property._id}
                    property={property}
                    analyticsSource="saved"
                    initialSaved
                    onSavedChange={(isSaved) => {
                      if (!isSaved) removeSavedProperty(property._id);
                    }}
                    showCompare
                    isCompared={comparisonIds.includes(property._id)}
                    onToggleCompare={toggleComparison}
                  />
                ))}
              </div>
            </section>

            {comparedProperties.length === 0 ? (
              <section className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
                <h2 className="text-lg font-bold text-slate-900">
                  Your comparison is empty
                </h2>
                <p className="mt-2 text-slate-600">
                  Choose one or more properties above to see their details side by side.
                </p>
              </section>
            ) : (
              <section>
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-xl font-bold text-slate-900">
                    Side-by-side comparison
                  </h2>
                  <p className="text-sm text-slate-500">
                    Scroll horizontally to view every property on smaller screens.
                  </p>
                </div>
                <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
                  <table className="w-full min-w-[900px] border-collapse text-sm">
                    <thead>
                      <tr>
                        <th className="sticky left-0 z-10 w-48 border-b border-slate-200 bg-slate-100 p-4 text-left text-slate-700">
                          Attribute
                        </th>
                        {comparedProperties.map((property) => (
                          <th
                            key={property._id}
                            className="min-w-[220px] border-b border-l border-slate-200 bg-slate-50 p-4 align-top"
                          >
                            <div className="mb-3 text-left text-base font-bold text-slate-900">
                              {property.title}
                            </div>
                            <button
                              type="button"
                              onClick={() => toggleComparison(property._id)}
                              className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-50"
                            >
                              Remove
                            </button>
                            <Link
                              to={`/properties/${property._id}`}
                              className="ml-2 inline-flex rounded-lg bg-[#073763] px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-900"
                            >
                              View Details
                            </Link>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row) => (
                        <tr key={row.label} className="border-b border-slate-100 last:border-0">
                          <th className="sticky left-0 z-[1] bg-white p-4 text-left font-semibold text-slate-700">
                            {row.label}
                          </th>
                          {comparedProperties.map((property) => (
                            <td
                              key={property._id}
                              className="border-l border-slate-100 p-4 align-middle text-slate-700"
                            >
                              {row.render(property)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="mt-3 text-xs text-slate-500">
                  Orange facility badges indicate facilities not shared by every selected property.
                </p>
              </section>
            )}
          </>
        )}
      </div>
    </main>
  );
};

export default CompareProperties;
