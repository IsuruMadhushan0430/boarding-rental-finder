import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import StatCard from "../../components/StatCard";
import AnalyticsChart from "../../components/analytics/AnalyticsChart";
import {
  getLandlordOverview,
  getLandlordProperties,
  getLandlordPropertyAnalytics,
} from "../../services/analyticsService";

const periods = [
  ["7d", "Last 7 days"],
  ["30d", "Last 30 days"],
  ["90d", "Last 90 days"],
  ["all", "All time"],
];

const statusFor = (property) => {
  if (
    ["Approved", "Rented"].includes(property.status) &&
    property.expiresAt &&
    new Date(property.expiresAt) <= new Date()
  ) return "Expired";
  if (property.status === "Approved" && !property.isAvailable) return "Unavailable";
  return property.status;
};

const formatDate = (date) => date ? new Date(date).toLocaleDateString("en-LK") : "—";

function Analytics() {
  const { propertyId } = useParams();
  const [period, setPeriod] = useState("30d");
  const [overview, setOverview] = useState(null);
  const [properties, setProperties] = useState([]);
  const [pagination, setPagination] = useState({});
  const [propertyAnalytics, setPropertyAnalytics] = useState(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    const request = propertyId
      ? getLandlordPropertyAnalytics(propertyId, period)
      : Promise.all([
          getLandlordOverview(period),
          getLandlordProperties(period, page),
        ]);
    request
      .then((response) => {
        if (!active) return;
        if (propertyId) {
          setPropertyAnalytics(response);
        } else {
          setOverview(response[0]);
          setProperties(response[1].properties || []);
          setPagination(response[1].pagination || {});
        }
      })
      .catch((err) => {
        if (active) {
          setError(err.response?.data?.message || "Unable to load analytics.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [page, period, propertyId]);

  const data = propertyAnalytics?.trends || overview?.trends || [];
  const totals = propertyAnalytics?.property || overview?.totals || {};
  const cards = propertyId
    ? [
        ["Total Views", totals.totalViews, "eye", "blue"],
        ["Unique Views", totals.uniqueViews, "users", "indigo"],
        ["Inquiries", totals.totalInquiries, "message", "green"],
        ["Saved", totals.totalSaves, "check", "purple"],
        ["Viewing Requests", totals.appointmentRequests, "clock", "amber"],
        ["Accepted Viewings", totals.acceptedAppointments, "check", "green"],
        ["Completed Viewings", totals.completedAppointments, "home", "cyan"],
      ]
    : [
        ["Properties", totals.totalProperties, "building", "blue"],
        ["Active Listings", totals.availableProperties, "check", "green"],
        ["Total Views", totals.totalViews, "eye", "indigo"],
        ["Unique Views", totals.uniqueViews, "users", "cyan"],
        ["Inquiries", totals.totalInquiries, "message", "purple"],
        ["Saved Properties", totals.totalSaves, "check", "rose"],
        ["Viewing Requests", totals.appointmentRequests, "clock", "amber"],
        ["Accepted Viewings", totals.acceptedAppointments, "check", "green"],
        ["Completed Viewings", totals.completedAppointments, "home", "cyan"],
        ["Expired", totals.expiredProperties, "archive", "slate"],
      ];

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-orange-600">
              Landlord workspace
            </p>
            <h1 className="mt-1 text-3xl font-bold text-slate-900">
              {propertyId ? "Property performance" : "Property analytics"}
            </h1>
            <p className="mt-2 text-slate-600">
              Engagement figures are based on recorded views, inquiries, saves and viewing requests.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            {propertyId && (
              <Link
                to="/landlord/analytics"
                className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 font-semibold text-slate-700 hover:bg-slate-100"
              >
                All properties
              </Link>
            )}
            <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2">
              <span className="text-sm font-medium text-slate-600">Period</span>
              <select
                value={period}
                onChange={(event) => {
                  setPage(1);
                  setPeriod(event.target.value);
                }}
                className="bg-transparent text-sm font-semibold text-slate-800 outline-none"
              >
                {periods.map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </label>
          </div>
        </div>

        {error && (
          <p role="alert" className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            {error}
          </p>
        )}
        {loading ? (
          <div className="rounded-xl border bg-white p-8 text-slate-600">Loading analytics…</div>
        ) : !error && (
          <>
            {propertyId && propertyAnalytics?.property && (
              <section className="mb-6 flex flex-wrap items-center gap-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                {propertyAnalytics.property.images?.[0] && (
                  <img
                    src={`${import.meta.env.VITE_API_URL}/api/images/${propertyAnalytics.property.images[0]}`}
                    alt=""
                    className="h-24 w-36 rounded-lg object-cover"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <h2 className="text-xl font-bold text-slate-900">{propertyAnalytics.property.title}</h2>
                  <p className="mt-1 text-sm text-slate-600">
                    {propertyAnalytics.property.location?.city}, {propertyAnalytics.property.location?.district}
                    {" · "}LKR {Number(propertyAnalytics.property.price).toLocaleString("en-LK")} / month
                  </p>
                  <p className="mt-2 text-sm text-slate-500">
                    Status: {statusFor(propertyAnalytics.property)} · Expires: {formatDate(propertyAnalytics.property.expiresAt)}
                  </p>
                </div>
                <Link
                  to={`/landlord/edit-property/${propertyId}`}
                  className="rounded-lg bg-blue-700 px-4 py-2.5 font-semibold text-white hover:bg-blue-800"
                >
                  Edit listing
                </Link>
              </section>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {cards.map(([title, value, icon, tone]) => (
                <StatCard
                  key={title}
                  title={title}
                  value={Number(value || 0).toLocaleString()}
                  icon={icon}
                  tone={tone}
                />
              ))}
            </div>

            <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-2">
              <AnalyticsChart title="Property views" data={data} valueKey="views" color="#073763" />
              <AnalyticsChart title="Inquiries received" data={data} valueKey="inquiries" color="#FF7900" />
              <AnalyticsChart title="Saves" data={data} valueKey="saves" color="#7c3aed" />
              <AnalyticsChart title="Viewing requests" data={data} valueKey="appointments" color="#0f766e" />
            </div>

            {!propertyId && (
              <section className="mt-8 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5">
                  <div>
                    <h2 className="text-xl font-bold text-slate-900">Listing performance</h2>
                    <p className="mt-1 text-sm text-slate-500">Engagement is shown for the selected date range.</p>
                  </div>
                  <Link to="/landlord/dashboard" className="font-semibold text-blue-700 hover:underline">
                    Manage listings
                  </Link>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[820px] text-left text-sm">
                    <thead className="bg-slate-50 text-slate-500">
                      <tr>
                        <th className="p-3">Property</th>
                        <th className="p-3">Status / expiry</th>
                        <th className="p-3">Views</th>
                        <th className="p-3">Inquiries</th>
                        <th className="p-3">Saves</th>
                        <th className="p-3">Viewings</th>
                        <th className="p-3">Analytics</th>
                      </tr>
                    </thead>
                    <tbody>
                      {properties.map((property) => (
                        <tr key={property._id} className="border-t border-slate-100">
                          <td className="p-3">
                            <p className="font-semibold text-slate-800">{property.title}</p>
                            <p className="mt-1 text-xs text-slate-500">
                              {property.location?.city} · LKR {Number(property.price).toLocaleString("en-LK")}
                            </p>
                          </td>
                          <td className="p-3">
                            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                              {statusFor(property)}
                            </span>
                            <p className="mt-2 text-xs text-slate-500">Expires {formatDate(property.expiresAt)}</p>
                          </td>
                          <td className="p-3 font-semibold">{property.totalViews || 0}</td>
                          <td className="p-3">{property.totalInquiries || 0}</td>
                          <td className="p-3">{property.totalSaves || 0}</td>
                          <td className="p-3">{property.appointmentRequests || 0}</td>
                          <td className="p-3">
                            <Link
                              to={`/landlord/analytics/${property._id}`}
                              className="font-semibold text-blue-700 hover:underline"
                            >
                              Details
                            </Link>
                          </td>
                        </tr>
                      ))}
                      {!properties.length && (
                        <tr><td colSpan="7" className="p-8 text-center text-slate-500">No listings found.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
                {pagination.totalPages > 1 && (
                  <div className="flex items-center justify-center gap-4 border-t border-slate-100 p-4">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => setPage((current) => current - 1)}
                      className="rounded-lg border px-3 py-2 disabled:opacity-40"
                    >
                      Previous
                    </button>
                    <span className="text-sm text-slate-600">Page {page} of {pagination.totalPages}</span>
                    <button
                      type="button"
                      disabled={page >= pagination.totalPages}
                      onClick={() => setPage((current) => current + 1)}
                      className="rounded-lg border px-3 py-2 disabled:opacity-40"
                    >
                      Next
                    </button>
                  </div>
                )}
              </section>
            )}
          </>
        )}
      </div>
    </main>
  );
}

export default Analytics;
