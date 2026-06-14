# Aegis Proctor: Intelligent Exam Proctoring Dashboard

Aegis Proctor is a premium, full-stack, real-time online examination platform equipped with automated AI-assisted proctoring. The application is built using a modern decoupled architecture: a React frontend powered by Vite and Monaco Editor, and a Node.js/Express backend integrated with MongoDB/Mongoose.

## Live Deployments

- **Frontend Application (Vercel)**: [exam-proctoring-dashboard-six.vercel.app](https://exam-proctoring-dashboard-six.vercel.app)
- **Backend Service (Render)**: [examproctoringdashboard-1.onrender.com](https://examproctoringdashboard-1.onrender.com)

## Project Structure

This repository contains two main directories:
1. **[`backend`](./backend)**: Express REST APIs, Mongoose data models, custom JWT authentication/proctor validation middlewares, and a secure multi-language code compiler executor.
2. **[`frontend`](./frontend)**: A React-based Single Page Application (SPA) offering student exam interfaces, live proctor surveillance dashboards, and admin exam control panels.

---

## Core Features

### 1. Smart AI-Assisted Proctoring
- **Face & Object Detection**: Utilizes TensorFlow.js (COCO-SSD) to inspect the candidate's camera stream locally, tracking look-away periods and flagging secondary laptops, books, or mobile phones.
- **Audio Surveillance**: Leverages the Web Speech API to detect human speech and conversational noise in the candidate's environment.
- **Immediate Tab/Window Blur Lockdown**: Instantly auto-submits the candidate's exam if they leave the exam view, switch browser tabs, or minimize the browser window.
- **Secure Sandbox restrictions**: Restricts student activity by blocking copy/paste events and contextual right-click actions.

### 2. Live Proctor Dashboard
- Real-time updates of student violations and monitoring metrics (camera feeds, connection status, violation counts).
- Automatic termination/submission if a student reaches maximum allowed violations.

### 3. Integrated Coding Sandbox
- Built-in Monaco Editor supporting multiple coding languages (JavaScript, Python, Java).
- Sandbox runner executing and validating compiler test cases on the backend securely.

### 4. Admin Management Console
- Creation and scheduling of new exams.
- Question bank configuration (MCQs, coding challenges).
- Gradebook inspection and candidate submission audits.

---

## Getting Started

### Prerequisites
- Node.js (v18+)
- MongoDB (running instance or Atlas connection string)

### Backend Setup
1. Navigate to the backend directory:
   ```bash
   cd backend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Configure your environmental parameters in a `.env` file:
   ```env
   PORT=5000
   MONGO_URI=mongodb://localhost:27017/proctoring
   JWT_SECRET=your_super_secret_jwt_key
   ```
4. Start the server:
   ```bash
   npm start
   ```

### Frontend Setup
1. Navigate to the frontend directory:
   ```bash
   cd ../frontend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the Vite development server:
   ```bash
   npm run dev
   ```

---

## License

This project is proprietary and confidential. All rights reserved.
