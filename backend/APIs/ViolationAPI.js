import exp from "express";
import { ViolationModel } from "../models/ViolationModel.js";
import { ExamModel } from "../models/ExamModel.js";
import { SubmissionModel } from "../models/SubmissionModel.js";
import VerifyToken from "../middlewares/VerifyToken.js";
import VerifyProctor from "../middlewares/VerifyProctor.js";

export const violationApp = exp.Router();

// Route: Log a violation (Student Only / General authentication check)
violationApp.post("/log-violation", VerifyToken, async (req, res, next) => {
    try {
        const { examId, type, message, severity } = req.body;
        const studentId = req.user.id;

        if (!examId || !type) {
            return res.status(400).json({ message: "examId and type are required" });
        }

        const validTypes = [
            "tab-switch",
            "fullscreen-exit",
            "multiple-faces",
            "no-face",
            "copy-paste",
            "dev-tools-opened",
            "phone-detected",
            "audio-detected",
            "window-minimized",
            "focus-lost"
        ];
        if (!validTypes.includes(type)) {
            return res.status(400).json({ message: `Invalid violation type. Valid types are: ${validTypes.join(", ")}` });
        }

        const exam = await ExamModel.findById(examId);
        if (!exam) {
            return res.status(404).json({ message: "Exam not found" });
        }

        const newViolation = new ViolationModel({
            student: studentId,
            exam: examId,
            type,
            message: message || `Violation: ${type} detected`,
            severity: severity || "medium",
            timestamp: new Date()
        });

        await newViolation.save();

        const violationCount = await ViolationModel.countDocuments({ student: studentId, exam: examId });

        let autoSubmitted = false;
        let submissionRef = null;

        // Auto Submission Logic
        if (violationCount > exam.allowedViolations) {
            let submission = await SubmissionModel.findOne({ student: studentId, exam: examId });
            
            if (submission) {
                submission.status = "submitted";
                submission.reason = "Auto Submitted Due To Violations";
                submission.submittedAt = new Date();
                submissionRef = await submission.save();
            } else {
                const autoSubmission = new SubmissionModel({
                    student: studentId,
                    exam: examId,
                    answers: [],
                    score: 0,
                    status: "submitted",
                    submittedAt: new Date(),
                    reason: "Auto Submitted Due To Violations"
                });
                submissionRef = await autoSubmission.save();
            }
            autoSubmitted = true;
        }

        return res.status(201).json({
            message: autoSubmitted 
                ? "Violation logged. Exam automatically submitted as allowed violations limit exceeded." 
                : "Violation logged successfully.",
            autoSubmitted,
            violationCount,
            allowedViolations: exam.allowedViolations,
            violation: newViolation
        });
    } catch (error) {
        next(error);
    }
});

// Route: Get violations of a specific student
// Returns a structured response: { violationCount, submitted?, violations, message }
violationApp.get("/student-violations/:studentId", VerifyToken, async (req, res, next) => {
    try {
        const { studentId } = req.params;
        const { examId } = req.query; // optional filter to get violations for a specific exam

        if (req.user.role === "student" && studentId !== req.user.id) {
            return res.status(403).json({ message: "Access Denied: You cannot view another student's violations" });
        }

        const query = { student: studentId };
        if (examId) query.exam = examId;

        const violations = await ViolationModel.find(query)
            .populate("exam", "title description totalMarks allowedViolations")
            .populate("student", "name email rollNumber")
            .sort({ timestamp: -1 });

        const response = {
            violationCount: violations.length,
            violations
        };

        if (examId) {
            const submission = await SubmissionModel.findOne({ student: studentId, exam: examId });
            response.submitted = Boolean(submission);

            if (!submission) {
                response.message = "Student has not submitted this exam yet.";
            } else if (violations.length === 0) {
                response.message = "No violations recorded for this exam.";
            }

            if (violations.length > 0 && violations[0].exam && violations[0].exam.allowedViolations !== undefined) {
                response.allowedViolations = violations[0].exam.allowedViolations;
            } else {
                const exam = await ExamModel.findById(examId).select("allowedViolations");
                if (exam) response.allowedViolations = exam.allowedViolations;
            }
        } else if (violations.length === 0) {
            const anySubmission = await SubmissionModel.exists({ student: studentId });
            if (anySubmission) {
                response.attemptedAnyExam = true;
                response.message = "No violations recorded for this student.";
            } else {
                response.attemptedAnyExam = false;
                response.message = "Student has not attempted any exams yet.";
            }
        }

        return res.json(response);
    } catch (error) {
        next(error);
    }
});

// Route: Get all violations for an exam (Admin/Proctor Only)
violationApp.get("/exam-violations/:examId", VerifyToken, VerifyProctor, async (req, res, next) => {
    try {
        const { examId } = req.params;

        const violations = await ViolationModel.find({ exam: examId })
            .populate("student", "name email rollNumber")
            .populate("exam", "title totalMarks allowedViolations")
            .sort({ timestamp: -1 });

        return res.json(violations);
    } catch (error) {
        next(error);
    }
});
