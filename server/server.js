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
const { initializeSocketServer } = require("./realtime/socketServer");
const { startDailySavedSearchScheduler } = require("./services/dailySavedSearchScheduler");
const Appointment = require("./models/Appointment");
const AppointmentSlot = require("./models/AppointmentSlot");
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
  await connectDB();
  await Promise.all([Appointment.init(), AppointmentSlot.init()]);
  startDailySavedSearchScheduler();

  httpServer.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
};

startServer();