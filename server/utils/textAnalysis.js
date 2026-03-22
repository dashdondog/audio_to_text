const STOP_WORDS = new Set([
  // Монгол
  "бол","нь","нэг","энэ","тэр","байна","байгаа","гэж","юм","бас","ч",
  "ба","болон","гэсэн","уу","вэ","их","бүх","мөн","харин","тэгээд",
  "дээр","доор","дотор","гадна","хамт","тухай","талаар","өмнө","дараа",
  "хэрэв","гэвэл","учир","болохоор","яагаад","хэзээ","хаана","хэн",
  // English
  "the","a","an","is","are","was","were","in","on","at","to","for","of",
  "and","or","but","with","this","that","it","he","she","they","we","i",
  "you","my","his","her","its","our","their","be","have","has","had","do",
  "does","did","will","would","can","could","not","no","so","if","then",
]);

function analyzeText(text, durationSec = 0) {
  if (!text || !text.trim()) {
    return {
      wordCount: 0,
      sentenceCount: 0,
      charCount: 0,
      charCountNoSpaces: 0,
      avgWordsPerSentence: 0,
      topWords: [],
      speakingRate: 0,
      uniqueWords: 0,
      lexicalDensity: 0,
      avgWordLength: 0,
      longestWord: "",
      shortestSentence: "",
      longestSentence: "",
      paragraphCount: 0,
      sentences: [],
    };
  }

  const clean = text.trim();
  const words = clean.split(/\s+/).filter(Boolean);
  const wordCount = words.length;

  // Өгүүлбэрүүд
  const sentenceTexts = clean
    .split(/[.!?։。？！]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const sentenceCount = Math.max(sentenceTexts.length, 1);

  const charCount = clean.length;
  const charCountNoSpaces = clean.replace(/\s/g, "").length;
  const avgWordsPerSentence = +(wordCount / sentenceCount).toFixed(1);

  // Үгийн давтамж
  const freq = {};
  words.forEach((w) => {
    const lw = w.toLowerCase().replace(/[.,!?;:"""''()[\]{}<>]/g, "");
    if (lw.length > 1 && !STOP_WORDS.has(lw)) {
      freq[lw] = (freq[lw] || 0) + 1;
    }
  });

  const topWords = Object.entries(freq)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 20)
    .map(([word, count]) => ({ word, count }));

  // Давтагдаагүй үгс
  const uniqueWordsSet = new Set(words.map((w) => w.toLowerCase()));
  const uniqueWords = uniqueWordsSet.size;
  const lexicalDensity = +((uniqueWords / wordCount) * 100).toFixed(1);

  // Ярианы хурд
  const speakingRate =
    durationSec > 0 ? +(wordCount / (durationSec / 60)).toFixed(1) : 0;

  // Нэмэлт статистик
  const wordLengths = words.map((w) => w.replace(/[^\p{L}]/gu, "").length);
  const avgWordLength = +(
    wordLengths.reduce((a, b) => a + b, 0) / wordCount
  ).toFixed(1);

  const longestWord = words.reduce(
    (a, b) => (b.replace(/[^\p{L}]/gu, "").length > a.length ? b : a),
    ""
  );

  const sentencesByLength = sentenceTexts.slice().sort(
    (a, b) => a.split(/\s+/).length - b.split(/\s+/).length
  );
  const shortestSentence = sentencesByLength[0] || "";
  const longestSentence = sentencesByLength[sentencesByLength.length - 1] || "";

  const paragraphCount = clean.split(/\n\s*\n/).filter((p) => p.trim()).length || 1;

  // Өгүүлбэр бүрийн мэдээлэл
  const sentences = sentenceTexts.map((s, i) => ({
    index: i + 1,
    text: s,
    wordCount: s.split(/\s+/).filter(Boolean).length,
  }));

  return {
    wordCount,
    sentenceCount,
    charCount,
    charCountNoSpaces,
    avgWordsPerSentence,
    topWords,
    speakingRate,
    uniqueWords,
    lexicalDensity,
    avgWordLength,
    longestWord,
    shortestSentence,
    longestSentence,
    paragraphCount,
    sentences,
  };
}

module.exports = { analyzeText };
