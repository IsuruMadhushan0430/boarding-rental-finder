import { useEffect, useState } from "react";
import { BrowserRouter, Routes, Route, Link } from "react-router-dom";

import Login from "./pages/Login";
import Register from "./pages/Register";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import Dashboard from "./pages/landlord/Dashboard";
import AddProperty from "./pages/landlord/AddProperty";
import EditProperty from "./pages/landlord/EditProperty";
import PropertyListings from "./pages/public/PropertyListings";
import PropertyDetails from "./pages/public/PropertyDetails";
import MyInquiries from "./pages/MyInquiries";
import LandlordInquiries from "./pages/LandlordInquiries";
import AdminReports from "./pages/AdminReports";
import AdminDashboard from "./pages/AdminDashboard";
import AdminProperties from "./pages/AdminProperties";
import AdminUsers from "./pages/AdminUsers";
import SavedProperties from "./pages/SavedProperties";
import CompareProperties from "./pages/CompareProperties";
import Conversation from "./pages/Conversation";
import Notifications from "./pages/Notifications";
import SavedSearches from "./pages/SavedSearches";
import MyAppointments from "./pages/MyAppointments";
import LandlordAppointments from "./pages/LandlordAppointments";
import AppointmentDetails from "./pages/AppointmentDetails";
import LandlordVerification from "./pages/landlord/LandlordVerification";
import AdminVerifications from "./pages/AdminVerifications";
import AdminVerificationDetails from "./pages/AdminVerificationDetails";
import AdminAuditLogs from "./pages/AdminAuditLogs";
import Analytics from "./pages/landlord/Analytics";
import AdminAnalytics from "./pages/AdminAnalytics";
import DiscoveryPreferences from "./pages/DiscoveryPreferences";

import ProtectedRoute from "./components/ProtectedRoute";
import SiteNavbar from "./components/SiteNavbar";
import PropertyCard from "./components/property/PropertyCard";
import { getHomeDiscovery } from "./services/discoveryService";
import { useAuth } from "./context/AuthContext";
import homeBackground from "./assets/background.jpg";
import logo from "./assets/logo.png";

