require("dotenv").config();

module.exports = {
  port: process.env.PORT || 5001,
  api: {
    url: process.env.API_URL || "https://api.chimege.com/v1.2/transcribe",
    key: process.env.API_KEY || "",
  },
};
