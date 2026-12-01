import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import StatCard from "../../components/StatCard";
import API from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { getMyVerification } from "../../services/landlordVerificationService";

const Dashboard = () => {
  const { user } = useAuth();

  const [stats, setStats] = useState({
    totalProperties: 0,
    availableProperties: 0,
    pendingProperties: 0,
    rentedProperties: 0,
    expiredProperties: 0,
    unavailableProperties: 0,
  });

  const [properties, setProperties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [verificationStatus, setVerificationStatus] = useState(
    user?.landlordVerificationStatus || "not_submitted"
  );
  const [verificationError, setVerificationError] = useState("");
  const [success, setSuccess] = useState("");
  const [updatingPropertyId, setUpdatingPropertyId] = useState(null);

  const getImageUrl = (imageId) => {
    const baseUrl = API.defaults.baseURL
      ? API.defaults.baseURL.replace(/\/$/, "")
      : "";

    return `${baseUrl}/api/images/${imageId}`;
  };

  const fetchDashboard = useCallback(async (showLoading = false) => {
    try {
      if (showLoading) setLoading(true);
      setError("");
      const [statsResponse, propertiesResponse] = await Promise.all([
        API.get("/api/properties/dashboard/stats"),
        API.get("/api/properties/my-properties"),
      ]);
      setStats(statsResponse.data.stats);
      setProperties(propertiesResponse.data.properties);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Unable to load dashboard data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard(true);
  }, [fetchDashboard]);

  useEffect(() => {
    let active = true;
    getMyVerification()
      .then((response) => {
        if (active) setVerificationStatus(response.status);
      })
      .catch(() => {
        if (active) {
          setVerificationError("Verification status could not be refreshed.");
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const statCards = [
    {
      title: "Total Properties",
      value: stats.totalProperties,
      icon: "building",
      tone: "blue",
    },
    {
      title: "Approved Listings",
      value: stats.availableProperties,
      icon: "check",
      tone: "green",
    },
    {
      title: "Pending Approval",
      value: stats.pendingProperties,
      icon: "clock",
      tone: "amber",
    },
    {
      title: "Rented Properties",
      value: stats.rentedProperties,
      icon: "home",
      tone: "purple",
    },
    {
      title: "Unavailable",
      value: stats.unavailableProperties,
      icon: "pause",
      tone: "slate",
    },
    {
      title: "Expired Listings",
      value: stats.expiredProperties,
      icon: "archive",
      tone: "rose",
    },
  ];

  const getListingStatus = (property) => {
    if (
      ["Approved", "Rented"].includes(property.status) &&
      property.expiresAt &&
      new Date(property.expiresAt) <= new Date()
    ) return "Expired";
    if (property.status === "Approved" && !property.isAvailable) return "Unavailable";
    return property.status;
  };

  const updateAvailability = async (property, availability) => {
    try {
      setUpdatingPropertyId(property._id);
      setError("");
      setSuccess("");
      const response = availability === "renew"
        ? await API.patch(`/api/properties/${property._id}/renew`)
        : await API.patch(`/api/properties/${property._id}/availability`, { availability });
      setSuccess([response.data.message, response.data.warning].filter(Boolean).join(" "));
      await fetchDashboard(false);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Unable to update this listing.");
    } finally {
      setUpdatingPropertyId(null);
    }
  };

  if (loading) {
    return <div className="p-8">Loading dashboard...</div>;
  }

  return (
    <div className="min-h-screen bg-slate-100">

      <header className="bg-white shadow-sm p-5 flex justify-between items-center">
        <h1 className="text-2xl font-bold text-blue-700">
          BoardingHub
        </h1>

        <span className="text-gray-600">
          {user?.name}
        </span>
      </header>

      <main className="max-w-7xl mx-auto p-6">

        <div className="flex justify-between items-center mb-8">

          <div>
            <h2 className="text-3xl font-bold">
              Landlord Dashboard
            </h2>

            <p className="text-gray-500 mt-2">
              Welcome back, {user?.name}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <span className={`rounded-full px-3 py-1 text-xs font-semibold ${
                verificationStatus === "verified"
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-amber-100 text-amber-800"
              }`}>
                {verificationStatus === "verified"
                  ? "Verified landlord"
                  : `Verification: ${verificationStatus.replaceAll("_", " ")}`}
              </span>
              <Link
                to="/landlord/verification"
                className="text-sm font-semibold text-blue-700 hover:underline"
              >
                Manage verification
              </Link>
            </div>
            {verificationError && (
              <p role="status" className="mt-2 text-xs text-amber-700">
                {verificationError}
              </p>
            )}
          </div>

          <Link
            to="/landlord/add-property"
            className="bg-blue-700 text-white px-5 py-3 rounded-lg hover:bg-blue-800"
          >
            + Add Property
          </Link>

          <Link to="/landlord/inquiries">
            Received Inquiries
          </Link>

        </div>

        {error && (
          <p className="text-red-600 mb-4">{error}</p>
        )}

        {success && (
          <p role="status" className="mb-5 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-emerald-800">
            {success}
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">

          {statCards.map((card) => (
            <StatCard
              key={card.title}
              title={card.title}
              value={card.value}
              icon={card.icon}
              tone={card.tone}
            />
          ))}

        </div>

        <section className="mt-10 bg-white rounded-xl shadow-sm p-6">

          <div className="flex justify-between items-center mb-6">
            <h3 className="text-xl font-bold">
              My Properties
            </h3>

            <Link
              to="/landlord/add-property"
              className="text-blue-700 font-semibold"
            >
              Add New
            </Link>
          </div>

          {properties.length === 0 ? (
            <p className="text-gray-500">
              You haven't added any properties yet.
            </p>
          ) : (

            <div className="overflow-x-auto">

              <table className="w-full text-left">

                <thead>
                  <tr className="border-b text-gray-500">
                    <th className="p-3">Images</th>
                    <th className="p-3">Property</th>
                    <th className="p-3">Location</th>
                    <th className="p-3">Price</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Listing period</th>
                    <th className="p-3">Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {properties.map((property) => (

                    <tr
                      key={property._id}
                      className="border-b"
                    >

                      <td className="p-3">
                        {property.images?.length > 0 ? (
                          <img
                            src={getImageUrl(property.images[0]._id || property.images[0])}
                            alt={property.title}
                            className="w-24 h-20 object-cover rounded-lg"
                          />
                        ) : (
                          <div className="w-24 h-20 bg-gray-200 rounded-lg flex items-center justify-center">
                            No Image
                          </div>
                        )}
                      </td>

                      <td className="p-3 font-medium">
                        {property.title}
                      </td>

                      <td className="p-3">
                        {property.location.city}
                      </td>

                      <td className="p-3">
                        LKR {property.price.toLocaleString()}
                      </td>

                      <td className="p-3">
                        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                          {getListingStatus(property)}
                        </span>
                      </td>

                      <td className="p-3 text-sm text-gray-600">
                        {property.expiresAt
                          ? `Expires ${new Date(property.expiresAt).toLocaleDateString("en-LK")}`
                          : property.status === "Pending"
                            ? "Starts after approval"
                            : "No expiry date"}
                      </td>

                      <td className="p-3">
                        <div className="flex min-w-40 flex-col items-start gap-2">
                          <Link
                            to={`/landlord/edit-property/${property._id}`}
                            className="text-blue-700 font-semibold hover:underline"
                          >
                            Edit
                          </Link>
                          <Link
                            to={`/landlord/analytics/${property._id}`}
                            className="text-sm font-semibold text-indigo-700 hover:underline"
                          >
                            Analytics
                          </Link>
                          {getListingStatus(property) === "Expired" ? (
                            <button
                              type="button"
                              disabled={updatingPropertyId === property._id}
                              onClick={() => updateAvailability(property, "renew")}
                              className="rounded-md bg-orange-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-orange-600 disabled:opacity-50"
                            >
                              {updatingPropertyId === property._id ? "Renewing…" : "Renew listing"}
                            </button>
                          ) : property.status === "Approved" ? (
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                disabled={updatingPropertyId === property._id || property.isAvailable}
                                onClick={() => updateAvailability(property, "available")}
                                className="rounded-md border border-emerald-200 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 disabled:opacity-40"
                              >
                                Make available
                              </button>
                              <button
                                type="button"
                                disabled={updatingPropertyId === property._id || !property.isAvailable}
                                onClick={() => updateAvailability(property, "unavailable")}
                                className="rounded-md border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-slate-700 disabled:opacity-40"
                              >
                                Pause
                              </button>
                              <button
                                type="button"
                                disabled={updatingPropertyId === property._id}
                                onClick={() => updateAvailability(property, "rented")}
                                className="rounded-md border border-blue-200 px-2.5 py-1.5 text-xs font-semibold text-blue-800 disabled:opacity-40"
                              >
                                Mark rented
                              </button>
                            </div>
                          ) : property.status === "Rented" ? (
                            <button
                              type="button"
                              disabled={updatingPropertyId === property._id}
                              onClick={() => updateAvailability(property, "available")}
                              className="rounded-md border border-emerald-200 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 disabled:opacity-40"
                            >
                              Mark available
                            </button>
                          ) : null}
                          {property.statusHistory?.length > 0 && (
                            <details className="mt-1 max-w-xs text-xs text-gray-600">
                              <summary className="cursor-pointer font-semibold text-slate-700">
                                Listing history
                              </summary>
                              <ul className="mt-2 space-y-2">
                                {[...property.statusHistory].slice(-4).reverse().map((entry, index) => (
                                  <li key={`${entry.status}-${entry.at}-${index}`} className="border-l-2 border-blue-200 pl-2">
                                    <span className="font-semibold">{entry.status}</span>
                                    {entry.at && (
                                      <span> · {new Date(entry.at).toLocaleDateString("en-LK")}</span>
                                    )}
                                    {entry.note && <p className="mt-0.5">{entry.note}</p>}
                                  </li>
                                ))}
                              </ul>
                            </details>
                          )}
                        </div>
                      </td>

                    </tr>

                  ))}
                </tbody>

              </table>

            </div>
          )}

        </section>

      </main>

    </div>
  );
};

export default Dashboard;