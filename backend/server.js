import exp from "express";
import { config } from "dotenv";
import { connect } from "mongoose";
import cookieParser from "cookie-parser";
import cors from "cors";

// Import API Routers
import { authApp } from "./APIs/CommonAPI.js";
import { adminApp } from "./APIs/AdminAPI.js";
import { examApp } from "./APIs/ExamAPI.js";
import { questionApp } from "./APIs/QuestionAPI.js";
import { submissionApp, autoSubmitExam } from "./APIs/SubmissionAPI.js";
import { violationApp } from "./APIs/ViolationAPI.js";
import { compilerApp } from "./APIs/CompilerAPI.js";
import { ExamModel } from "./models/ExamModel.js";

config();

const app = exp();

// Base middlewares
app.use(exp.json());
app.use(cookieParser());

// Enable CORS for cookie authorization
app.use(cors({
    origin: true,
    credentials: true
}));

// Route mappings
app.use("/auth-api", authApp);
app.use("/admin-api", adminApp);
app.use("/exam-api", examApp);
app.use("/question-api", questionApp);
app.use("/submission-api", submissionApp);
app.use("/violation-api", violationApp);
app.use("/compiler-api", compilerApp);

// 1. Invalid path middleware
app.use((req, res, next) => {
    return res.status(404).json({
        message: `Invalid Path: The requested route '${req.originalUrl}' does not exist.`
    });
});

// 2. Centralized Error Handling Middlewares (Validation, Cast, Server Errors)
app.use((err, req, res, next) => {
    // A. Mongoose Validation Error Handler
    if (err.name === "ValidationError") {
        const errors = Object.values(err.errors).map(e => e.message);
        return res.status(400).json({
            message: "Validation Error",
            errors
        });
    }

    // B. Mongoose Cast Error Handler (e.g. invalid ObjectId format)
    if (err.name === "CastError") {
        return res.status(400).json({
            message: `Resource format mismatch: Invalid value for field '${err.path}'`
        });
    }

    // C. Duplicate Key Error Handler (MongoDB unique index violations)
    if (err.code === 11000) {
        const field = Object.keys(err.keyValue)[0];
        return res.status(400).json({
            message: `Duplicate entry: That '${field}' is already registered.`
        });
    }

    // D. General Server Error Handler
    const status = err.status || 500;
    return res.status(status).json({
        message: err.message || "An unexpected database or server error occurred."
    });
});

const PORT = process.env.PORT || 5000;

// Initialize MongoDB Atlas connection & Boot Server
const startServer = async () => {
    try {
        await connect(process.env.MONGO_URL);
        console.log("Connected to database...");
        
        app.listen(PORT, () => {
            console.log(`Server is running on port ${PORT}...`);
        });

        // After server start, schedule auto-submission tasks
        try {
            const now = Date.now();

            // Immediately process exams that already ended (to catch missed auto-submissions)
            const pastExams = await ExamModel.find({ endTime: { $lte: new Date() } }).select("_id");
            for (const ex of pastExams) {
                try {
                    await autoSubmitExam(ex._id);
                } catch (err) {
                    console.error(`Error auto-submitting past exam ${ex._id}:`, err);
                }
            }

            // Schedule upcoming exams
            const upcoming = await ExamModel.find({ endTime: { $gt: new Date() } }).select("_id endTime");
            for (const ex of upcoming) {
                const delay = new Date(ex.endTime).getTime() - now;
                if (delay <= 0) continue;

                const scheduleFn = () => {
                    autoSubmitExam(ex._id).catch(err => console.error(`Auto-submit failed for exam ${ex._id}:`, err));
                };

                // Node's setTimeout limit (~24.8 days) - handle large delays conservatively
                if (delay > 2147483647) {
                    // For very long delays, schedule a shorter timeout to reschedule later
                    setTimeout(async () => {
                        try { await autoSubmitExam(ex._id); } catch (err) { console.error(err); }
                    }, Math.min(delay, 2147483647));
                } else {
                    setTimeout(scheduleFn, delay);
                }
            }
        } catch (scheduleErr) {
            console.error("Error scheduling auto-submissions:", scheduleErr);
        }
    } catch (error) {
        console.error("Error connecting to database", error);
    }
};

startServer();