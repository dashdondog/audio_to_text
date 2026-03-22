const express = require("express");
const cors = require("cors");
const path = require("path");
const config = require("./config");
const apiRoutes = require("./routes/api");

const BASE_URL = "https://api.chimege.com/v1.2";

const app = express();

app.use(cors());
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));

// API routes
app.use("/api", apiRoutes);

// Production: serve React build
if (process.env.NODE_ENV === "production") {
  app.use(express.static(path.join(__dirname, "../client/dist")));
  app.get("*", (req, res) => {
    res.sendFile(path.join(__dirname, "../client/dist/index.html"));
  });
}

app.listen(config.port, () => {
  const hfToken = process.env.HF_TOKEN;
  console.log(`\n🚀 Server ажиллаж байна: http://localhost:${config.port}`);
  console.log(`📡 Chimege API: ${BASE_URL}`);
  console.log(`🔑 Chimege API Key: ${config.api.key ? "тохируулсан ✅" : "тохируулаагүй ❌"}`);
  console.log(`🤗 HF_TOKEN (pyannote): ${hfToken ? "тохируулсан ✅" : "тохируулаагүй ❌"}`);
  console.log();
});
