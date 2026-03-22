const fs = require("fs");
const fetch = require("node-fetch");
const { AbortController } = require("abort-controller");
const config = require("../config");
const { analyzeText } = require("../utils/textAnalysis");
const { generateExcel } = require("../utils/excelGenerator");
const { parseDialogue } = require("../utils/dialogueParser");

const BASE_URL = "https://api.chimege.com/v1.2";
const MAX_SHORT_SIZE = 3 * 1024 * 1024; // 3MB — /transcribe endpoint-н хязгаар

// Chimege API Error code-г монголоор тайлбарлах
function chimegeErrorMessage(statusCode, errorCode) {
  const errors = {
    // Token алдаа (403)
    1000: "API токен буруу байна",
    1001: "API токен дутуу байна",
    1002: "API токен идэвхгүй байна",
    1003: "API токен түр хаагдсан байна",
    // Аудио алдаа (400)
    2000: "Аудио өгөгдөл хүлээн авахад алдаа гарлаа. Холболт, аудио өгөгдлөө шалгана уу",
    2001: "Аудио файл хэт том байна. Дээд хэмжээ 3MB",
    2002: "Аудио файл хэт жижиг байна. WAV: 50KB, бусад: 2KB доод хэмжээтэй",
    2003: "Аудио хэт богино байна. Доод хэмжээ 0.5 секунд",
    2004: "Аудио формат буруу байна. WAV формат ашиглана уу",
    2005: "Аудиог WAV руу хөрвүүлж чадсангүй",
  };
  return errors[errorCode] || `Chimege API алдаа (${statusCode})`;
}

