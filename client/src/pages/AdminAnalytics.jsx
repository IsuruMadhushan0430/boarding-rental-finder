import { useEffect, useState } from "react";
import StatCard from "../components/StatCard";
import AnalyticsChart from "../components/analytics/AnalyticsChart";
import { getAdminAnalytics } from "../services/analyticsService";

const periods = [
  ["7d", "Last 7 days"],
  ["30d", "Last 30 days"],
  ["90d", "Last 90 days"],
  ["all", "All time"],
];

function AdminAnalytics() {
  const [period, setPeriod] = useState("30d");
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    getAdminAnalytics(period)
      .then((result) => {
        if (active) setAnalytics(result);
      })
      .catch((err) => {
        if (active) setError(err.response?.data?.message || "Unable to load platform analytics.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [period]);

  const totals = analytics?.totals || {};
  const cards = [
    ["Total Users", totals.totalUsers, "users", "blue"],
    ["Seekers", totals.seekers, "user", "indigo"],
    ["Landlords", totals.landlords, "home", "cyan"],
    ["Verified Landlords", totals.verifiedLandlords, "shield", "green"],
    ["Properties", totals.totalProperties, "building", "purple"],
    ["Active Listings", totals.availableProperties, "check", "green"],
    ["Property Views", totals.totalViews, "eye", "amber"],
    ["Inquiries", totals.totalInquiries, "message", "rose"],
  ];

  const maxBar = Math.max(
    1,
    ...(analytics?.listings?.byType || []).map((item) => item.count)
  );

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-orange-600">Administration</p>
            <h1 className="mt-1 text-3xl font-bold text-slate-900">Platform analytics</h1>
            <p className="mt-2 text-slate-600">Real totals from users, property records and platform activity.</p>
          </div>
          <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2">
            <span className="text-sm font-medium text-slate-600">Period</span>
            <select
              value={period}
              onChange={(event) => setPeriod(event.target.value)}
              className="bg-transparent text-sm font-semibold text-slate-800 outline-none"
            >
              {periods.map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>
        </div>

        {error && (
          <p role="alert" className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            {error}
          </p>
        )}
        {loading ? (
          <div className="rounded-xl border bg-white p-8 text-slate-600">Loading platform analytics…</div>
        ) : analytics && (
          <>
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
              <AnalyticsChart title="New users" data={analytics.trends} valueKey="users" color="#073763" />
              <AnalyticsChart title="New listings" data={analytics.trends} valueKey="listings" color="#FF7900" />
              <AnalyticsChart title="Property views" data={analytics.trends} valueKey="views" color="#7c3aed" />
              <AnalyticsChart title="Inquiries" data={analytics.trends} valueKey="inquiries" color="#0f766e" />
              <AnalyticsChart title="Viewing requests" data={analytics.trends} valueKey="appointments" color="#db2777" />
            </div>
            <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-3">
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-3">
                <h2 className="font-bold text-slate-900">Most viewed listings in this period</h2>
                <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {(analytics.listings?.topViewed || []).map((property) => (
                    <div key={property._id} className="rounded-xl border border-slate-100 bg-slate-50 p-4">
                      <p className="font-semibold text-slate-900">{property.title}</p>
                      <p className="mt-1 text-sm text-slate-500">
                        {property.city}, {property.district} · {property.status}
                      </p>
                      <p className="mt-3 text-sm font-semibold text-blue-800">
                        {property.views} views · {property.uniqueViews} unique
                      </p>
                    </div>
                  ))}
                  {!analytics.listings?.topViewed?.length && (
                    <p className="text-sm text-slate-500">No listing views recorded for this period.</p>
                  )}
                </div>
              </section>
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="font-bold text-slate-900">Listing status</h2>
                <div className="mt-4 space-y-3">
                  {(analytics.listings?.byStatus || []).map((item) => (
                    <div key={item._id}>
                      <div className="mb-1 flex justify-between text-sm">
                        <span className="text-slate-600">{item._id}</span>
                        <span className="font-semibold text-slate-900">{item.count}</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-blue-700"
                          style={{ width: `${Math.min(100, (item.count / Math.max(1, totals.totalProperties)) * 100)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </section>
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="font-bold text-slate-900">Property types</h2>
                <div className="mt-4 space-y-3">
                  {(analytics.listings?.byType || []).map((item) => (
                    <div key={item._id}>
                      <div className="mb-1 flex justify-between gap-3 text-sm">
                        <span className="truncate text-slate-600">{item._id || "Unspecified"}</span>
                        <span className="font-semibold text-slate-900">{item.count}</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-orange-500"
                          style={{ width: `${Math.min(100, (item.count / maxBar) * 100)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </section>
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="font-bold text-slate-900">Top districts</h2>
                <div className="mt-4 space-y-3">
                  {(analytics.listings?.byDistrict || []).map((item, index) => (
                    <div key={item._id || index} className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2 text-sm">
                      <span className="truncate text-slate-600">{item._id || "Unspecified"}</span>
                      <span className="font-semibold text-slate-900">{item.count}</span>
                    </div>
                  ))}
                  {!analytics.listings?.byDistrict?.length && (
                    <p className="text-sm text-slate-500">No listing locations recorded.</p>
                  )}
                </div>
              </section>
            </div>
          </>
        )}
      </div>
    </main>
  );
}

export default AdminAnalytics;
