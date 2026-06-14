import exp from "express";
import { ExamModel } from "../models/ExamModel.js";
import VerifyToken from "../middlewares/VerifyToken.js";
import VerifyAdmin from "../middlewares/VerifyAdmin.js";

export const examApp = exp.Router();

// Route: Create exam (Admin Only)
examApp.post("/create-exam", VerifyToken, VerifyAdmin, async (req, res, next) => {
    try {
        const { title, description, duration, startTime, endTime, allowedViolations, isActive, passingCriteriaType, passingCriteriaValue } = req.body;

        if (!title || !duration || !startTime || !endTime) {
            return res.status(400).json({ message: "Title, duration, startTime, and endTime are required" });
        }

        const newExam = new ExamModel({
            title,
            description: description || "",
            duration: Number(duration),
            startTime: new Date(startTime),
            endTime: new Date(endTime),
            allowedViolations: allowedViolations !== undefined ? Number(allowedViolations) : 3,
            passingCriteriaType: passingCriteriaType || "none",
            passingCriteriaValue: passingCriteriaValue !== undefined ? Number(passingCriteriaValue) : 0,
            isActive: isActive !== undefined ? Boolean(isActive) : true,
            createdBy: req.user.id
        });

        const savedExam = await newExam.save();
        return res.status(201).json({ message: "Exam created successfully", exam: savedExam });
    } catch (error) {
        next(error);
    }
});

// Route: Get all exams (Everyone; student sees active only)
examApp.get("/all-exams", VerifyToken, async (req, res, next) => {
    try {
        let query = {};

        if (req.user.role === "student") {
            query.isActive = true;
        }

        const exams = await ExamModel.find(query).populate("createdBy", "name email");
        return res.json(exams);
    } catch (error) {
        next(error);
    }
});

// Route: Get specific exam
examApp.get("/exam/:examId", VerifyToken, async (req, res, next) => {
    try {
        const exam = await ExamModel.findById(req.params.examId).populate("createdBy", "name email");

        if (!exam) {
            return res.status(404).json({ message: "Exam not found" });
        }

        if (req.user.role === "student") {
            if (!exam.isActive) {
                return res.status(403).json({ message: "Access Denied: This exam is not active" });
            }

            const now = Date.now();
            if (exam.endTime && new Date(exam.endTime).getTime() <= now) {
                return res.status(403).json({ message: "Access Denied: This exam has ended" });
            }
        }

        return res.json(exam);
    } catch (error) {
        next(error);
    }
});

// Route: Update exam (Admin Only)
examApp.put("/update-exam/:examId", VerifyToken, VerifyAdmin, async (req, res, next) => {
    try {
        const { title, description, duration, startTime, endTime, allowedViolations, isActive, passingCriteriaType, passingCriteriaValue } = req.body;

        const exam = await ExamModel.findById(req.params.examId);
        if (!exam) {
            return res.status(404).json({ message: "Exam not found" });
        }

        if (title !== undefined) exam.title = title;
        if (description !== undefined) exam.description = description;
        if (duration !== undefined) exam.duration = Number(duration);
        if (startTime !== undefined) exam.startTime = new Date(startTime);
        if (endTime !== undefined) exam.endTime = new Date(endTime);
        if (allowedViolations !== undefined) exam.allowedViolations = Number(allowedViolations);
        if (isActive !== undefined) exam.isActive = Boolean(isActive);
        if (passingCriteriaType !== undefined) exam.passingCriteriaType = passingCriteriaType;
        if (passingCriteriaValue !== undefined) exam.passingCriteriaValue = Number(passingCriteriaValue);

        const updatedExam = await exam.save();
        return res.json({ message: "Exam updated successfully", exam: updatedExam });
    } catch (error) {
        next(error);
    }
});

// Route: Delete exam (Admin Only)
examApp.delete("/delete-exam/:examId", VerifyToken, VerifyAdmin, async (req, res, next) => {
    try {
        const exam = await ExamModel.findById(req.params.examId);
        if (!exam) {
            return res.status(404).json({ message: "Exam not found" });
        }

        await ExamModel.findByIdAndDelete(req.params.examId);
        return res.json({ message: "Exam deleted successfully" });
    } catch (error) {
        next(error);
    }
});
