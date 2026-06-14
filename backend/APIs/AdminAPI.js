import exp from "express";
import { UserModel } from "../models/UserModel.js";
import { ExamModel } from "../models/ExamModel.js";
import { SubmissionModel } from "../models/SubmissionModel.js";
import { ViolationModel } from "../models/ViolationModel.js";
import VerifyToken from "../middlewares/VerifyToken.js";
import VerifyProctor from "../middlewares/VerifyProctor.js";
import VerifyAdmin from "../middlewares/VerifyAdmin.js";


export const adminApp = exp.Router();

// Route: Get dashboard metrics
adminApp.get("/dashboard", VerifyToken, VerifyProctor, async (req, res, next) => {
    try {
        const totalStudents = await UserModel.countDocuments({ role: "student" });
        const totalExams = await ExamModel.countDocuments();
        const totalSubmissions = await SubmissionModel.countDocuments();
        const totalViolations = await ViolationModel.countDocuments();

        return res.json({
            totalStudents,
            totalExams,
            totalSubmissions,
            totalViolations
        });
    } catch (error) {
        next(error);
    }
});

// Route: Get integrity analytics
adminApp.get("/analytics", VerifyToken, VerifyProctor, async (req, res, next) => {
    try {
        const scoreStats = await SubmissionModel.aggregate([
            {
                $group: {
                    _id: null,
                    averageScore: { $avg: "$score" },
                    highestScore: { $max: "$score" },
                    lowestScore: { $min: "$score" },
                    count: { $sum: 1 }
                }
            }
        ]);

        const stats = scoreStats[0] || { averageScore: 0, highestScore: 0, lowestScore: 0, count: 0 };
        const averageScore = Number(stats.averageScore.toFixed(2));
        const highestScore = stats.highestScore;
        const lowestScore = stats.lowestScore;

        const examSubmissionStats = await SubmissionModel.aggregate([
            {
                $group: {
                    _id: "$exam",
                    averageScore: { $avg: "$score" },
                    highestScore: { $max: "$score" },
                    lowestScore: { $min: "$score" },
                    submissionCount: { $sum: 1 }
                }
            }
        ]);

        const examViolationStats = await ViolationModel.aggregate([
            {
                $group: {
                    _id: "$exam",
                    violationCount: { $sum: 1 }
                }
            }
        ]);

        const violationMap = {};
        examViolationStats.forEach(v => {
            violationMap[v._id.toString()] = v.violationCount;
        });

        const examsList = await ExamModel.find({}, "title");
        const examMap = {};
        examsList.forEach(e => {
            examMap[e._id.toString()] = e.title;
        });

        const examWisePerformance = examSubmissionStats.map(stat => {
            const examIdStr = stat._id.toString();
            return {
                examId: stat._id,
                examTitle: examMap[examIdStr] || "Deleted or Unknown Exam",
                averageScore: Number(stat.averageScore.toFixed(2)),
                highestScore: stat.highestScore,
                lowestScore: stat.lowestScore,
                submissionCount: stat.submissionCount,
                violationCount: violationMap[examIdStr] || 0
            };
        });

        const suspiciousAggregation = await ViolationModel.aggregate([
            {
                $group: {
                    _id: "$student",
                    violationCount: { $sum: 1 }
                }
            },
            {
                $sort: { violationCount: -1 }
            },
            {
                $limit: 5
            },
            {
                $lookup: {
                    from: "users",
                    localField: "_id",
                    foreignField: "_id",
                    as: "studentDetails"
                }
            },
            {
                $unwind: "$studentDetails"
            },
            {
                $project: {
                    studentId: "$_id",
                    name: "$studentDetails.name",
                    email: "$studentDetails.email",
                    rollNumber: "$studentDetails.rollNumber",
                    violationCount: 1
                }
            }
        ]);

        const commonViolationAggregation = await ViolationModel.aggregate([
            {
                $group: {
                    _id: "$type",
                    count: { $sum: 1 }
                }
            },
            {
                $sort: { count: -1 }
            },
            {
                $limit: 1
            }
        ]);

        const mostCommonViolationType = commonViolationAggregation.length > 0 
            ? { type: commonViolationAggregation[0]._id, count: commonViolationAggregation[0].count }
            : { type: "none", count: 0 };

        return res.json({
            averageScore,
            highestScore,
            lowestScore,
            examWisePerformance,
            mostSuspiciousStudents: suspiciousAggregation,
            mostCommonViolationType
        });
    } catch (error) {
        next(error);
    }
});

// Route: Add a new admin (Authorized Admins only)
adminApp.post("/add-admin", VerifyToken, VerifyAdmin, async (req, res, next) => {
    try {
        const { name, email, password } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({ message: "Name, email, and password are required" });
        }

        // Duplicate email validation
        const existingUser = await UserModel.findOne({ email });
        if (existingUser) {
            return res.status(400).json({ message: "Email is already registered" });
        }

        const newUser = new UserModel({
            name,
            email,
            password,
            role: "admin",
            rollNumber: "",
            isFirstLogin: true
        });

        const savedUser = await newUser.save();
        
        const userResponse = savedUser.toObject();
        delete userResponse.password;

        return res.status(201).json({
            message: "Admin registered successfully by existing admin",
            payload: userResponse
        });
    } catch (error) {
        next(error);
    }
});

