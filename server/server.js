const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const http = require("http");

const connectDB = require("./config/db");

const authRoutes = require("./routes/authRoutes");
const propertyRoutes = require("./routes/propertyRoutes");
const imageRoutes = require("./routes/imageRoutes");
const publicPropertyRoutes = require("./routes/publicPropertyRoutes");
const propertyDetailsRoutes = require("./routes/propertyDetailsRoutes");
const inquiryRoutes = require("./routes/inquiryRoutes");
const reportRoutes = require("./routes/reportRoutes");
const adminPropertyRoutes = require("./routes/adminPropertyRoutes");
const adminUserRoutes = require("./routes/adminUserRoutes");
const savedPropertyRoutes = require("./routes/savedPropertyRoutes");
const messageRoutes = require("./routes/messageRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const savedSearchRoutes = require("./routes/savedSearchRoutes");
const appointmentRoutes = require("./routes/appointmentRoutes");
const landlordVerificationRoutes = require("./routes/landlordVerificationRoutes");
const auditLogRoutes = require("./routes/auditLogRoutes");
const analyticsRoutes = require("./routes/analyticsRoutes");
const discoveryPreferenceRoutes = require("./routes/discoveryPreferenceRoutes");
const recommendationRoutes = require("./routes/recommendationRoutes");
const { initializeSocketServer } = require("./realtime/socketServer");
const { startDailySavedSearchScheduler } = require("./services/dailySavedSearchScheduler");
const {
  processPropertyLifecycle,
  startPropertyLifecycleScheduler,
} = require("./services/propertyLifecycleScheduler");
const { getPropertyLifecycleConfig } = require("./services/propertyLifecycleService");
const Appointment = require("./models/Appointment");
const AppointmentSlot = require("./models/AppointmentSlot");
const AuditLog = require("./models/AuditLog");
const Property = require("./models/Property");
const PropertyView = require("./models/PropertyView");
const DiscoveryPreference = require("./models/DiscoveryPreference");
const { backfillPropertyGeoPoints } = require("./services/propertyDiscoveryService");
const LandlordVerification = require("./models/LandlordVerification");
const LandlordVerificationDocument = require("./models/LandlordVerificationDocument");
const { getAppointmentConfig } = require("./services/appointmentConflictService");

dotenv.config();

const app = express();

// Middleware
app.use(express.json());

app.use(
  cors({
    origin: process.env.CLIENT_URL,
  })
);

app.use("/api/auth", authRoutes);
app.use("/api/properties", propertyRoutes);
app.use("/api/images", imageRoutes);
app.use("/api/public/properties", publicPropertyRoutes);
app.use("/api/public/property-details", propertyDetailsRoutes);
app.use("/api/inquiries", inquiryRoutes);
app.use("/api/reports", reportRoutes);
app.use("/api/admin/properties", adminPropertyRoutes);
app.use("/api/admin/users", adminUserRoutes);
app.use("/api/saved-properties", savedPropertyRoutes);
app.use("/api/messages", messageRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/saved-searches", savedSearchRoutes);
app.use("/api/appointments", appointmentRoutes);
app.use("/api/landlord-verification", landlordVerificationRoutes);
app.use("/api/admin/audit-logs", auditLogRoutes);
app.use("/api/analytics", analyticsRoutes);
app.use("/api/discovery-preferences", discoveryPreferenceRoutes);
app.use("/api/recommendations", recommendationRoutes);

// Test API
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "BoardingHub API is running!",
  });
});

// Start server
const PORT = process.env.PORT || 5000;
const httpServer = http.createServer(app);

initializeSocketServer(httpServer);

const startServer = async () => {
  getAppointmentConfig();
  getPropertyLifecycleConfig();
  await connectDB();
  await Promise.all([
    Appointment.init(),
    AppointmentSlot.init(),
    AuditLog.init(),
    LandlordVerification.init(),
    LandlordVerificationDocument.init(),
    Property.init(),
    PropertyView.init(),
    DiscoveryPreference.init(),
  ]);
  await backfillPropertyGeoPoints();
  await processPropertyLifecycle();
  startDailySavedSearchScheduler();
  startPropertyLifecycleScheduler();

  httpServer.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
};

startServer();