function DiscoveryHomeSections() {
  const { user, loading: authLoading } = useAuth();
  const [discovery, setDiscovery] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (authLoading) return undefined;
    let active = true;
    getHomeDiscovery()
      .then((result) => {
        if (active) {
          setDiscovery(result);
          setError("");
          setLoading(false);
        }
      })
      .catch((requestError) => {
        if (active) {
          setError(requestError.response?.data?.message || "Unable to load property discoveries.");
          setLoading(false);
        }
      });
    return () => { active = false; };
  }, [authLoading, user?.role]);

  if (loading) {
    return (
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="grid gap-5 md:grid-cols-3">
          {[1, 2, 3].map((item) => <div key={item} className="h-72 animate-pulse rounded-2xl bg-white shadow-sm" />)}
        </div>
      </section>
    );
  }
  if (error) {
    return <p role="status" className="mx-auto my-8 max-w-7xl rounded-xl bg-amber-50 p-4 text-amber-800">{error}</p>;
  }

  const renderSection = (title, items, description) => items?.length > 0 && (
    <section className="mb-12">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-[#073763]">{title}</h2>
          {description && <p className="mt-1 text-sm text-slate-600">{description}</p>}
        </div>
        <Link to="/properties" className="font-semibold text-blue-700 hover:text-blue-900">See all properties</Link>
      </div>
      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {items.map((property) => <PropertyCard key={property._id} property={property} />)}
      </div>
    </section>
  );

  return (
    <section className="bg-slate-50 px-4 py-12 sm:px-6">
      <div className="mx-auto max-w-7xl">
        {user?.role === "seeker" && discovery?.recommendations?.length > 0 && (
          <div className="mb-12">
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-sm font-bold uppercase tracking-[0.14em] text-orange-600">Picked for you</p>
                <h2 className="mt-1 text-2xl font-bold text-[#073763]">Recommended properties</h2>
                <p className="mt-1 text-sm text-slate-600">Recommendations are based on your saved searches and activity.</p>
              </div>
              <Link to="/discovery-preferences" className="rounded-lg border border-blue-200 bg-white px-4 py-2 font-semibold text-blue-800 hover:bg-blue-50">Edit preferences</Link>
            </div>
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {discovery.recommendations.map((property) => <PropertyCard key={property._id} property={property} />)}
            </div>
          </div>
        )}
        {user?.role === "seeker" && !discovery?.recommendations?.length && (
          <div className="mb-12 rounded-2xl border border-orange-100 bg-white p-6 sm:flex sm:items-center sm:justify-between">
            <div>
              <h2 className="text-xl font-bold text-[#073763]">Personalize your property discovery</h2>
              <p className="mt-1 text-slate-600">Set your preferences to get more relevant recommendations.</p>
            </div>
            <Link to="/discovery-preferences" className="mt-4 inline-flex rounded-lg bg-orange-500 px-4 py-2.5 font-semibold text-white hover:bg-orange-600 sm:mt-0">Set preferences</Link>
          </div>
        )}
        {renderSection("Popular properties", discovery?.popular, "Listings with the most real views, saves, and inquiries.")}
        {renderSection("Recently listed", discovery?.recent)}
        <section>
          <h2 className="text-2xl font-bold text-[#073763]">Explore actual listing locations</h2>
          <p className="mt-1 text-sm text-slate-600">Choose a city or district with currently available properties.</p>
          {discovery?.locations?.cities?.length ? (
            <div className="mt-4 flex flex-wrap gap-2">
              {discovery.locations.cities.slice(0, 16).map(({ _id: city, count }) => (
                <Link key={city} to={`/properties?city=${encodeURIComponent(city)}`} className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:border-blue-300 hover:text-blue-800">
                  {city} <span className="text-slate-400">({count})</span>
                </Link>
              ))}
            </div>
          ) : (
            <p className="mt-4 rounded-xl bg-white p-5 text-slate-600">Location highlights will appear as properties are listed.</p>
          )}
        </section>
      </div>
    </section>
  );
}

