// Бичвэрийг багш (T) / сурагч (S) харилцан яриа болгон задлах
// Chimege API-с ирсэн бичвэрийг боловсруулна

// Багшийн ярианы шинж тэмдгүүд
const TEACHER_PATTERNS = [
  /^за\b/i,
  /хүүхдүүд/i,
  /хичээл/i,
  /бичээрэй/i,
  /ажигл/i,
  /анхаар/i,
  /сонс/i,
  /дэвтэр/i,
  /бодоорой/i,
  /хариул/i,
  /тайлбарл/i,
  /зөв\s*сууж/i,
  /баяралалаа/i,
  /гараа\s*өрг/i,
  /хугацаа/i,
  /сэдэв\s*бол/i,
  /өнөөдрийн\s*хичээл/i,
  /багш\s*нь/i,
  /та\s*нар/i,
  /бид\s*нар/i,
  /та\s*хэд/i,
  /бүгдээрээ/i,
  /хүснэгт/i,
  /ажлын\s*хуудас/i,
  /дараагийн/i,
  /нэгдүгээр/i,
  /хоёрдугаар/i,
  /гуравдугаар/i,
];

// Сурагчийн ярианы шинж тэмдгүүд
const STUDENT_PATTERNS = [
  /^багшаа/i,
  /^тиймээ/i,
  /^үгүй/i,
  /^дууслаа/i,
  /^мэдэхгүй/i,
  /^ойлголоо/i,
  /билээ\s*\?/i,
  /юу\s*вэ\s*\?/i,
  /яах\s*вэ/i,
];

// Асуулт илрүүлэх patterns
const QUESTION_PATTERNS = [
  { regex: /\?\s*$/,        tag: "Q" },         // Ерөнхий асуулт
  { regex: /юу\s*вэ/i,     tag: "QC" },        // Юу вэ?
  { regex: /тиймээ\s*\?/i, tag: "QC" },        // Тиймээ?
  { regex: /байна\s*уу/i,  tag: "QL" },        // ...байна уу?
  { regex: /уу\s*\?/i,     tag: "QL" },        // ...уу?
  { regex: /вэ\s*\?/i,     tag: "QC" },        // ...вэ?
  { regex: /гэж\s*\?/i,    tag: "QC" },
  { regex: /хэн\b/i,       tag: "QC" },        // Хэн?
  { regex: /юу\b.*\?/i,    tag: "QC" },        // Юу?
  { regex: /хаана/i,        tag: "QC" },
  { regex: /яаж/i,          tag: "QC" },
  { regex: /хэд\b/i,       tag: "QC" },
  { regex: /хэдий/i,        tag: "QC" },
  { regex: /яагаад/i,       tag: "QC" },
  { regex: /аль\b/i,        tag: "QC" },
];

function detectSpeaker(text, prevSpeaker) {
  const trimmed = text.trim();
  
  let teacherScore = 0;
  let studentScore = 0;
  
  TEACHER_PATTERNS.forEach(p => { if (p.test(trimmed)) teacherScore++; });
  STUDENT_PATTERNS.forEach(p => { if (p.test(trimmed)) studentScore++; });
  
  // Урт өгүүлбэр багш байх магадлалтай
  const wordCount = trimmed.split(/\s+/).length;
  if (wordCount > 20) teacherScore += 2;
  if (wordCount < 6) studentScore += 1;
  
  if (teacherScore > studentScore) return "T";
  if (studentScore > teacherScore) return "S";
  
  // Ялгарахгүй бол ээлжлэн солих
  return prevSpeaker === "T" ? "S" : "T";
}

function detectQuestions(text) {
  const tags = [];
  QUESTION_PATTERNS.forEach(({ regex, tag }) => {
    if (regex.test(text) && !tags.includes(tag)) {
      tags.push(tag);
    }
  });
  return tags;
}

