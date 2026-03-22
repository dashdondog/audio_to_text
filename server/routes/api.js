const express = require("express");
const router = express.Router();
const upload = require("../middleware/upload");
const ctrl = require("../controllers/transcribeController");

// Аудио файл илгээж бичвэр болгох (Chimege API)
// ?mode=auto | short | long | long-hq
router.post("/transcribe", upload.single("audio"), ctrl.transcribe);

// Текст шинжилгээ хийх
router.post("/analyze", ctrl.analyze);

// Excel файл үүсгэж татах
router.post("/export-excel", ctrl.exportExcel);

// 🔬 Бүтэн pipeline: pyannote diarization + Chimege STT
// ?speakers=2
router.post("/diarize-pipeline", upload.single("audio"), ctrl.diarizePipeline);

// Pipeline үр дүнгээс Excel гаргах
router.post("/export-pipeline-excel", ctrl.exportPipelineExcel);

module.exports = router;
