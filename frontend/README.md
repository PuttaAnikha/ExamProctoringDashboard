# Aegis Proctor: Frontend Dashboard Client

The Aegis Proctor frontend is a premium React single-page application built on Vite. It includes client-side AI surveillance engines, an interactive Monaco Editor coding sandbox, and real-time proctor surveillance UI dashboards.

## Tech Stack
- **Framework**: React 18 & React Router DOM
- **Bundler**: Vite
- **Styling**: Vanilla CSS (Modern aesthetic using dark modes, gradients, and custom overlays)
- **Editor**: Monaco Editor (`@monaco-editor/react`)
- **AI Models**: TensorFlow.js (`@tensorflow/tfjs` & `@tensorflow-models/coco-ssd` loaded via script tags)
- **Audio tracking**: Web Speech API (`SpeechRecognition`)

---

## Directory Architecture

```
frontend/
├── public/                 # Static public assets
├── src/
│   ├── api/                # API request services (Axios client)
│   │   ├── authApi.js
│   │   ├── examApi.js
│   │   ├── proctorApi.js
│   │   ├── questionApi.js
│   │   └── submissionApi.js
│   ├── components/         # Shared UI elements
│   ├── pages/              # Application pages grouped by role
│   │   ├── admin/          # Admin creation/management pages
│   │   │   ├── AdminDashboard.jsx
│   │   │   ├── CreateExam.jsx
│   │   │   └── ExamDetails.jsx
│   │   ├── auth/           # Login screen (Show/hide password & Reset credentials modal)
│   │   │   └── Login.jsx
│   │   ├── proctor/        # Live proctor surveillance pages
│   │   │   └── LiveProctorDashboard.jsx
│   │   └── student/        # Student exam journey pages
│   │       ├── StudentDashboard.jsx
│   │       ├── ExamInstructions.jsx   # Separate camera/mic diagnostics & fallback checks
│   │       ├── LiveExamInterface.jsx  # Monaco coding sandbox & auto-submission on blur/tab-leave
│   │       └── SubmissionSuccess.jsx
│   ├── App.css
│   ├── App.jsx
│   ├── index.css           # Global core design system
│   └── main.jsx
├── tailwind.config.js
├── vite.config.js
└── package.json
```

---

## Key Client Features

### 1. Separate Hardware Diagnostic Verification (`ExamInstructions.jsx`)
- Performs isolated camera and microphone permission queries.
- Ensures a busy/blocked microphone driver does not prevent the webcam video feed from starting successfully.
- Allows developer-mode bypass (`?dev=true`) for quick testing.

### 2. Live Proctored Exam Interface (`LiveExamInterface.jsx`)
- **Sandbox Coding**: Multiple programming languages supported with inline Monaco compiler console and test case reports.
- **AI Gaze Check**: Detects look-away times exceeding 10 seconds based on face asymmetry.
- **Environment Object Detection**: Flags cell phones, secondary monitors, laptops, and books.
- **Zero-Warning Tab Switch & Focus Loss submit**: Instantly submits all answers and redirects to the results success page if the tab is changed, minimized, or blurred.
- **Reload Prevention**: Uses `beforeunload` events to safeguard candidates against accidental reloads or exits.