// ============================================
// POST /api/transcribe
// Богино аудио (≤3MB) → /transcribe
// Урт аудио (>3MB) → /stt-long + polling
// ============================================
exports.transcribe = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "Аудио файл оруулна уу" });
    }
    if (!config.api.key) {
      return res.status(500).json({ error: "API_KEY тохируулаагүй байна (.env файлд)" });
    }

    const filePath = req.file.path;
    const fileBuffer = fs.readFileSync(filePath);
    const fileSize = fileBuffer.length;

    // Файлыг устгах функц
    const cleanup = () => fs.unlink(filePath, () => {});

    // mode query param: "short", "long", "long-hq", эсвэл "auto" (default)
    const mode = req.query.mode || "auto";

    let text = "";
    let duration = 0;

    if (mode === "long" || mode === "long-hq" || (mode === "auto" && fileSize > MAX_SHORT_SIZE)) {
      // ===== Урт аудио: stt-long эсвэл stt-long-hq =====
      const endpoint = mode === "long-hq" ? "/stt-long-hq" : "/stt-long";
      console.log(`📡 ${endpoint} ашиглаж байна (${(fileSize / 1024 / 1024).toFixed(1)}MB)...`);
      console.log(`⬆️ Upload эхэлж байна...`);

      // AbortController — 10 минут timeout (том файл upload удаж болно)
      const controller = new AbortController();
      const uploadTimeout = setTimeout(() => controller.abort(), 10 * 60 * 1000);

      let pushRes;
      try {
        pushRes = await fetch(`${BASE_URL}${endpoint}`, {
          method: "POST",
          headers: {
            "Content-Type": "application/octet-stream",
            "Token": config.api.key,
          },
          body: fileBuffer,
          signal: controller.signal,
        });
      } catch (fetchErr) {
        clearTimeout(uploadTimeout);
        cleanup();
        if (fetchErr.name === "AbortError") {
          return res.status(408).json({ error: "Upload хугацаа хэтэрлээ (10 мин). Файлаа жижиг болгоод дахин оролдоно уу" });
        }
        throw fetchErr;
      }
      clearTimeout(uploadTimeout);
      console.log(`⬆️ Upload дууслаа! Status: ${pushRes.status}`);

      cleanup();

      if (!pushRes.ok) {
        const errCode = pushRes.headers.get("error-code");
        const errText = await pushRes.text();
        return res.status(pushRes.status).json({
          error: chimegeErrorMessage(pushRes.status, errCode) + ": " + errText.slice(0, 200),
        });
      }

      const pushData = await pushRes.json();
      const uuid = pushData.uuid;
      duration = pushData.duration || 0;

      if (!uuid) {
        return res.status(500).json({ error: "Chimege API UUID буцаагаагүй" });
      }

      console.log(`⏳ UUID: ${uuid}, Duration: ${duration}s — Polling эхэлж байна...`);

      // Polling: бичвэр бэлэн болтол хүлээх
      const transcriptEndpoint = mode === "long-hq" ? "/stt-long-hq-transcript" : "/stt-long-transcript";
      const maxAttempts = 300; // 5 минут (1s interval)
      let attempts = 0;

      while (attempts < maxAttempts) {
        await new Promise((r) => setTimeout(r, 2000)); // 2 секунд хүлээх
        attempts++;

        const pollRes = await fetch(`${BASE_URL}${transcriptEndpoint}`, {
          method: "GET",
          headers: {
            "Token": config.api.key,
            "UUID": uuid,
          },
        });

        if (!pollRes.ok) {
          const errCode = pollRes.headers.get("error-code");
          return res.status(pollRes.status).json({
            error: chimegeErrorMessage(pollRes.status, errCode),
          });
        }

        const pollData = await pollRes.json();

        // Response нь array эсвэл object байж болно
        const result = Array.isArray(pollData) ? pollData[0] : pollData;

        if (result && result.done) {
          text = result.transcription || "";
          if (result.duration) duration = result.duration;
          console.log(`✅ Бичвэр бэлэн боллоо (${attempts} polling)`);
          break;
        }

        console.log(`⏳ Polling #${attempts}... (бэлэн болоогүй)`);
      }

      if (!text) {
        return res.status(408).json({ error: "Хугацаа хэтэрлээ. Дахин оролдоно уу" });
      }
    } else {
      // ===== Богино аудио: /transcribe =====
      console.log(`📡 /transcribe ашиглаж байна (${(fileSize / 1024).toFixed(0)}KB)...`);

      const response = await fetch(`${BASE_URL}/transcribe`, {
        method: "POST",
        headers: {
          "Content-Type": "application/octet-stream",
          "Token": config.api.key,
          "Punctuate": "true",
        },
        body: fileBuffer,
      });

      cleanup();

      if (!response.ok) {
        const errCode = response.headers.get("error-code");
        const errText = await response.text();
        return res.status(response.status).json({
          error: chimegeErrorMessage(response.status, errCode) + ": " + errText.slice(0, 200),
        });
      }

      // /transcribe endpoint нь text/plain буцаадаг
      text = await response.text();
    }

    if (typeof text !== "string") text = JSON.stringify(text);

    return res.json({
      success: true,
      text: text.trim(),
      duration,
    });
  } catch (err) {
    console.error("Transcribe error:", err);
    return res.status(500).json({ error: err.message });
  }
};

// ============================================
// POST /api/analyze
// ============================================
exports.analyze = (req, res) => {
  try {
    const { text, durationSec } = req.body;
    if (!text || !text.trim()) {
      return res.status(400).json({ error: "Текст оруулна уу" });
    }
    const analysis = analyzeText(text, durationSec || 0);
    const dialogueData = parseDialogue(text, durationSec || 0);
    return res.json({ success: true, analysis, dialogueData });
  } catch (err) {
    console.error("Analyze error:", err);
    return res.status(500).json({ error: err.message });
  }
};

