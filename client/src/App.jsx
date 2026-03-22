import React, { useState } from "react";
import StatCard from "./components/StatCard";
import FreqBar from "./components/FreqBar";
import FileUpload from "./components/FileUpload";
import { transcribeAudio, analyzeText, exportExcel, diarizePipeline, exportPipelineExcel } from "./utils/api";

export default function App() {
  const [audioFile, setAudioFile] = useState(null);
  const [transcription, setTranscription] = useState("");
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [duration, setDuration] = useState(0);
  const [tab, setTab] = useState("transcribe");
  const [exporting, setExporting] = useState(false);
  const [mode, setMode] = useState("auto");
  const [pipelineData, setPipelineData] = useState(null);
  const [pipelineLoading, setPipelineLoading] = useState(false);

  const handleTranscribe = async () => {
    if (!audioFile) return setError("Аудио файл сонгоно уу");
    setLoading(true);
    setError("");
    try {
      const result = await transcribeAudio(audioFile, mode);
      if (!result.success) throw new Error(result.error || "Алдаа гарлаа");
      setTranscription(result.text);
      // Шинжилгээг автомат хийнэ
      const analysisResult = await analyzeText(result.text, duration);
      if (analysisResult.success) setAnalysis(analysisResult.analysis);
      setTab("result");
    } catch (err) {
      setError(err.response?.data?.error || err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleAnalyzeManual = async () => {
    if (!transcription.trim()) return setError("Текст оруулна уу");
    setError("");
    try {
      const result = await analyzeText(transcription, duration);
      if (result.success) {
        setAnalysis(result.analysis);
        setTab("result");
      }
    } catch (err) {
      setError(err.response?.data?.error || err.message);
    }
  };

  const handleExport = async () => {
    if (!transcription.trim()) return;
    setExporting(true);
    try {
      await exportExcel(transcription, duration);
    } catch (err) {
      setError("Excel экспорт алдаа: " + err.message);
    } finally {
      setExporting(false);
    }
  };

  const handlePipeline = async () => {
    if (!audioFile) return setError("Аудио файл сонгоно уу");
    setPipelineLoading(true);
    setError("");
    try {
      const result = await diarizePipeline(audioFile, 2);
      if (!result.success) throw new Error(result.error || "Pipeline алдаа");
      setPipelineData(result);
      setTranscription(result.fullText || "");
      setTab("pipeline");
    } catch (err) {
      setError(err.response?.data?.error || err.message);
    } finally {
      setPipelineLoading(false);
    }
  };

  const handlePipelineExcel = async () => {
    if (!pipelineData) return;
    setExporting(true);
    try {
      await exportPipelineExcel(pipelineData);
    } catch (err) {
      setError("Excel экспорт алдаа: " + err.message);
    } finally {
      setExporting(false);
    }
  };

  const tabs = [
    { id: "transcribe", label: "🎤 Бичвэр болгох" },
    { id: "result", label: "📊 Шинжилгээ" },
    { id: "pipeline", label: "🔬 Багш/Сурагч" },
  ];

  return (
    <div style={{ padding: "24px 16px", minHeight: "100vh" }}>
      <div style={{ maxWidth: 880, margin: "0 auto" }}>
        {/* Header */}
        <div style={{ textAlign: "center", marginBottom: 32 }}>
          <div style={{ fontSize: 42, marginBottom: 4 }}>🎙️</div>
          <h1
            style={{
              fontSize: 28,
              fontWeight: 800,
              background: "linear-gradient(135deg, #7c83ff, #a78bfa, #f0abfc)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              margin: 0,
              letterSpacing: -0.5,
            }}
          >
            Аудио Шинжилгээ
          </h1>
          <p style={{ color: "#888", fontSize: 13, marginTop: 6 }}>
            Аудиог бичвэр болгоод шинжилгээг Excel-д гарга
          </p>
        </div>

        {/* Tabs */}
        <div
          style={{
            display: "flex",
            gap: 4,
            marginBottom: 24,
            background: "#ffffff0a",
            borderRadius: 14,
            padding: 4,
          }}
        >
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              style={{
                flex: 1,
                padding: "12px 16px",
                border: "none",
                borderRadius: 12,
                fontSize: 14,
                fontWeight: 700,
                cursor: "pointer",
                background:
                  tab === t.id
                    ? "linear-gradient(135deg, #5c6bc0, #7c4dff)"
                    : "transparent",
                color: tab === t.id ? "#fff" : "#888",
                transition: "all 0.3s",
                fontFamily: "inherit",
              }}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Error */}
        {error && (
          <div
            style={{
              background: "#ff525220",
              border: "1px solid #ff525244",
              borderRadius: 12,
              padding: "12px 16px",
              color: "#ff8a8a",
              fontSize: 13,
              marginBottom: 16,
            }}
          >
            ⚠️ {error}
          </div>
        )}

        {/* Tab: Transcribe */}
        {tab === "transcribe" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {/* Mode Selector */}
            <div
              style={{
                background: "#ffffff08",
                borderRadius: 16,
                padding: 20,
                border: "1px solid #ffffff12",
              }}
            >
              <div
                style={{
                  fontSize: 13,
                  fontWeight: 700,
                  color: "#a78bfa",
                  marginBottom: 12,
                  textTransform: "uppercase",
                  letterSpacing: 1,
                }}
              >
                📡 Chimege API горим
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {[
                  { id: "auto", label: "🔄 Автомат", desc: "Файл хэмжээгээр сонгоно" },
                  { id: "short", label: "⚡ Богино", desc: "≤3MB, хурдан" },
                  { id: "long", label: "📼 Урт", desc: "Хязгааргүй" },
                  { id: "long-hq", label: "💎 Урт (HQ)", desc: "Өндөр чанар" },
                ].map((m) => (
                  <button
                    key={m.id}
                    onClick={() => setMode(m.id)}
                    style={{
                      padding: "10px 16px",
                      borderRadius: 10,
                      border: mode === m.id ? "1px solid #7c4dff" : "1px solid #ffffff20",
                      background: mode === m.id ? "#7c4dff22" : "#ffffff06",
                      color: mode === m.id ? "#a78bfa" : "#888",
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: "pointer",
                      fontFamily: "inherit",
                      textAlign: "left",
                      transition: "all 0.2s",
                    }}
                  >
                    <div>{m.label}</div>
                    <div style={{ fontSize: 10, fontWeight: 400, marginTop: 2, opacity: 0.7 }}>
                      {m.desc}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* File Upload */}
            <FileUpload
              audioFile={audioFile}
              setAudioFile={setAudioFile}
              setDuration={setDuration}
            />

            {/* Transcribe Button */}
            <button
              onClick={handleTranscribe}
              disabled={loading || pipelineLoading}
              style={{
                padding: "16px",
                borderRadius: 14,
                border: "none",
                background: loading
                  ? "#444"
                  : "linear-gradient(135deg, #5c6bc0, #7c4dff)",
                color: "#fff",
                fontSize: 16,
                fontWeight: 800,
                cursor: loading ? "wait" : "pointer",
                fontFamily: "inherit",
                transition: "all 0.3s",
                boxShadow: loading ? "none" : "0 4px 20px #7c4dff44",
              }}
            >
              {loading ? "⏳ Боловсруулж байна..." : "🚀 Бичвэр болгох (Chimege)"}
            </button>

            {/* Pipeline Button */}
            <button
              onClick={handlePipeline}
              disabled={loading || pipelineLoading}
              style={{
                padding: "16px",
                borderRadius: 14,
                border: "none",
                background: pipelineLoading
                  ? "#444"
                  : "linear-gradient(135deg, #00695c, #00897b)",
                color: "#fff",
                fontSize: 16,
                fontWeight: 800,
                cursor: pipelineLoading ? "wait" : "pointer",
                fontFamily: "inherit",
                transition: "all 0.3s",
                boxShadow: pipelineLoading ? "none" : "0 4px 20px #00695c44",
              }}
            >
              {pipelineLoading ? "⏳ Diarization + STT ажиллаж байна..." : "🔬 Багш/Сурагч ялгах (pyannote + Chimege)"}
            </button>

            {/* Divider */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                color: "#555",
                fontSize: 12,
              }}
            >
              <div style={{ flex: 1, height: 1, background: "#ffffff15" }} />
              <span>эсвэл</span>
              <div style={{ flex: 1, height: 1, background: "#ffffff15" }} />
            </div>

            {/* Manual Text Input */}
            <div
              style={{
                background: "#ffffff08",
                borderRadius: 16,
                padding: 20,
                border: "1px solid #ffffff12",
              }}
            >
              <div
                style={{
                  fontSize: 13,
                  fontWeight: 700,
                  color: "#a78bfa",
                  marginBottom: 12,
                  textTransform: "uppercase",
                  letterSpacing: 1,
                }}
              >
                ✍️ Текстээ шууд оруулна уу
              </div>
              <textarea
                value={transcription}
                onChange={(e) => setTranscription(e.target.value)}
                rows={5}
                placeholder="Бичвэрээ энд оруулаад шинжилгээг Excel-д гаргана..."
                style={{
                  width: "100%",
                  padding: "12px 14px",
                  borderRadius: 10,
                  border: "1px solid #ffffff15",
                  background: "#ffffff0a",
                  color: "#e0e0e0",
                  fontSize: 13,
                  fontFamily: "inherit",
                  outline: "none",
                  resize: "vertical",
                  minHeight: 100,
                  boxSizing: "border-box",
                }}
              />
              {transcription.trim() && (
                <button
                  onClick={handleAnalyzeManual}
                  style={{
                    marginTop: 10,
                    padding: "10px 20px",
                    borderRadius: 10,
                    border: "1px solid #5c6bc0",
                    background: "#5c6bc022",
                    color: "#a78bfa",
                    fontSize: 13,
                    fontWeight: 700,
                    cursor: "pointer",
                    fontFamily: "inherit",
                  }}
                >
                  📊 Шинжилгээ хийх
                </button>
              )}
            </div>
          </div>
        )}

        {/* Tab: Result */}
        {tab === "result" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {!analysis || !transcription ? (
              <div style={{ textAlign: "center", padding: 60, color: "#666" }}>
                <div style={{ fontSize: 48 }}>📭</div>
                <p style={{ marginTop: 12 }}>Эхлээд аудиог бичвэр болгоно уу</p>
              </div>
            ) : (
              <>
                {/* Stats Grid */}
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                    gap: 12,
                  }}
                >
                  <StatCard icon="📝" label="Нийт үг" value={analysis.wordCount} color="#5c6bc0" />
                  <StatCard icon="💬" label="Өгүүлбэр" value={analysis.sentenceCount} color="#ab47bc" />
                  <StatCard icon="🔤" label="Тэмдэгт" value={analysis.charCount} color="#26a69a" />
                  <StatCard icon="📐" label="Дундаж үг/өгүүлбэр" value={analysis.avgWordsPerSentence} color="#ef5350" />
                  <StatCard icon="🎯" label="Давтагдаагүй үг" value={analysis.uniqueWords} color="#ff7043" />
                  <StatCard icon="📊" label="Лексик нягтрал" value={`${analysis.lexicalDensity}%`} color="#42a5f5" />
                  <StatCard icon="📏" label="Дундаж үгийн урт" value={analysis.avgWordLength} color="#78909c" />
                  {analysis.speakingRate > 0 && (
                    <StatCard icon="⚡" label="Үг/мин" value={analysis.speakingRate} color="#66bb6a" />
                  )}
                </div>

                {/* Top Words */}
                {analysis.topWords && analysis.topWords.length > 0 && (
                  <div
                    style={{
                      background: "#ffffff08",
                      borderRadius: 16,
                      padding: 20,
                      border: "1px solid #ffffff12",
                    }}
                  >
                    <div
                      style={{
                        fontSize: 13,
                        fontWeight: 700,
                        color: "#a78bfa",
                        marginBottom: 16,
                        textTransform: "uppercase",
                        letterSpacing: 1,
                      }}
                    >
                      🔤 Хамгийн их давтагдсан үгс
                    </div>
                    {analysis.topWords.map((tw, i) => (
                      <FreqBar
                        key={i}
                        word={tw.word}
                        count={tw.count}
                        max={analysis.topWords[0].count}
                      />
                    ))}
                  </div>
                )}

                {/* Transcription Text */}
                <div
                  style={{
                    background: "#ffffff08",
                    borderRadius: 16,
                    padding: 20,
                    border: "1px solid #ffffff12",
                  }}
                >
                  <div
                    style={{
                      fontSize: 13,
                      fontWeight: 700,
                      color: "#a78bfa",
                      marginBottom: 12,
                      textTransform: "uppercase",
                      letterSpacing: 1,
                    }}
                  >
                    📄 Бичвэр
                  </div>
                  <div
                    style={{
                      fontSize: 14,
                      lineHeight: 1.8,
                      color: "#ccc",
                      maxHeight: 260,
                      overflowY: "auto",
                      whiteSpace: "pre-wrap",
                      padding: 12,
                      background: "#00000030",
                      borderRadius: 10,
                    }}
                  >
                    {transcription}
                  </div>
                </div>

                {/* Excel Download */}
                <button
                  onClick={handleExport}
                  disabled={exporting}
                  style={{
                    padding: "16px",
                    borderRadius: 14,
                    border: "none",
                    background: exporting
                      ? "#444"
                      : "linear-gradient(135deg, #1b5e20, #2e7d32)",
                    color: "#fff",
                    fontSize: 16,
                    fontWeight: 800,
                    cursor: exporting ? "wait" : "pointer",
                    fontFamily: "inherit",
                    boxShadow: exporting ? "none" : "0 4px 20px #1b5e2044",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 10,
                  }}
                >
                  <span style={{ fontSize: 22 }}>📥</span>
                  {exporting ? "Үүсгэж байна..." : "Excel файл татах (.xlsx)"}
                </button>
              </>
            )}
          </div>
        )}

        {/* Tab: Pipeline (Багш/Сурагч) */}
        {tab === "pipeline" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {!pipelineData ? (
              <div style={{ textAlign: "center", padding: 60, color: "#666" }}>
                <div style={{ fontSize: 48 }}>🔬</div>
                <p style={{ marginTop: 12 }}>
                  Эхлээд "Багш/Сурагч ялгах" товч дарна уу
                </p>
                <p style={{ fontSize: 12, color: "#555", marginTop: 8 }}>
                  pyannote.audio + Chimege STT pipeline ашиглана
                </p>
              </div>
            ) : (
              <>
                {/* Summary Cards */}
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 12 }}>
                  <StatCard icon="👩‍🏫" label="Багш ярьсан" value={`${pipelineData.summary?.teacherTurns || 0} удаа`} color="#1565C0" />
                  <StatCard icon="👨‍🎓" label="Сурагч ярьсан" value={`${pipelineData.summary?.studentTurns || 0} удаа`} color="#C62828" />
                  <StatCard icon="📝" label="Багш үг" value={pipelineData.summary?.teacherWordCount || 0} color="#1565C0" />
                  <StatCard icon="💬" label="Сурагч үг" value={pipelineData.summary?.studentWordCount || 0} color="#C62828" />
                  <StatCard icon="❓" label="Асуулт-хариулт" value={pipelineData.summary?.questionCount || 0} color="#F57F17" />
                  <StatCard icon="⏱️" label="Хугацаа" value={pipelineData.summary?.totalDuration || "00:00"} color="#66bb6a" />
                </div>

                {/* Ratio bar */}
                {(pipelineData.summary?.teacherPct > 0 || pipelineData.summary?.studentPct > 0) && (
                  <div style={{ background: "#ffffff08", borderRadius: 16, padding: 20, border: "1px solid #ffffff12" }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: "#a78bfa", marginBottom: 12, textTransform: "uppercase", letterSpacing: 1 }}>
                      Ярианы харьцаа
                    </div>
                    <div style={{ display: "flex", height: 28, borderRadius: 14, overflow: "hidden" }}>
                      <div style={{ width: `${pipelineData.summary.teacherPct}%`, background: "linear-gradient(90deg, #1565C0, #1976D2)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                        <span style={{ fontSize: 11, color: "#fff", fontWeight: 700 }}>Багш {pipelineData.summary.teacherPct}%</span>
                      </div>
                      <div style={{ width: `${pipelineData.summary.studentPct}%`, background: "linear-gradient(90deg, #C62828, #E53935)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                        <span style={{ fontSize: 11, color: "#fff", fontWeight: 700 }}>Сурагч {pipelineData.summary.studentPct}%</span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Dialogues */}
                <div style={{ background: "#ffffff08", borderRadius: 16, padding: 20, border: "1px solid #ffffff12" }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: "#a78bfa", marginBottom: 12, textTransform: "uppercase", letterSpacing: 1 }}>
                    Харилцан яриа ({pipelineData.dialogues?.length || 0})
                  </div>
                  <div style={{ maxHeight: 400, overflowY: "auto" }}>
                    {(pipelineData.dialogues || []).map((d, i) => (
                      <div key={i} style={{
                        display: "flex", gap: 10, marginBottom: 8, padding: "8px 12px",
                        borderRadius: 10,
                        background: d.speaker === "T" ? "#1565C011" : "#C6282811",
                        borderLeft: `3px solid ${d.speaker === "T" ? "#1565C0" : "#C62828"}`,
                      }}>
                        <div style={{ minWidth: 55, fontSize: 10, color: "#888", paddingTop: 2 }}>
                          {d.startTime}
                        </div>
                        <div style={{
                          minWidth: 24, fontWeight: 800, fontSize: 12,
                          color: d.speaker === "T" ? "#42A5F5" : "#EF5350",
                        }}>
                          {d.speaker === "T" ? "👩‍🏫" : "👨‍🎓"}
                        </div>
                        <div style={{ fontSize: 13, color: "#ddd", lineHeight: 1.5 }}>
                          {d.text}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Q&A */}
                {pipelineData.qaList && pipelineData.qaList.length > 0 && (
                  <div style={{ background: "#ffffff08", borderRadius: 16, padding: 20, border: "1px solid #ffffff12" }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: "#F57F17", marginBottom: 12, textTransform: "uppercase", letterSpacing: 1 }}>
                      ❓ Асуулт-Хариулт ({pipelineData.qaList.length})
                    </div>
                    {pipelineData.qaList.map((qa, i) => (
                      <div key={i} style={{ marginBottom: 12, padding: "10px 14px", background: "#ffffff06", borderRadius: 10, border: "1px solid #ffffff10" }}>
                        <div style={{ fontSize: 12, color: "#42A5F5", fontWeight: 600, marginBottom: 4 }}>
                          👩‍🏫 [{qa.qTime}] {qa.question}
                        </div>
                        <div style={{ fontSize: 12, color: "#EF5350", fontWeight: 600 }}>
                          👨‍🎓 [{qa.aTime}] {qa.answer}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Excel Download */}
                <button
                  onClick={handlePipelineExcel}
                  disabled={exporting}
                  style={{
                    padding: "16px", borderRadius: 14, border: "none",
                    background: exporting ? "#444" : "linear-gradient(135deg, #1b5e20, #2e7d32)",
                    color: "#fff", fontSize: 16, fontWeight: 800,
                    cursor: exporting ? "wait" : "pointer", fontFamily: "inherit",
                    boxShadow: exporting ? "none" : "0 4px 20px #1b5e2044",
                    display: "flex", alignItems: "center", justifyContent: "center", gap: 10,
                  }}
                >
                  <span style={{ fontSize: 22 }}>📥</span>
                  {exporting ? "Үүсгэж байна..." : "Excel файл татах (Багш/Сурагч ялгасан)"}
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
