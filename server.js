const express = require("express");
const path = require("path");
const cors = require("cors");
const dotenv = require("dotenv");
const connectDB = require("./config/db");
const fs = require("fs");

dotenv.config();
connectDB();

const app = express();

// Create uploads directory if it doesn't exist
const uploadsDir = path.join(__dirname, "uploads");
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir);
}

const allowedOrigins = [
  "http://localhost:5173",
  "http://localhost:5174",
  "http://localhost:5175",
  "http://localhost:3000",
  "http://127.0.0.1:5173",
  "http://127.0.0.1:5174",
  "http://127.0.0.1:5175",
  "http://127.0.0.1:3000",
  "http://192.168.29.234:5173",
  "http://192.168.29.234:5174",
  "http://192.168.29.234:5175",
  "http://192.168.29.234:3000",
  "https://pujapathsanskar.com",
  "https://www.pujapathsanskar.com",
  "https://puja-path-sanskar-website-live.vercel.app",
];

app.use(cors({
  origin: (origin, callback) => {
    // Allow all local network origins or matching origins
    if (
      !origin ||
      origin.startsWith("http://localhost:") ||
      origin.startsWith("http://127.0.0.1:") ||
      origin.startsWith("http://192.168.") ||
      allowedOrigins.some(o => origin.startsWith(o)) ||
      origin.endsWith(".vercel.app")
    ) {
      callback(null, true);
    } else {
      callback(new Error("Not allowed by CORS"));
    }
  },
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
  credentials: true,
}));


app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

app.get("/", (req, res) => {
  res.send("API Running...");
});

app.get("/api/app-version", (req, res) => {
  res.json({
    success: true,
    latestVersion: process.env.APP_LATEST_VERSION || "1.0.8",
    minVersion: process.env.APP_MIN_VERSION || "1.0.0",
    forceUpdate: process.env.APP_FORCE_UPDATE === "true",
    playStoreUrl:
      process.env.PLAY_STORE_URL ||
      "https://play.google.com/store/apps/details?id=digi.coders.pujapathsanskar",
  });
});

app.use("/api/admin", require("./routes/adminRoutes"));
app.use("/api/pandits", require("./routes/panditRoutes"));
app.use("/api/contacts", require("./routes/contactRoutes"));
app.use("/api/pujas", require("./routes/pujaRoutes"));
app.use("/api/dashboard", require("./routes/dashboardRoutes"));
app.use("/api/users", require("./routes/userRoutes"));
app.use("/api/bookings", require("./routes/bookingRoutes"));
app.use("/api/interests", require("./routes/interestRoutes"));
app.use("/api/astrology", require("./routes/astrologyRoutes"));
app.use("/api/astrologers", require("./routes/astrologerRoutes"));
app.use("/api/consultations", require("./routes/consultationRoutes"));
app.use("/api/payment", require("./routes/paymentRoutes"));
app.use("/api/offers", require("./routes/offerRoutes"));
app.use("/api/puja-types", require("./routes/pujaTypeRoutes"));
app.use("/api/addresses", require("./routes/addressRoutes"));
app.use("/api/horoscope", require("./routes/horoscope.routes"));
app.use("/api/calls", require("./routes/callRoutes"));

// Initialize Cron Jobs
require("./cron/horoscope.cron");
require("./cron/rashiNotificationJob").startNotificationJob();

// Global JSON error handler (prevents HTML 500 pages)
app.use((err, req, res, next) => {
  console.error("Unhandled Server Error:", err);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || "Internal Server Error",
  });
});

const PORT = process.env.PORT || 5000;
const HOST = "0.0.0.0";

app.listen(PORT, HOST, () => console.log(`Server running on http://${HOST}:${PORT}`));