import React, { useRef } from "react";

export default function FileUpload({ audioFile, setAudioFile, setDuration }) {
  const fileRef = useRef();

  const handleFile = (f) => {
    if (!f) return;
    setAudioFile(f);
    const url = URL.createObjectURL(f);
    const audio = new Audio(url);
    audio.onloadedmetadata = () => {
      setDuration(audio.duration);
      URL.revokeObjectURL(url);
    };
  };

  return (
    <div
      onClick={() => fileRef.current?.click()}
      onDragOver={(e) => {
        e.preventDefault();
        e.currentTarget.style.borderColor = "#7c4dff";
      }}
      onDragLeave={(e) => {
        e.currentTarget.style.borderColor = "#ffffff20";
      }}
      onDrop={(e) => {
        e.preventDefault();
        e.currentTarget.style.borderColor = "#ffffff20";
        handleFile(e.dataTransfer.files[0]);
      }}
      style={{
        border: "2px dashed #ffffff20",
        borderRadius: 16,
        padding: "36px 20px",
        textAlign: "center",
        cursor: "pointer",
        background: "#ffffff04",
        transition: "all 0.3s",
      }}
    >
      <input
        ref={fileRef}
        type="file"
        accept="audio/*,video/*,.mp3,.wav,.m4a,.mp4,.ogg,.webm,.flac"
        onChange={(e) => handleFile(e.target.files?.[0])}
        style={{ display: "none" }}
      />
      <div style={{ fontSize: 36 }}>{audioFile ? "✅" : "📁"}</div>
      <div style={{ fontSize: 14, fontWeight: 700, color: "#ccc", marginTop: 8 }}>
        {audioFile ? audioFile.name : "Аудио файл чирж оруулах эсвэл дарж сонгох"}
      </div>
      {audioFile && (
        <div style={{ fontSize: 12, color: "#888", marginTop: 4 }}>
          {(audioFile.size / 1024 / 1024).toFixed(1)} MB
        </div>
      )}
    </div>
  );
}
