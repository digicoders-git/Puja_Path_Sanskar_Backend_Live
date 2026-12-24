const admin = require("firebase-admin");
const path = require("path");
const fs = require("fs");

try {
  if (admin.getApps().length === 0) {
    const filePath = path.join(__dirname, "firebase-service-account.json");
    let serviceAccount = null;

    if (fs.existsSync(filePath)) {
      serviceAccount = require(filePath);
    } else if (process.env.FIREBASE_SERVICE_ACCOUNT) {
      serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
    } else if (process.env.FIREBASE_SERVICE_ACCOUNT_BASE64) {
      const decoded = Buffer.from(process.env.FIREBASE_SERVICE_ACCOUNT_BASE64, "base64").toString("utf8");
      serviceAccount = JSON.parse(decoded);
    }

    if (serviceAccount) {
      admin.initializeApp({
        credential: admin.cert(serviceAccount),
      });
      console.log("Firebase Admin initialized successfully globally.");
    } else {
      console.error("Firebase Admin initialization skipped: config/firebase-service-account.json not found and FIREBASE_SERVICE_ACCOUNT env var not set.");
    }
  }
} catch (error) {
  console.error("Firebase Admin initialization failed:", error.message);
}

module.exports = admin;
