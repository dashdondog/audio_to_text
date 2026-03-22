const multer = require("multer");
const path = require("path");
const fs = require("fs");

const uploadDir = path.join(__dirname, "..", "uploads");
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const unique = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, unique + path.extname(file.originalname));
  },
});

const fileFilter = (req, file, cb) => {
  const allowed = /audio|video|mp3|wav|m4a|ogg|webm|flac|mp4|mpeg/;
  const ext = path.extname(file.originalname).toLowerCase().replace(".", "");
  if (allowed.test(file.mimetype) || allowed.test(ext)) {
    cb(null, true);
  } else {
    cb(new Error("Зөвхөн аудио/видео файл зөвшөөрнө"), false);
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 100 * 1024 * 1024 }, // 100MB
});

module.exports = upload;
