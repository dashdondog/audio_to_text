const ExcelJS = require("exceljs");

const COLORS = {
  primary: "3949AB",
  primaryLight: "E8EAF6",
  accent: "7C4DFF",
  success: "2E7D32",
  white: "FFFFFF",
  dark: "1A1A2E",
  gray: "F5F5FF",
  border: "E0E0E0",
  teacher: "1565C0",
  teacherBg: "E3F2FD",
  student: "C62828",
  studentBg: "FFEBEE",
  question: "F57F17",
  questionBg: "FFF8E1",
};

function styleHeader(row) {
  row.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: COLORS.white }, size: 11, name: "Arial" };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.primary } };
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    cell.border = {
      bottom: { style: "thin", color: { argb: COLORS.border } },
      right: { style: "thin", color: { argb: COLORS.border } },
    };
  });
  row.height = 28;
}

function styleDataRow(row, even) {
  row.eachCell((cell) => {
    cell.font = { size: 10, name: "Arial" };
    cell.alignment = { vertical: "middle", wrapText: true };
    if (even) {
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.gray } };
    }
    cell.border = {
      bottom: { style: "hair", color: { argb: COLORS.border } },
      right: { style: "hair", color: { argb: COLORS.border } },
    };
  });
}

async function generateExcel(text, analysis, dialogueData) {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Audio Analyzer";
  wb.created = new Date();

  const { dialogues, qaList, summary } = dialogueData || { dialogues: [], qaList: [], summary: {} };

  // ============================================
  // Sheet 1: Харилцан яриа (Жишээ файлын бүтцийн дагуу)
  // ============================================
  const ws1 = wb.addWorksheet("Харилцан яриа", { properties: { tabColor: { argb: COLORS.primary } } });
  ws1.columns = [
    { width: 14 }, // A: Эхлэх цаг
    { width: 14 }, // B: Дуусах цаг
    { width: 10 }, // C: Ярьж буй хүн
    { width: 10 }, // D: Дугаар
    { width: 80 }, // E: Харилцан яриа
  ];

  // Title
  const t1 = ws1.addRow(["Цаг", "", "Ярьж буй хүн", "Харилцан ярианы дугаар", "Харилцан яриа"]);
  t1.eachCell(c => {
    c.font = { bold: true, size: 11, name: "Arial", color: { argb: COLORS.dark } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.primaryLight } };
    c.alignment = { horizontal: "center", vertical: "middle" };
    c.border = { bottom: { style: "thin", color: { argb: COLORS.primary } } };
  });
  ws1.mergeCells("A1:B1");
  t1.height = 24;

  const sub1 = ws1.addRow(["Ярьж эхэлсэн хугацаа", "Ярьж дууссан хугацаа", "", "", ""]);
  sub1.eachCell(c => {
    c.font = { size: 9, italic: true, name: "Arial", color: { argb: "666666" } };
    c.alignment = { horizontal: "center", vertical: "middle" };
    c.border = { bottom: { style: "thin", color: { argb: COLORS.border } } };
  });

  dialogues.forEach((d, i) => {
    const row = ws1.addRow([
      d.startTime + "m",
      d.endTime + "m",
      d.speaker,
      d.num,
      d.text,
    ]);

    const isTeacher = d.speaker === "T";
    const bgColor = isTeacher ? COLORS.teacherBg : COLORS.studentBg;
    const txtColor = isTeacher ? COLORS.teacher : COLORS.student;

    row.eachCell((cell, colNumber) => {
      cell.font = { size: 10, name: "Arial" };
      cell.alignment = { vertical: "middle", wrapText: colNumber === 5 };
      cell.border = {
        bottom: { style: "hair", color: { argb: COLORS.border } },
        right: { style: "hair", color: { argb: COLORS.border } },
      };
      if (colNumber <= 2) cell.alignment.horizontal = "center";
      if (colNumber === 3) {
        cell.font = { bold: true, size: 11, name: "Arial", color: { argb: txtColor } };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: bgColor } };
        cell.alignment.horizontal = "center";
      }
      if (colNumber === 4) cell.alignment.horizontal = "center";
    });

    if (d.questionTags && d.questionTags.length > 0) {
      row.getCell(5).font = { size: 10, name: "Arial", color: { argb: COLORS.question } };
    }
  });

  // ============================================
  // Sheet 2: Асуулт-Хариулт
  // ============================================
  const ws2 = wb.addWorksheet("Асуулт-Хариулт", { properties: { tabColor: { argb: COLORS.question } } });
  ws2.columns = [
    { width: 8 },  // #
    { width: 12 }, // Асуулт цаг
    { width: 60 }, // Асуулт
    { width: 14 }, // Төрөл
    { width: 12 }, // Хариулт цаг
    { width: 50 }, // Хариулт
  ];

  const t2 = ws2.addRow(["Асуулт-Хариулт задаргаа"]);
  t2.font = { bold: true, size: 14, name: "Arial", color: { argb: COLORS.dark } };
  t2.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.questionBg } };
  ws2.mergeCells("A1:F1");
  t2.height = 35;

  const h2 = ws2.addRow(["#", "Асуулт цаг", "Багшийн асуулт", "Төрөл", "Хариулт цаг", "Сурагчийн хариулт"]);
  styleHeader(h2);

  if (qaList && qaList.length > 0) {
    qaList.forEach((qa, i) => {
      const row = ws2.addRow([
        i + 1,
        qa.qTime,
        qa.question,
        qa.qTags,
        qa.aTime,
        qa.answer,
      ]);
      styleDataRow(row, i % 2 === 0);
      row.getCell(1).alignment = { horizontal: "center" };
      row.getCell(2).alignment = { horizontal: "center" };
      row.getCell(3).alignment = { wrapText: true, vertical: "top" };
      row.getCell(4).alignment = { horizontal: "center" };
      row.getCell(4).font = { size: 10, bold: true, name: "Arial", color: { argb: COLORS.question } };
      row.getCell(5).alignment = { horizontal: "center" };
      row.getCell(6).alignment = { wrapText: true, vertical: "top" };
    });
  } else {
    ws2.addRow(["", "", "Асуулт-хариулт олдсонгүй", "", "", ""]);
  }

  // ============================================
  // Sheet 3: Хичээлийн нэгтгэл (Summary)
  // ============================================
  const ws3 = wb.addWorksheet("Нэгтгэл", { properties: { tabColor: { argb: COLORS.success } } });
  ws3.columns = [
    { width: 35 },
    { width: 20 },
  ];

  const t3 = ws3.addRow(["Хичээлийн нэгтгэл"]);
  t3.font = { bold: true, size: 14, name: "Arial", color: { argb: COLORS.dark } };
  t3.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.primaryLight } };
  ws3.mergeCells("A1:B1");
  t3.height = 35;

  const h3 = ws3.addRow(["Үзүүлэлт", "Утга"]);
  styleHeader(h3);

  const summaryMetrics = [
    ["Нийт харилцан ярианы тоо", summary.totalDialogues || 0],
    ["Багшийн ярьсан удаа", summary.teacherTurns || 0],
    ["Сурагчийн ярьсан удаа", summary.studentTurns || 0],
    ["Багшийн нийт үг", summary.teacherWordCount || 0],
    ["Сурагчийн нийт үг", summary.studentWordCount || 0],
    ["Багшийн эзлэх хувь (%)", summary.teacherPct || 0],
    ["Сурагчийн эзлэх хувь (%)", summary.studentPct || 0],
    ["Нийт асуултын тоо", summary.questionCount || 0],
    ["Асуулт-хариулт хослол", summary.qaCount || 0],
    ["Нийт хугацаа", summary.totalDuration || "00:00"],
    ["---", "---"],
    ["Нийт үгийн тоо (текст)", analysis.wordCount],
    ["Өгүүлбэрийн тоо", analysis.sentenceCount],
    ["Тэмдэгтийн тоо", analysis.charCount],
    ["Дундаж үг/өгүүлбэр", analysis.avgWordsPerSentence],
    ["Давтагдаагүй үг", analysis.uniqueWords],
    ["Лексик нягтрал (%)", analysis.lexicalDensity],
  ];
  if (analysis.speakingRate > 0) {
    summaryMetrics.push(["Ярианы хурд (үг/мин)", analysis.speakingRate]);
  }

  summaryMetrics.forEach(([m, v], i) => {
    const row = ws3.addRow([m, v]);
    row.getCell(1).font = { bold: true, size: 10, name: "Arial", color: { argb: "1A237E" } };
    row.getCell(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.primaryLight } };
    row.getCell(2).font = { size: 10, name: "Arial", color: { argb: "283593" } };
    row.getCell(2).alignment = { horizontal: "center" };
    styleDataRow(row, i % 2 === 0);
  });

  // ============================================
  // Sheet 4: Түгээмэл үгс
  // ============================================
  const ws4 = wb.addWorksheet("Түгээмэл үгс", { properties: { tabColor: { argb: COLORS.accent } } });
  ws4.columns = [
    { width: 8 },
    { width: 25 },
    { width: 15 },
    { width: 15 },
  ];

  const t4 = ws4.addRow(["Хамгийн их давтагдсан үгс (Top 20)"]);
  t4.font = { bold: true, size: 14, name: "Arial", color: { argb: COLORS.dark } };
  t4.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.primaryLight } };
  ws4.mergeCells("A1:D1");
  t4.height = 35;

  const h4 = ws4.addRow(["#", "Үг", "Давтамж", "Хувь (%)"]);
  styleHeader(h4);

  analysis.topWords.forEach((tw, i) => {
    const pct = +((tw.count / analysis.wordCount) * 100).toFixed(2);
    const row = ws4.addRow([i + 1, tw.word, tw.count, pct]);
    styleDataRow(row, i % 2 === 0);
    row.getCell(1).alignment = { horizontal: "center" };
    row.getCell(3).alignment = { horizontal: "center" };
    row.getCell(4).alignment = { horizontal: "center" };
  });

  // ============================================
  // Sheet 5: Бүтэн бичвэр
  // ============================================
  const ws5 = wb.addWorksheet("Бичвэр", { properties: { tabColor: { argb: "FF7043" } } });
  ws5.columns = [{ width: 100 }];

  const t5 = ws5.addRow(["Бүтэн бичвэр"]);
  t5.font = { bold: true, size: 14, name: "Arial", color: { argb: COLORS.dark } };
  t5.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.primaryLight } };
  t5.height = 35;

  ws5.addRow([]);
  const textRow = ws5.addRow([text]);
  textRow.getCell(1).alignment = { wrapText: true, vertical: "top" };
  textRow.getCell(1).font = { size: 11, name: "Arial" };

  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf);
}

module.exports = { generateExcel };