// ============================================
// POST /api/export-excel
// ============================================
exports.exportExcel = async (req, res) => {
  try {
    const { text, durationSec } = req.body;
    if (!text || !text.trim()) {
      return res.status(400).json({ error: "Текст оруулна уу" });
    }

    const analysis = analyzeText(text, durationSec || 0);
    const dialogueData = parseDialogue(text, durationSec || 0);
    const buffer = await generateExcel(text, analysis, dialogueData);

    const filename = `lecture_analysis_${new Date().toISOString().slice(0, 10)}.xlsx`;
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.send(buffer);
  } catch (err) {
    console.error("Export error:", err);
    return res.status(500).json({ error: err.message });
  }
};

// ============================================
// POST /api/diarize-pipeline
// Бүтэн pipeline: pyannote diarization + Chimege STT
// ============================================
exports.diarizePipeline = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "Аудио файл оруулна уу" });
    }

    const filePath = req.file.path;
    const speakers = req.query.speakers || "2";
    const hfToken = process.env.HF_TOKEN || "";
    const chimegeToken = config.api.key || "";

    if (!hfToken) {
      fs.unlink(filePath, () => {});
      return res.status(500).json({ error: "HF_TOKEN тохируулаагүй (.env файлд)" });
    }
    if (!chimegeToken) {
      fs.unlink(filePath, () => {});
      return res.status(500).json({ error: "API_KEY (Chimege) тохируулаагүй (.env файлд)" });
    }

    const scriptPath = require("path").join(__dirname, "..", "scripts", "pipeline.py");
    const outputPath = filePath + "_result.json";

    console.log(`\n🔬 Pipeline эхэлж байна...`);
    console.log(`   Файл: ${req.file.originalname} (${(req.file.size / 1024 / 1024).toFixed(1)}MB)`);
    console.log(`   Speakers: ${speakers}`);

    const { spawn } = require("child_process");
    const python = spawn(process.env.PYTHON_PATH || "python3", [
      scriptPath,
      filePath,
      "--speakers", speakers,
      "--hf-token", hfToken,
      "--chimege-token", chimegeToken,
      "--output", outputPath,
      "--device", "auto",
    ]);

    let stderr = "";
    python.stderr.on("data", (data) => {
      const msg = data.toString();
      stderr += msg;
      process.stdout.write(msg); // Server console-д харуулна
    });

    python.on("close", (code) => {
      // Upload файл устгах
      fs.unlink(filePath, () => {});

      if (code !== 0) {
        return res.status(500).json({
          error: `Pipeline алдаа (code ${code}): ${stderr.slice(-500)}`,
        });
      }

      try {
        const resultJson = fs.readFileSync(outputPath, "utf-8");
        const result = JSON.parse(resultJson);
        fs.unlink(outputPath, () => {});

        return res.json({ success: true, ...result });
      } catch (parseErr) {
        return res.status(500).json({ error: "Pipeline үр дүн уншихад алдаа: " + parseErr.message });
      }
    });

    python.on("error", (err) => {
      fs.unlink(filePath, () => {});
      return res.status(500).json({ error: "Python ажиллуулахад алдаа: " + err.message });
    });
  } catch (err) {
    console.error("Pipeline error:", err);
    return res.status(500).json({ error: err.message });
  }
};

// ============================================
// POST /api/export-pipeline-excel
// Pipeline JSON-с Excel гаргах
// ============================================
exports.exportPipelineExcel = async (req, res) => {
  try {
    const { dialogues, qaList, summary, fullText } = req.body;
    if (!dialogues || !dialogues.length) {
      return res.status(400).json({ error: "Pipeline өгөгдөл байхгүй" });
    }

    const text = fullText || dialogues.map(d => d.text).join(" ");
    const analysis = analyzeText(text, 0);
    const dialogueData = { dialogues, qaList: qaList || [], summary: summary || {} };
    const buffer = await generateExcel(text, analysis, dialogueData);

    const filename = `lecture_diarized_${new Date().toISOString().slice(0, 10)}.xlsx`;
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.send(buffer);
  } catch (err) {
    console.error("Export pipeline excel error:", err);
    return res.status(500).json({ error: err.message });
  }
};
