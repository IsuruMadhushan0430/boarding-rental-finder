import { useState } from "react";
import {
  PROPERTY_FACILITIES,
  PROPERTY_TYPES,
  ROOM_TYPES,
} from "../../constants/propertySearch";

const emptyFilters = {
  search: "",
  city: "",
  district: "",
  minPrice: "",
  maxPrice: "",
  propertyType: "",
  roomType: "",
  facilities: [],
  genderPreference: "",
  minAvailableRooms: "",
  verifiedLandlordOnly: false,
  recentDays: "",
  sort: "relevance",
};

const SavedSearchForm = ({
  initialSearch,
  initialName = "",
  initialFrequency = "instant",
  onClose,
  onSubmit,
  saving,
  submitLabel = "Save search",
  dialogTitle = "Save your search",
}) => {
  const [name, setName] = useState(initialName);
  const [filters, setFilters] = useState(() => ({
    ...emptyFilters,
    ...initialSearch,
    minPrice: initialSearch?.minPrice ?? "",
    maxPrice: initialSearch?.maxPrice ?? "",
    minAvailableRooms: initialSearch?.minAvailableRooms ?? "",
    recentDays: initialSearch?.recentDays ?? "",
    facilities: Array.isArray(initialSearch?.facilities)
      ? initialSearch.facilities
      : [],
  }));
  const [frequency, setFrequency] = useState(initialFrequency);
  const [error, setError] = useState("");

  const updateFilter = (key, value) => {
    setFilters((previous) => ({ ...previous, [key]: value }));
  };

  const toggleFacility = (facility) => {
    setFilters((previous) => ({
      ...previous,
      facilities: previous.facilities.includes(facility)
        ? previous.facilities.filter((item) => item !== facility)
        : [...previous.facilities, facility],
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const hasCriteria = Object.entries(filters).some(([key, value]) => {
      if (key === "facilities") return value.length > 0;
      if (key === "minPrice" || key === "maxPrice") {
        return value !== "" && value !== undefined;
      }
      if (key === "verifiedLandlordOnly" || key === "sort") return false;
      return Boolean(value);
    });
    if (!name.trim()) {
      setError("Enter a name for this search.");
      return;
    }
    if (!hasCriteria) {
      setError("Add at least one filter before saving this search.");
      return;
    }
    setError("");
    try {
      await onSubmit({
        name: name.trim(),
        filters: {
          ...filters,
          minPrice: filters.minPrice === "" ? null : Number(filters.minPrice),
          maxPrice: filters.maxPrice === "" ? null : Number(filters.maxPrice),
          minAvailableRooms: filters.minAvailableRooms === ""
            ? null
            : Number(filters.minAvailableRooms),
          recentDays: filters.recentDays === "" ? null : Number(filters.recentDays),
        },
        notificationFrequency: frequency,
      });
    } catch (submitError) {
      setError(
        submitError.response?.data?.message ||
          "Unable to save this search. Please try again."
      );
    }
  };

  return (
    <div
      className="fixed inset-0 z-[1200] flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="saved-search-form-title"
        className="my-auto max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl sm:p-7"
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-orange-600">
              Property alerts
            </p>
            <h2
              id="saved-search-form-title"
              className="mt-1 text-2xl font-extrabold text-slate-900"
            >
              {dialogTitle}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Choose a name and the filters you want to keep.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close dialog"
            className="rounded-full border border-slate-200 px-3 py-1.5 text-slate-500 hover:bg-slate-50"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              className="h-4 w-4"
            >
              <path d="m5 5 10 10M15 5 5 15" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        {error && (
          <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <label className="block text-sm font-semibold text-slate-700">
            Search name
            <input
              required
              maxLength={80}
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g. Colombo under Rs. 40,000"
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-3 font-normal outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
            />
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <input
              value={filters.search}
              onChange={(event) => updateFilter("search", event.target.value)}
              placeholder="Keyword"
              aria-label="Keyword"
              className="rounded-xl border border-slate-300 px-3.5 py-3"
            />
            <input
              value={filters.city}
              onChange={(event) => updateFilter("city", event.target.value)}
              placeholder="City"
              aria-label="City"
              className="rounded-xl border border-slate-300 px-3.5 py-3"
            />
            <input
              value={filters.district}
              onChange={(event) => updateFilter("district", event.target.value)}
              placeholder="District"
              aria-label="District"
              className="rounded-xl border border-slate-300 px-3.5 py-3"
            />
            <select
              value={filters.propertyType}
              onChange={(event) => updateFilter("propertyType", event.target.value)}
              aria-label="Property type"
              className="rounded-xl border border-slate-300 bg-white px-3.5 py-3"
            >
              <option value="">Any property type</option>
              {PROPERTY_TYPES.map((type) => <option key={type}>{type}</option>)}
            </select>
            <select
              value={filters.roomType}
              onChange={(event) => updateFilter("roomType", event.target.value)}
              aria-label="Room type"
              className="rounded-xl border border-slate-300 bg-white px-3.5 py-3"
            >
              <option value="">Any room type</option>
              {ROOM_TYPES.map((type) => <option key={type}>{type}</option>)}
            </select>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="number"
                min="0"
                value={filters.minPrice}
                onChange={(event) => updateFilter("minPrice", event.target.value)}
                placeholder="Min price"
                aria-label="Minimum price"
                className="min-w-0 rounded-xl border border-slate-300 px-3 py-3"
              />
              <input
                type="number"
                min="0"
                value={filters.maxPrice}
                onChange={(event) => updateFilter("maxPrice", event.target.value)}
                placeholder="Max price"
                aria-label="Maximum price"
                className="min-w-0 rounded-xl border border-slate-300 px-3 py-3"
              />
            </div>
            <select
              value={filters.genderPreference}
              onChange={(event) => updateFilter("genderPreference", event.target.value)}
              aria-label="Preferred occupant"
              className="rounded-xl border border-slate-300 bg-white px-3.5 py-3"
            >
              <option value="">Any gender preference</option>
              <option value="Female">Suitable for female applicants</option>
              <option value="Male">Suitable for male applicants</option>
            </select>
            <input
              type="number"
              min="0"
              max="100"
              step="1"
              value={filters.minAvailableRooms}
              onChange={(event) => updateFilter("minAvailableRooms", event.target.value)}
              placeholder="Minimum available rooms"
              aria-label="Minimum available rooms"
              className="rounded-xl border border-slate-300 px-3.5 py-3"
            />
            <select
              value={filters.recentDays}
              onChange={(event) => updateFilter("recentDays", event.target.value)}
              aria-label="Listing recency"
              className="rounded-xl border border-slate-300 bg-white px-3.5 py-3"
            >
              <option value="">Any listing date</option>
              <option value="7">Last 7 days</option>
              <option value="30">Last 30 days</option>
              <option value="90">Last 90 days</option>
            </select>
          </div>

          <fieldset>
            <legend className="mb-2 text-sm font-semibold text-slate-700">
              Required facilities
            </legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {PROPERTY_FACILITIES.map((facility) => (
                <label key={facility} className="flex items-center gap-2 text-sm text-slate-600">
                  <input
                    type="checkbox"
                    checked={filters.facilities.includes(facility)}
                    onChange={() => toggleFacility(facility)}
                    className="accent-blue-700"
                  />
                  {facility}
                </label>
              ))}
            </div>
          </fieldset>

          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={filters.verifiedLandlordOnly}
              onChange={(event) => updateFilter("verifiedLandlordOnly", event.target.checked)}
            />
            Verified landlords only
          </label>

          <label className="block text-sm font-semibold text-slate-700">
            Alert frequency
            <select
              value={frequency}
              onChange={(event) => setFrequency(event.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-3 font-normal"
            >
              <option value="instant">Instant - as soon as a listing is approved</option>
              <option value="daily">Daily digest</option>
            </select>
          </label>

          <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="rounded-xl border border-slate-300 px-5 py-3 font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-[#073763] px-5 py-3 font-semibold text-white hover:bg-blue-900 disabled:opacity-60"
            >
              {saving ? "Saving..." : submitLabel}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
};

export default SavedSearchForm;
