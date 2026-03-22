import axios from "axios";

const api = axios.create({
  baseURL: "/api",
  timeout: 1800000, // 30 минут (diarization + STT pipeline удаж болно)
});

// Аудио файл илгээж бичвэр болгох (Chimege only)
export async function transcribeAudio(file, mode = "auto") {
  const formData = new FormData();
  formData.append("audio", file);
  const { data } = await api.post(`/transcribe?mode=${mode}`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
}

// 🔬 Бүтэн pipeline: pyannote diarization + Chimege STT
export async function diarizePipeline(file, speakers = 2) {
  const formData = new FormData();
  formData.append("audio", file);
  const { data } = await api.post(`/diarize-pipeline?speakers=${speakers}`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
}

// Текст шинжилгээ хийх
export async function analyzeText(text, durationSec = 0) {
  const { data } = await api.post("/analyze", { text, durationSec });
  return data;
}

// Excel файл татах (энгийн)
export async function exportExcel(text, durationSec = 0) {
  const response = await api.post("/export-excel", { text, durationSec }, { responseType: "blob" });
  downloadBlob(response.data, `analysis_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

// Excel файл татах (pipeline)
export async function exportPipelineExcel(pipelineData) {
  const response = await api.post("/export-pipeline-excel", pipelineData, { responseType: "blob" });
  downloadBlob(response.data, `lecture_diarized_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

function downloadBlob(blob, filename) {
  const url = window.URL.createObjectURL(new Blob([blob]));
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

export default api;