function Home() {
  const { user } = useAuth();

  return (
    <main className="min-h-screen bg-slate-50">
      <div
        className="relative isolate flex min-h-[calc(100vh-113px)] items-center justify-center overflow-hidden bg-cover bg-center px-4 py-12 text-center"
        style={{
          backgroundImage: `linear-gradient(125deg, rgba(239, 246, 255, 0.88), rgba(255, 255, 255, 0.72)), url(${homeBackground})`,
        }}
      >
        <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden" aria-hidden="true">
          <div className="absolute -left-24 top-1/4 h-72 w-72 rounded-full bg-sky-300/30 blur-3xl" />
          <div className="absolute -right-20 bottom-0 h-80 w-80 rounded-full bg-orange-200/40 blur-3xl" />
        </div>

        <section className="relative w-full max-w-4xl rounded-3xl border border-white/70 bg-white/75 px-6 py-12 shadow-2xl shadow-slate-900/10 backdrop-blur-md sm:px-12 sm:py-16">
        <p className="mb-4 text-sm font-semibold uppercase tracking-[0.25em] text-orange-500">
          Find. List. Connect.
        </p>
        <img
          src={logo}
          alt="BoardingHub"
          className="mx-auto w-56 max-w-full rounded-xl shadow-md ring-1 ring-black/5 sm:w-72"
        />
        {user ? (
          <div className="mt-4">
            <p className="text-lg font-semibold text-slate-800">Welcome, {user.name}</p>
            <p className="mt-1 text-sm capitalize text-slate-500">{user.role} dashboard</p>
          </div>
        ) : (
          <p className="mx-auto mt-4 max-w-xl text-base leading-7 text-slate-600 sm:text-lg">
            Find a boarding place or manage rental listings. Your next home is
            closer than you think.
          </p>
        )}

        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link
            to="/properties"
            className="rounded-xl bg-blue-700 px-5 py-3 font-semibold text-white shadow-lg shadow-blue-900/15 transition hover:-translate-y-0.5 hover:bg-blue-800"
          >
            Find Properties
          </Link>

          {user?.role === "seeker" && (
            <>
              <Link
                to="/discovery-preferences"
                className="rounded-xl border border-orange-300 bg-orange-50 px-5 py-3 font-semibold text-orange-800 transition hover:-translate-y-0.5 hover:bg-orange-100"
              >
                Recommendation Preferences
              </Link>
              <Link
                to="/my-inquiries"
                className="rounded-xl border border-blue-700/30 bg-white/70 px-5 py-3 font-semibold text-blue-700 transition hover:-translate-y-0.5 hover:bg-white"
              >
                My Inquiries
              </Link>
              <Link
                to="/saved-searches"
                className="rounded-xl border border-orange-300 bg-orange-50 px-5 py-3 font-semibold text-orange-800 transition hover:-translate-y-0.5 hover:bg-orange-100"
              >
                Saved Searches
              </Link>
              <Link
                to="/my-appointments"
                className="rounded-xl border border-blue-700/30 bg-white/70 px-5 py-3 font-semibold text-blue-700 transition hover:-translate-y-0.5 hover:bg-white"
              >
                My Appointments
              </Link>
            </>
          )}
          {user?.role === "landlord" && (
            <>
              <Link
                to="/landlord/dashboard"
                className="rounded-xl border border-blue-700/30 bg-white/70 px-5 py-3 font-semibold text-blue-700 transition hover:-translate-y-0.5 hover:bg-white"
              >
                Landlord Dashboard
              </Link>
              <Link
                to="/landlord/inquiries"
                className="rounded-xl border border-blue-700/30 bg-white/70 px-5 py-3 font-semibold text-blue-700 transition hover:-translate-y-0.5 hover:bg-white"
              >
                Received Inquiries
              </Link>
              <Link
                to="/landlord/appointments"
                className="rounded-xl border border-orange-300 bg-orange-50 px-5 py-3 font-semibold text-orange-800 transition hover:-translate-y-0.5 hover:bg-orange-100"
              >
                Viewing Appointments
              </Link>
              <Link
                to="/landlord/analytics"
                className="rounded-xl border border-blue-700/30 bg-white/70 px-5 py-3 font-semibold text-blue-700 transition hover:-translate-y-0.5 hover:bg-white"
              >
                Property Analytics
              </Link>
            </>
          )}
          {user?.role === "admin" && (
            <>
              <Link
                to="/admin/dashboard"
                className="rounded-xl border border-blue-700/30 bg-white/70 px-5 py-3 font-semibold text-blue-700 transition hover:-translate-y-0.5 hover:bg-white"
              >
                Admin Dashboard
              </Link>
              <Link
                to="/admin/reports"
                className="rounded-xl border border-blue-700/30 bg-white/70 px-5 py-3 font-semibold text-blue-700 transition hover:-translate-y-0.5 hover:bg-white"
              >
                Property Reports
              </Link>
              <Link
                to="/admin/analytics"
                className="rounded-xl border border-blue-700/30 bg-white/70 px-5 py-3 font-semibold text-blue-700 transition hover:-translate-y-0.5 hover:bg-white"
              >
                Platform Analytics
              </Link>
            </>
          )}
        </div>
      </section>
      </div>
      <DiscoveryHomeSections />
    </main>
  );
}

