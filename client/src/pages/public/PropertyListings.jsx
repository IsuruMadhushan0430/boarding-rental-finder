
import { useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import API from "../../services/api";
import PropertyCard from "../../components/property/PropertyCard";
import PropertyMap from "../../components/property/PropertyMap";
import SavedSearchForm from "../../components/savedSearches/SavedSearchForm";
import { PROPERTY_FACILITIES, PROPERTY_TYPES, ROOM_TYPES } from "../../constants/propertySearch";
import { createSavedSearch } from "../../services/savedSearchService";
import { getPropertyLocations } from "../../services/discoveryService";
import { useAuth } from "../../context/AuthContext";
import homeIllustration from "../../assets/background.jpg";

const readFiltersFromUrl = (searchString) => {
  const params = new URLSearchParams(searchString);
  return {
    search: params.get("search") || "",
    city: params.get("city") || "",
    district: params.get("district") || "",
    minPrice: params.get("minPrice") || "",
    maxPrice: params.get("maxPrice") || "",
    roomType: params.get("roomType") || "",
    propertyType: params.get("propertyType") || "",
    facilities: params.getAll("facilities").flatMap((value) => value.split(",")).filter(Boolean),
    genderPreference: params.get("genderPreference") || "",
    minAvailableRooms: params.get("minAvailableRooms") || "",
    verifiedLandlordOnly: params.get("verifiedLandlordOnly") === "true",
    recentDays: params.get("recentDays") || "",
    sort: params.get("sort") || "relevance",
  };
};

const PropertyListings = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [properties, setProperties] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [saveSearchOpen, setSaveSearchOpen] = useState(false);
  const [savingSearch, setSavingSearch] = useState(false);
  const [saveSearchMessage, setSaveSearchMessage] = useState("");
  const [districts, setDistricts] = useState([]);
  const [locationsError, setLocationsError] = useState("");
  const [mapMode, setMapMode] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [listLayout, setListLayout] = useState(false);
  const [selectedMapCenter, setSelectedMapCenter] = useState(null);
  const [nearbyCenter, setNearbyCenter] = useState(null);
  const [radiusKm, setRadiusKm] = useState(10);

  const [filters, setFilters] = useState(() => readFiltersFromUrl(location.search));

  useEffect(() => {
    getPropertyLocations()
      .then((result) => {
        setDistricts(result.districts || []);
        setLocationsError("");
      })
      .catch((requestError) => {
        setLocationsError(
          requestError.response?.data?.message ||
          "Location filter options are temporarily unavailable."
        );
      });
  }, []);

  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    totalProperties: 0,
    totalPages: 0,
  });

  useEffect(() => {
    void Promise.resolve().then(() => {
      setFilters(readFiltersFromUrl(location.search));
      setPage(1);
    });
  }, [location.search]);

  const updateFilter = (name, value) => {
    setFilters((previous) => ({
      ...previous,
      [name]: value,
    }));

    setPage(1);
  };

  const toggleFacility = (facility) => {
    setFilters((previous) => ({
      ...previous,
      facilities: previous.facilities.includes(facility)
        ? previous.facilities.filter((item) => item !== facility)
        : [...previous.facilities, facility],
    }));

    setPage(1);
  };

  const fetchProperties = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const params = {
        page,
        limit: 9,
      };

      Object.entries(filters).forEach(([key, value]) => {
        if (Array.isArray(value)) {
          if (value.length > 0) {
            params[key] = value.join(",");
          }
        } else if (value !== "") {
          params[key] = value;
        }
      });

      const requestParams = { ...params };
      let endpoint = "/api/public/properties";
      if (nearbyCenter) {
        endpoint = "/api/public/properties/nearby";
        requestParams.lat = nearbyCenter.lat;
        requestParams.lng = nearbyCenter.lng;
        requestParams.radiusKm = radiusKm;
      }

      const response = await API.get(endpoint, {
        params: requestParams,
      });

      setProperties(response.data.properties);
      setPagination(response.data.pagination);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to load properties."
      );
    } finally {
      setLoading(false);
    }
  }, [filters, nearbyCenter, page, radiusKm]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      fetchProperties();
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [fetchProperties]);

  const handleSearch = (e) => {
    e.preventDefault();
    setPage(1);
  };

  const clearFilters = () => {
    navigate("/properties", { replace: true });
    setFilters({
      search: "",
      city: "",
      district: "",
      minPrice: "",
      maxPrice: "",
      roomType: "",
      propertyType: "",
      facilities: [],
      genderPreference: "",
      minAvailableRooms: "",
      verifiedLandlordOnly: false,
      recentDays: "",
      sort: "relevance",
    });
    setSelectedMapCenter(null);
    setNearbyCenter(null);

    setPage(1);
  };

  const handleSaveSearch = async (data) => {
    if (!user) {
      navigate("/login", { state: { from: location } });
      return;
    }
    if (user.role !== "seeker") {
      setSaveSearchMessage("Saved searches are available to seeker accounts.");
      return;
    }

    try {
      setSavingSearch(true);
      const currentFilters = Object.fromEntries(
        Object.entries(data.filters).map(([key, value]) => [
          key,
          value === undefined ? "" : value,
        ])
      );
      await createSavedSearch({
        ...data,
        filters: currentFilters,
      });
      setSaveSearchOpen(false);
      setSaveSearchMessage("Search saved. You’ll be notified about matching listings.");
    } finally {
      setSavingSearch(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">

      {/* Page Header */}
      <section className="relative isolate overflow-hidden border-b border-blue-100 bg-gradient-to-br from-sky-50 via-blue-50 to-indigo-100">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{
            backgroundImage:
              "radial-gradient(circle at 78% 18%, rgba(147, 197, 253, 0.4), transparent 28%), radial-gradient(circle at 8% 100%, rgba(191, 219, 254, 0.55), transparent 32%)",
          }}
        />
        <img
          src={homeIllustration}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 bottom-0 w-[78vw] max-w-[560px] opacity-20 mix-blend-multiply sm:opacity-35 md:right-0 md:w-[44vw] md:opacity-70"
        />

        <div className="relative mx-auto flex max-w-7xl items-center px-6 py-14 md:min-h-[330px] md:px-8 md:py-16">
          <div className="max-w-2xl md:max-w-[58%]">
            <span className="inline-flex items-center gap-2 rounded-full border border-blue-200/80 bg-white/70 px-3.5 py-1.5 text-xs font-bold uppercase tracking-[0.16em] text-blue-800 shadow-sm backdrop-blur">
              <span className="h-2 w-2 rounded-full bg-orange-500" />
              BoardingHub · Sri Lanka
            </span>
            <h1 className="mt-5 text-4xl font-extrabold leading-tight tracking-tight text-slate-900 md:text-5xl">
              Find a place
              <br className="hidden sm:block" /> to call home.
            </h1>
            <p className="mt-4 max-w-xl text-base leading-7 text-slate-600 md:text-lg">
              Discover boarding rooms, annexes and rental houses across Sri Lanka.
            </p>
            <a
              href="#property-search"
              className="mt-7 inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-3 font-semibold text-white shadow-lg shadow-blue-900/15 transition hover:-translate-y-0.5 hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
            >
              Explore available places
              <svg
                aria-hidden="true"
                viewBox="0 0 20 20"
                fill="none"
                className="h-4 w-4"
              >
                <path
                  d="M4.167 10h11.666m0 0-5-5m5 5-5 5"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </a>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-6 py-10">

        {/* Search and Filters */}
        <form
          id="property-search"
          onSubmit={handleSearch}
          className="bg-white p-6 rounded-xl shadow-sm border mb-8"
        >
          <h2 className="text-xl font-semibold mb-5">
            Search Properties
          </h2>

          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              type="text"
              placeholder="Search property or address"
              value={filters.search}
              onChange={(e) =>
                updateFilter("search", e.target.value)
              }
              className="min-w-0 flex-1 rounded-lg border p-3"
            />
            <button type="button" onClick={() => setFiltersOpen(true)} className="rounded-lg border border-blue-200 px-5 py-3 font-semibold text-blue-800 hover:bg-blue-50">
              Filters
            </button>
            <button type="submit" className="rounded-lg bg-blue-700 px-5 py-3 font-semibold text-white hover:bg-blue-800">
              Search
            </button>
          </div>

          {filtersOpen && (
            <div
              className="fixed inset-0 z-[1200] flex justify-end bg-slate-950/50"
              role="presentation"
              onMouseDown={(event) => {
                if (event.target === event.currentTarget) setFiltersOpen(false);
              }}
            >
              <section role="dialog" aria-modal="true" aria-labelledby="property-filter-title" className="h-full w-full max-w-xl overflow-y-auto bg-white p-5 shadow-2xl sm:p-7">
                <div className="mb-6 flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.14em] text-orange-600">Refine your search</p>
                    <h3 id="property-filter-title" className="mt-1 text-2xl font-bold text-[#073763]">Property filters</h3>
                  </div>
                  <button type="button" onClick={() => setFiltersOpen(false)} aria-label="Close filters" className="rounded-full border px-3 py-1.5 text-slate-600 hover:bg-slate-50">Close</button>
                </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <input
              type="text"
              placeholder="Enter city or town"
              value={filters.city}
              onChange={(e) =>
                updateFilter("city", e.target.value)
              }
              className="border rounded-lg p-3"
            />

            <select
              value={filters.district}
              onChange={(e) =>
                updateFilter("district", e.target.value)
              }
              className="border rounded-lg p-3"
            >
              <option value="">All Districts</option>

              {districts.map(({ _id: district, count }) => (
                <option key={district} value={district}>
                  {district} ({count})
                </option>
              ))}
            </select>
            {locationsError && (
              <p role="status" className="text-sm text-amber-700 md:col-span-2">
                {locationsError} You can still enter a city manually.
              </p>
            )}

            <input
              type="number"
              placeholder="Minimum price (Rs.)"
              min="0"
              value={filters.minPrice}
              onChange={(e) =>
                updateFilter("minPrice", e.target.value)
              }
              className="border rounded-lg p-3"
            />

            <input
              type="number"
              placeholder="Maximum price (Rs.)"
              min="0"
              value={filters.maxPrice}
              onChange={(e) =>
                updateFilter("maxPrice", e.target.value)
              }
              className="border rounded-lg p-3"
            />

            <select
              value={filters.roomType}
              onChange={(e) =>
                updateFilter("roomType", e.target.value)
              }
              className="border rounded-lg p-3"
            >
              <option value="">All Room Types</option>
              {ROOM_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
            </select>

            <select
              value={filters.propertyType}
              onChange={(e) =>
                updateFilter("propertyType", e.target.value)
              }
              className="border rounded-lg p-3"
            >
              <option value="">All Property Types</option>
              {PROPERTY_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
            </select>

            <label className="flex flex-col gap-1 text-sm text-slate-600">
              Price range
              <select
                value=""
                onChange={(event) => {
                  const ranges = {
                    under25000: ["", "25000"],
                    from25000to50000: ["25000", "50000"],
                    from50000to100000: ["50000", "100000"],
                    over100000: ["100000", ""],
                  };
                  const range = ranges[event.target.value];
                  if (range) {
                    updateFilter("minPrice", range[0]);
                    updateFilter("maxPrice", range[1]);
                  }
                }}
                className="rounded-lg border bg-white p-3"
              >
                <option value="">Choose a preset</option>
                <option value="under25000">Under LKR 25,000</option>
                <option value="from25000to50000">LKR 25,000–50,000</option>
                <option value="from50000to100000">LKR 50,000–100,000</option>
                <option value="over100000">Over LKR 100,000</option>
              </select>
            </label>

            <select
              value={filters.genderPreference}
              onChange={(event) => updateFilter("genderPreference", event.target.value)}
              className="rounded-lg border bg-white p-3"
              aria-label="Preferred occupant"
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
              placeholder="Minimum available rooms"
              value={filters.minAvailableRooms}
              onChange={(event) => updateFilter("minAvailableRooms", event.target.value)}
              className="rounded-lg border p-3"
            />

            <select
              value={filters.recentDays}
              onChange={(event) => updateFilter("recentDays", event.target.value)}
              className="rounded-lg border bg-white p-3"
              aria-label="Listing recency"
            >
              <option value="">Any listing date</option>
              <option value="7">Listed in the last 7 days</option>
              <option value="30">Listed in the last 30 days</option>
              <option value="90">Listed in the last 90 days</option>
            </select>

            <select
              value={filters.sort}
              onChange={(event) => updateFilter("sort", event.target.value)}
              className="rounded-lg border bg-white p-3"
              aria-label="Sort properties"
            >
              <option value="relevance">Most relevant</option>
              <option value="newest">Newest first</option>
              <option value="price_asc">Price: low to high</option>
              <option value="price_desc">Price: high to low</option>
              <option value="most_viewed">Most viewed</option>
              <option value="most_popular">Most popular</option>
            </select>

          </div>

          <label className="mt-5 inline-flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={filters.verifiedLandlordOnly}
              onChange={(event) => updateFilter("verifiedLandlordOnly", event.target.checked)}
            />
            Verified landlords only
          </label>

          {/* Facilities */}
          <div className="mt-6">
            <h3 className="font-medium mb-3">
              Facilities
            </h3>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {PROPERTY_FACILITIES.map((facility) => (
                <label
                  key={facility}
                  className="flex items-center gap-2 text-sm"
                >
                  <input
                    type="checkbox"
                    checked={filters.facilities.includes(facility)}
                    onChange={() => toggleFacility(facility)}
                  />

                  {facility}
                </label>
              ))}
            </div>
          </div>
                <button type="button" onClick={() => setFiltersOpen(false)} className="mt-7 w-full rounded-lg bg-[#073763] px-5 py-3 font-semibold text-white hover:bg-blue-900">
                  Done
                </button>
              </section>
            </div>
          )}

          {/* Buttons */}
          <div className="flex flex-wrap gap-3 mt-6">
            <button
              type="submit"
              className="bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700"
            >
              Search Properties
            </button>

            <button
              type="button"
              onClick={clearFilters}
              className="border px-6 py-3 rounded-lg"
            >
              Clear Filters
            </button>
            {(!user || user.role === "seeker") && (
              <button
                type="button"
                onClick={() => {
                  setSaveSearchMessage("");
                  if (!user) {
                    navigate("/login", { state: { from: location } });
                    return;
                  }
                  setSaveSearchOpen(true);
                }}
                className="rounded-lg border border-orange-300 bg-orange-50 px-5 py-3 font-semibold text-orange-800 hover:bg-orange-100"
              >
                Save Search &amp; Alert
              </button>
            )}
          </div>
          {saveSearchMessage && (
            <p role="status" className="mt-4 rounded-lg bg-green-50 p-3 text-sm text-green-800">
              {saveSearchMessage}
            </p>
          )}
        </form>

        {/* Results */}
        <div className="flex justify-between items-center mb-6">
          <div>
            <h2 className="text-2xl font-bold">
              {nearbyCenter ? "Properties near this area" : "Available Properties"}
            </h2>
            <p className="text-gray-500">{pagination.totalProperties || 0} properties found</p>
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            {nearbyCenter && (
              <button type="button" onClick={() => setNearbyCenter(null)} className="rounded-lg border px-3 py-2 text-sm">
                Clear area
              </button>
            )}
            {mapMode && (
              <>
                <select value={radiusKm} onChange={(event) => setRadiusKm(Number(event.target.value))} aria-label="Nearby search radius" className="rounded-lg border bg-white px-2 py-2 text-sm">
                  {[5, 10, 25, 50, 100].map((value) => <option key={value} value={value}>{value} km</option>)}
                </select>
                <button
                  type="button"
                  disabled={!selectedMapCenter}
                  onClick={() => {
                    setNearbyCenter(selectedMapCenter);
                    setPage(1);
                  }}
                  className="rounded-lg bg-orange-500 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
                >
                  Search this area
                </button>
              </>
            )}
            <button type="button" onClick={() => setListLayout((current) => !current)} className="rounded-lg border px-3 py-2 text-sm">
              {listLayout ? "Grid view" : "List view"}
            </button>
            <button type="button" onClick={() => setMapMode((current) => !current)} className="rounded-lg border border-blue-200 px-3 py-2 text-sm font-semibold text-blue-800">
              {mapMode ? "Hide map" : "Map view"}
            </button>
          </div>
        </div>

        {loading && (
          <p className="text-center py-10">
            Loading properties...
          </p>
        )}

        {error && (
          <p className="text-center text-red-600 py-6">
            {error}
          </p>
        )}

        {!loading && !error && properties.length === 0 && (
          <div className="mb-6 bg-white rounded-xl p-10 text-center">
            <h3 className="text-xl font-semibold">
              No properties found
            </h3>

            <p className="text-gray-500 mt-2">
              Try changing your search filters.
            </p>
          </div>
        )}

        {!loading && !error && mapMode && properties.length === 0 && (
          <div className="mb-6">
            <PropertyMap
              properties={properties}
              selectedCenter={selectedMapCenter || nearbyCenter}
              onSelectCenter={setSelectedMapCenter}
              radiusKm={radiusKm}
            />
          </div>
        )}

        {!loading && !error && properties.length > 0 && (
          <>
            {mapMode && (
              <div className="mb-6">
                <p className="mb-2 text-sm text-slate-600">
                  Click the map to choose an area, then search within the selected radius. Markers only use real listing coordinates.
                </p>
                <PropertyMap
                  properties={properties}
                  selectedCenter={selectedMapCenter}
                  onSelectCenter={setSelectedMapCenter}
                  radiusKm={radiusKm}
                />
              </div>
            )}
            <div className={`grid grid-cols-1 gap-6 ${listLayout ? "" : "md:grid-cols-2 lg:grid-cols-3"}`}>
              {properties.map((property) => (
                <PropertyCard key={property._id} property={property} />
              ))}
            </div>
          </>
        )}

        {/* Pagination */}
        {!loading && pagination.totalPages > 1 && (
          <div className="flex justify-center items-center gap-4 mt-10">

            <button
              disabled={page === 1}
              onClick={() => setPage((p) => p - 1)}
              className="border px-4 py-2 rounded-lg disabled:opacity-40"
            >
              Previous
            </button>

            <span>
              Page {page} of {pagination.totalPages}
            </span>

            <button
              disabled={page >= pagination.totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="border px-4 py-2 rounded-lg disabled:opacity-40"
            >
              Next
            </button>

          </div>
        )}

      </div>
      {saveSearchOpen && (
        <SavedSearchForm
          initialSearch={filters}
          onClose={() => setSaveSearchOpen(false)}
          onSubmit={handleSaveSearch}
          saving={savingSearch}
        />
      )}
    </div>
  );
};

export default PropertyListings;