function formatTime(totalSeconds) {
  const mins = Math.floor(totalSeconds / 60);
  const secs = Math.floor(totalSeconds % 60);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

// Бичвэрийг өгүүлбэрүүдэд хуваах
function splitToSegments(text) {
  // Цэг, асуулт, анхаарлын тэмдэг, мөр шинэ зэргээр хуваах
  const raw = text.split(/(?<=[.!?։])\s+|\n+/).filter(s => s.trim());
  
  // Хэт богино хэсгүүдийг нэгтгэх
  const merged = [];
  let buffer = "";
  raw.forEach(s => {
    if (buffer.length + s.length < 15 && buffer) {
      buffer += " " + s;
    } else {
      if (buffer) merged.push(buffer);
      buffer = s;
    }
  });
  if (buffer) merged.push(buffer);
  
  return merged;
}

// Үндсэн функц: бичвэрийг dialogue болгон задлах
function parseDialogue(text, audioDurationSec) {
  if (!text || !text.trim()) return { dialogues: [], summary: {} };
  
  const segments = splitToSegments(text);
  const totalSegments = segments.length;
  const segmentDuration = audioDurationSec > 0 ? audioDurationSec / totalSegments : 3;
  
  let prevSpeaker = "S"; // Ихэвчлэн багш эхэлдэг → эхний detect T болно
  let currentTime = 0;
  let dialogueNum = 1;
  
  const dialogues = [];
  let teacherWordCount = 0;
  let studentWordCount = 0;
  let teacherTurns = 0;
  let studentTurns = 0;
  let questionCount = 0;
  const questionList = [];
  
  segments.forEach((seg) => {
    const trimmed = seg.trim();
    if (!trimmed) return;
    
    const speaker = detectSpeaker(trimmed, prevSpeaker);
    const startTime = currentTime;
    const words = trimmed.split(/\s+/).filter(Boolean).length;
    const duration = Math.max(segmentDuration, words * 0.4); // ~0.4 секунд/үг
    const endTime = currentTime + duration;
    
    // Асуулт илрүүлэх
    const qTags = detectQuestions(trimmed);
    let displayText = trimmed;
    if (qTags.length > 0) {
      displayText = trimmed + " " + qTags.join(", ");
      questionCount += qTags.length;
      
      if (speaker === "T") {
        questionList.push({
          num: dialogueNum,
          time: formatTime(startTime),
          question: trimmed,
          tags: qTags.join(", "),
          // Дараагийн segment нь хариулт байж болно
          answerExpected: true,
        });
      }
    }
    
    dialogues.push({
      num: dialogueNum,
      startTime: formatTime(startTime),
      endTime: formatTime(endTime),
      startSec: Math.round(startTime),
      endSec: Math.round(endTime),
      speaker,
      text: displayText,
      wordCount: words,
      questionTags: qTags,
    });
    
    if (speaker === "T") {
      teacherWordCount += words;
      teacherTurns++;
    } else {
      studentWordCount += words;
      studentTurns++;
    }
    
    prevSpeaker = speaker;
    currentTime = endTime;
    dialogueNum++;
  });
  
  // Асуулт-хариулт хослолыг олох
  const qaList = [];
  for (let i = 0; i < dialogues.length - 1; i++) {
    if (dialogues[i].speaker === "T" && dialogues[i].questionTags.length > 0) {
      // Дараагийн segment(s)-с хариулт хайх
      for (let j = i + 1; j < Math.min(i + 3, dialogues.length); j++) {
        if (dialogues[j].speaker === "S") {
          qaList.push({
            qNum: dialogues[i].num,
            qTime: dialogues[i].startTime,
            question: dialogues[i].text.replace(/\s*(QL|QC|Q\d+|Q)\s*,?\s*/g, "").trim(),
            qTags: dialogues[i].questionTags.join(", "),
            aNum: dialogues[j].num,
            aTime: dialogues[j].startTime,
            answer: dialogues[j].text,
          });
          break;
        }
      }
    }
  }
  
  const totalWords = teacherWordCount + studentWordCount;
  const summary = {
    totalDialogues: dialogues.length,
    teacherTurns,
    studentTurns,
    teacherWordCount,
    studentWordCount,
    teacherPct: totalWords > 0 ? +((teacherWordCount / totalWords) * 100).toFixed(1) : 0,
    studentPct: totalWords > 0 ? +((studentWordCount / totalWords) * 100).toFixed(1) : 0,
    questionCount,
    qaCount: qaList.length,
    totalDuration: formatTime(currentTime),
  };
  
  return { dialogues, qaList, summary };
}

module.exports = { parseDialogue };