function App() {
  return (
    <BrowserRouter>
      <SiteNavbar />
      <Routes>

        <Route path="/" element={<Home />} />

        <Route path="/login" element={<Login />} />

        <Route path="/register" element={<Register />} />

        <Route path="/forgot-password" element={<ForgotPassword />} />

        <Route path="/reset-password" element={<ResetPassword />} />

        <Route
          path="/landlord/dashboard"
          element={
            <ProtectedRoute allowedRoles={["landlord"]}>
              <Dashboard />
            </ProtectedRoute>
          }
        />

        <Route
          path="/landlord/add-property"
          element={
            <ProtectedRoute allowedRoles={["landlord"]}>
              <AddProperty />
            </ProtectedRoute>
          }
        />

        <Route
          path="/landlord/edit-property/:id"
          element={
            <ProtectedRoute allowedRoles={["landlord"]}>
              <EditProperty />
            </ProtectedRoute>
          }
        />

        <Route
          path="/landlord/verification"
          element={
            <ProtectedRoute allowedRoles={["landlord"]}>
              <LandlordVerification />
            </ProtectedRoute>
          }
        />

        <Route
          path="/landlord/analytics"
          element={
            <ProtectedRoute allowedRoles={["landlord"]}>
              <Analytics />
            </ProtectedRoute>
          }
        />
        <Route
          path="/landlord/analytics/:propertyId"
          element={
            <ProtectedRoute allowedRoles={["landlord"]}>
              <Analytics />
            </ProtectedRoute>
          }
        />

        <Route path="/properties" element={<PropertyListings />} />
        <Route path="/properties/:id" element={<PropertyDetails />} />

        <Route
          path="/my-inquiries"
          element={
            <ProtectedRoute allowedRoles={["seeker"]}>
              <MyInquiries />
            </ProtectedRoute>
          }
        />

        <Route
          path="/my-appointments"
          element={
            <ProtectedRoute allowedRoles={["seeker"]}>
              <MyAppointments />
            </ProtectedRoute>
          }
        />

        <Route
          path="/landlord/appointments"
          element={
            <ProtectedRoute allowedRoles={["landlord"]}>
              <LandlordAppointments />
            </ProtectedRoute>
          }
        />

        <Route
          path="/appointments/:id"
          element={
            <ProtectedRoute allowedRoles={["seeker", "landlord"]}>
              <AppointmentDetails />
            </ProtectedRoute>
          }
        />

        <Route
          path="/saved-properties"
          element={
            <ProtectedRoute allowedRoles={["seeker"]}>
              <SavedProperties />
            </ProtectedRoute>
          }
        />

        <Route
          path="/saved-searches"
          element={
            <ProtectedRoute allowedRoles={["seeker"]}>
              <SavedSearches />
            </ProtectedRoute>
          }
        />

        <Route
          path="/discovery-preferences"
          element={
            <ProtectedRoute allowedRoles={["seeker"]}>
              <DiscoveryPreferences />
            </ProtectedRoute>
          }
        />

        <Route
          path="/compare-properties"
          element={
            <ProtectedRoute allowedRoles={["seeker"]}>
              <CompareProperties />
            </ProtectedRoute>
          }
        />

        <Route
          path="/landlord/inquiries"
          element={
            <ProtectedRoute allowedRoles={["landlord"]}>
              <LandlordInquiries />
            </ProtectedRoute>
          }
        />

        <Route
          path="/conversations/:inquiryId"
          element={
            <ProtectedRoute allowedRoles={["seeker", "landlord"]}>
              <Conversation />
            </ProtectedRoute>
          }
        />

        <Route
          path="/notifications"
          element={
            <ProtectedRoute allowedRoles={["seeker", "landlord", "admin"]}>
              <Notifications />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/dashboard"
          element={
            <ProtectedRoute allowedRoles={["admin"]}>
              <AdminDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/analytics"
          element={
            <ProtectedRoute allowedRoles={["admin"]}>
              <AdminAnalytics />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/reports"
          element={
            <ProtectedRoute allowedRoles={["admin"]}>
              <AdminReports />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/properties"
          element={
            <ProtectedRoute allowedRoles={["admin"]}>
              <AdminProperties />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/users"
          element={
            <ProtectedRoute allowedRoles={["admin"]}>
              <AdminUsers />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/verifications"
          element={
            <ProtectedRoute allowedRoles={["admin"]}>
              <AdminVerifications />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/verifications/:id"
          element={
            <ProtectedRoute allowedRoles={["admin"]}>
              <AdminVerificationDetails />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/audit-logs"
          element={
            <ProtectedRoute allowedRoles={["admin"]}>
              <AdminAuditLogs />
            </ProtectedRoute>
          }
        />

      </Routes>
    </BrowserRouter>
  );
}

export default App;