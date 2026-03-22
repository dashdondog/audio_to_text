# 🎙️ Аудио Шинжилгээ (Audio Analyzer)

Аудиог бичвэр болгоод, текстийн шинжилгээг Excel файлд гаргадаг веб апп.

## 📁 Төслийн бүтэц

```
audio-analyzer/
├── client/                   # React Frontend (Vite)
│   ├── src/
│   │   ├── components/
│   │   │   ├── StatCard.jsx      # Статистик карт
│   │   │   ├── FreqBar.jsx       # Давтамж бар
│   │   │   └── FileUpload.jsx    # Файл оруулах
│   │   ├── utils/
│   │   │   └── api.js            # API дуудлагууд (axios)
│   │   ├── styles/
│   │   │   └── global.css        # Глобал стайл
│   │   ├── App.jsx               # Үндсэн компонент
│   │   └── main.jsx              # Entry point
│   ├── index.html
│   ├── vite.config.js
│   └── package.json
│
├── server/                   # Node.js Backend (Express)
│   ├── config/
│   │   └── index.js              # Тохиргоо (.env уншдаг)
│   ├── controllers/
│   │   └── transcribeController.js  # API логик
│   ├── middleware/
│   │   └── upload.js             # Multer файл upload
│   ├── routes/
│   │   └── api.js                # Express routes
│   ├── utils/
│   │   ├── textAnalysis.js       # Текст шинжилгээ
│   │   └── excelGenerator.js     # Excel үүсгэгч (ExcelJS)
│   ├── index.js                  # Server entry point
│   ├── .env                      # API Key тохиргоо
│   └── package.json
│
├── package.json              # Root scripts
└── README.md
```

## 🚀 Эхлүүлэх

### 1. Packages суулгах

```bash
# Root дээр
npm install

# Server + Client хоёуланг нь нэг дор суулгах
npm run install:all
```

Эсвэл тус тусад нь:

```bash
cd server && npm install
cd ../client && npm install
```

### 2. API Key тохируулах

`server/.env` файлыг засна:

```env
PORT=5000

# OpenAI Whisper API:
API_URL=https://api.openai.com/v1/audio/transcriptions
API_KEY=sk-таны-api-key-энд
API_MODEL=whisper-1

# Custom API ашиглах бол:
# API_URL=https://your-api.com/transcribe
# API_KEY=your-key
# FILE_FIELD_NAME=file
# RESPONSE_TEXT_FIELD=text
```

### 3. Ажиллуулах

```bash
# Хоёуланг нь зэрэг (root дээрээс)
npm run dev

# Эсвэл тус тусад нь:
npm run dev:server    # http://localhost:5000
npm run dev:client    # http://localhost:3000
```

Браузер дээр `http://localhost:3000` руу орно.

## 📡 API Endpoints

| Method | Endpoint          | Тайлбар                        |
|--------|-------------------|---------------------------------|
| POST   | `/api/transcribe` | Аудио файл илгээж бичвэр болгох |
| POST   | `/api/analyze`    | Текст шинжилгээ хийх            |
| POST   | `/api/export-excel` | Excel файл үүсгэж татах       |

### POST /api/transcribe
- **Body**: `multipart/form-data` → `audio` field-д файл
- **Response**: `{ success: true, text: "бичвэр..." }`

### POST /api/analyze
- **Body**: `{ text: "текст...", durationSec: 120 }`
- **Response**: `{ success: true, analysis: { wordCount, sentenceCount, ... } }`

### POST /api/export-excel
- **Body**: `{ text: "текст...", durationSec: 120 }`
- **Response**: `.xlsx` файл (binary)

## 📊 Шинжилгээний үзүүлэлтүүд

- **Нийт үгийн тоо** — текст дэх бүх үгийн тоо
- **Өгүүлбэрийн тоо** — `.!?` тэмдэгтээр тусгаарлагдсан өгүүлбэрүүд
- **Тэмдэгтийн тоо** — зайтай/зайгүй
- **Дундаж үг/өгүүлбэр** — өгүүлбэр бүрийн дундаж үгийн тоо
- **Давтагдаагүй үгийн тоо** — unique words
- **Лексик нягтрал (%)** — давтагдаагүй үг / нийт үг × 100
- **Дундаж үгийн урт** — тэмдэгтийн тоогоор
- **Хамгийн урт үг**
- **Ярианы хурд (үг/мин)** — аудио үргэлжлэх хугацаанаас тооцно
- **Топ 20 давтагдсан үг** — stop words-г хассан

## 📥 Excel файлын хуудсууд

1. **Шинжилгээ** — бүх статистик үзүүлэлтүүд
2. **Түгээмэл үгс** — топ 20 үг давтамж, хувьтай
3. **Өгүүлбэрүүд** — өгүүлбэр бүрийн задаргаа
4. **Бичвэр** — бүтэн бичвэр

## 🛠 Технологи

- **Frontend**: React 18, Vite, Axios
- **Backend**: Node.js, Express, Multer, ExcelJS
- **API**: Ямар ч Speech-to-Text API (OpenAI Whisper, Custom г.м.)
