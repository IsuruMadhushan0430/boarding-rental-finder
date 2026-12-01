import { useEffect, useState } from "react";
import {
  PROPERTY_FACILITIES,
  PROPERTY_TYPES,
  ROOM_TYPES,
} from "../constants/propertySearch";
import { getDiscoveryPreferences, getPropertyLocations, saveDiscoveryPreferences } from "../services/discoveryService";

const initialPreferences = {
  propertyTypes: [],
  roomTypes: [],
  districts: [],
  facilities: [],
  genderPreference: "",
  minPrice: "",
  maxPrice: "",
  minAvailableRooms: "",
  verifiedLandlordOnly: false,
};

const DiscoveryPreferences = () => {
  const [preferences, setPreferences] = useState(initialPreferences);
  const [districts, setDistricts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const load = async () => {
      try {
        const [preferenceResponse, locationResponse] = await Promise.all([
          getDiscoveryPreferences(),
          getPropertyLocations(),
        ]);
        setPreferences({
          ...initialPreferences,
          ...preferenceResponse.preferences,
          minPrice: preferenceResponse.preferences?.minPrice ?? "",
          maxPrice: preferenceResponse.preferences?.maxPrice ?? "",
          minAvailableRooms: preferenceResponse.preferences?.minAvailableRooms ?? "",
        });
        setDistricts(locationResponse.districts || []);
      } catch (requestError) {
        setError(requestError.response?.data?.message || "Unable to load discovery preferences.");
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, []);

  const toggleItem = (field, value) => {
    setPreferences((current) => ({
      ...current,
      [field]: current[field].includes(value)
        ? current[field].filter((item) => item !== value)
        : [...current[field], value],
    }));
  };

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await saveDiscoveryPreferences({
        ...preferences,
        minPrice: preferences.minPrice === "" ? null : Number(preferences.minPrice),
        maxPrice: preferences.maxPrice === "" ? null : Number(preferences.maxPrice),
        minAvailableRooms: preferences.minAvailableRooms === ""
          ? null
          : Number(preferences.minAvailableRooms),
      });
      setPreferences((current) => ({
        ...current,
        ...response.preferences,
        minPrice: response.preferences.minPrice ?? "",
        maxPrice: response.preferences.maxPrice ?? "",
        minAvailableRooms: response.preferences.minAvailableRooms ?? "",
      }));
      setNotice(response.message);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Unable to save discovery preferences.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <p className="p-8 text-center text-slate-600">Loading your discovery preferences...</p>;
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-9">
      <div className="mx-auto max-w-4xl">
        <header className="mb-7">
          <p className="text-sm font-bold uppercase tracking-[0.16em] text-orange-600">
            Tailor your discovery
          </p>
          <h1 className="mt-2 text-3xl font-extrabold text-[#073763]">Recommendation Preferences</h1>
          <p className="mt-2 max-w-2xl text-slate-600">
            Recommendations use these preferences together with your saved properties,
            saved searches, inquiries, and private browsing history.
          </p>
        </header>

        {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-red-700">{error}</p>}
        {notice && <p role="status" className="mb-4 rounded-xl bg-green-50 p-3 text-green-800">{notice}</p>}

        <form onSubmit={save} className="space-y-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
          <fieldset>
            <legend className="mb-3 font-semibold text-slate-800">Property types</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {PROPERTY_TYPES.map((type) => (
                <label key={type} className="flex items-center gap-2 rounded-lg bg-slate-50 p-3 text-sm">
                  <input type="checkbox" checked={preferences.propertyTypes.includes(type)} onChange={() => toggleItem("propertyTypes", type)} />
                  {type}
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend className="mb-3 font-semibold text-slate-800">Room types</legend>
            <div className="grid gap-2 sm:grid-cols-3">
              {ROOM_TYPES.map((type) => (
                <label key={type} className="flex items-center gap-2 rounded-lg bg-slate-50 p-3 text-sm">
                  <input type="checkbox" checked={preferences.roomTypes.includes(type)} onChange={() => toggleItem("roomTypes", type)} />
                  {type}
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend className="mb-3 font-semibold text-slate-800">Districts with current listings</legend>
            {districts.length ? (
              <div className="grid max-h-56 gap-2 overflow-y-auto sm:grid-cols-3">
                {districts.map(({ _id: district, count }) => (
                  <label key={district} className="flex items-center gap-2 rounded-lg bg-slate-50 p-3 text-sm">
                    <input type="checkbox" checked={preferences.districts.includes(district)} onChange={() => toggleItem("districts", district)} />
                    <span>{district} <span className="text-slate-400">({count})</span></span>
                  </label>
                ))}
              </div>
            ) : <p className="text-sm text-slate-500">District options will appear when listings are available.</p>}
          </fieldset>

          <fieldset>
            <legend className="mb-3 font-semibold text-slate-800">Preferred facilities</legend>
            <div className="grid gap-2 sm:grid-cols-3">
              {PROPERTY_FACILITIES.map((facility) => (
                <label key={facility} className="flex items-center gap-2 text-sm text-slate-700">
                  <input type="checkbox" checked={preferences.facilities.includes(facility)} onChange={() => toggleItem("facilities", facility)} />
                  {facility}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium text-slate-700">
              Minimum monthly budget (LKR)
              <input type="number" min="0" value={preferences.minPrice} onChange={(event) => setPreferences((current) => ({ ...current, minPrice: event.target.value }))} className="mt-1.5 w-full rounded-lg border p-3" />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Maximum monthly budget (LKR)
              <input type="number" min="0" value={preferences.maxPrice} onChange={(event) => setPreferences((current) => ({ ...current, maxPrice: event.target.value }))} className="mt-1.5 w-full rounded-lg border p-3" />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Preferred occupant
              <select value={preferences.genderPreference} onChange={(event) => setPreferences((current) => ({ ...current, genderPreference: event.target.value }))} className="mt-1.5 w-full rounded-lg border bg-white p-3">
                <option value="">No preference</option>
                <option value="Female">Female</option>
                <option value="Male">Male</option>
              </select>
            </label>
            <label className="text-sm font-medium text-slate-700">
              Minimum available rooms
              <input type="number" min="0" max="100" step="1" value={preferences.minAvailableRooms} onChange={(event) => setPreferences((current) => ({ ...current, minAvailableRooms: event.target.value }))} className="mt-1.5 w-full rounded-lg border p-3" />
            </label>
          </div>

          <label className="flex items-start gap-3 rounded-xl bg-blue-50 p-4 text-sm text-slate-700">
            <input type="checkbox" checked={preferences.verifiedLandlordOnly} onChange={(event) => setPreferences((current) => ({ ...current, verifiedLandlordOnly: event.target.checked }))} className="mt-0.5" />
            <span>Prioritize listings from verified landlords</span>
          </label>

          <div className="flex flex-col-reverse gap-3 border-t pt-5 sm:flex-row sm:justify-end">
            <button type="button" onClick={() => setPreferences(initialPreferences)} className="rounded-xl border px-5 py-3 font-semibold text-slate-700 hover:bg-slate-50">
              Reset form
            </button>
            <button type="submit" disabled={saving} className="rounded-xl bg-[#073763] px-5 py-3 font-semibold text-white hover:bg-blue-900 disabled:opacity-60">
              {saving ? "Saving..." : "Save preferences"}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
};

export default DiscoveryPreferences;
