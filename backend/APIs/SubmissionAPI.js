import exp from "express";
import { SubmissionModel } from "../models/SubmissionModel.js";
import { ExamModel } from "../models/ExamModel.js";
import { QuestionModel } from "../models/QuestionModel.js";
import VerifyToken from "../middlewares/VerifyToken.js";
import VerifyProctor from "../middlewares/VerifyProctor.js";
import { runCode } from "./CompilerAPI.js";

export const submissionApp = exp.Router();

// Route: Submit exam (Student Only)
submissionApp.post("/submit-exam", VerifyToken, async (req, res, next) => {
    try {
        const { examId, answers, reason } = req.body;
        const studentId = req.user.id;

        // Only students are allowed to submit exams
        if (!req.user || req.user.role !== "student") {
            return res.status(403).json({ message: "Forbidden: Only students can submit exams" });
        }

        if (!examId) {
            return res.status(400).json({ message: "Exam ID is required" });
        }

        const exam = await ExamModel.findById(examId);
        if (!exam) {
            return res.status(404).json({ message: "Exam not found" });
        }

        const existingSubmission = await SubmissionModel.findOne({ student: studentId, exam: examId });
        if (existingSubmission) {
            return res.status(400).json({ message: "Duplicate Submission: You have already submitted this exam." });
        }

        const questions = await QuestionModel.find({ examId });
        const questionMap = {};
        questions.forEach(q => {
            questionMap[q._id.toString ? q._id.toString() : q._id] = {
                correctAnswer: q.correctAnswer,
                marks: q.marks || 1
            };
        });

        let calculatedScore = 0;
        const processedAnswers = [];

        // Validate provided answers strictly:
        // - every answer must include a questionId that belongs to this exam
        // - duplicate questionIds in the submission are rejected
        const studentAnswersMap = {};
        const invalidQuestionIds = [];
        const seenQuestionIds = new Set();

        if (Array.isArray(answers)) {
            for (const ans of answers) {
                if (!ans || !ans.questionId) {
                    invalidQuestionIds.push({ reason: "missingQuestionId", answer: ans });
                    continue;
                }

                const qIdStr = ans.questionId.toString();

                if (seenQuestionIds.has(qIdStr)) {
                    return res.status(400).json({ message: "Duplicate questionId in answers", questionId: qIdStr });
                }
                seenQuestionIds.add(qIdStr);

                const evaluatedQuestion = questionMap[qIdStr];
                if (!evaluatedQuestion) {
                    invalidQuestionIds.push(qIdStr);
                    continue;
                }

                studentAnswersMap[qIdStr] = ans.selectedAnswer || "";
            }
        }

        if (invalidQuestionIds.length > 0) {
            return res.status(400).json({ message: "Invalid or missing questionIds in answers", invalidQuestionIds });
        }

        // Loop over all exam questions to build the complete answers array
        for (const q of questions) {
            const qIdStr = q._id.toString();
            const selectedAnswer = studentAnswersMap[qIdStr] || "";

            let codeLanguage = "";
            let compiledOutput = "";
            let testCasesPassed = 0;
            let isCorrect = false;

            if (q.type === "coding") {
                const ansObj = (answers || []).find(a => a && a.questionId && a.questionId.toString() === qIdStr) || {};
                codeLanguage = ansObj.codeLanguage || "javascript";

                if (selectedAnswer.trim()) {
                    const testCases = q.testCases || [];
                    let passedCount = 0;
                    let lastOutput = "";

                    for (let i = 0; i < testCases.length; i++) {
                        const tc = testCases[i];
                        const execResult = await runCode(selectedAnswer, codeLanguage, tc.input);
                        const normalizeOutput = (str) => (str || "").replace(/\r\n/g, "\n").replace(/\r/g, "\n").trim();
                        const expected = normalizeOutput(tc.output);
                        const actual = normalizeOutput(execResult.output);
                        const passed = execResult.success && actual === expected;
                        if (passed) {
                            passedCount++;
                        }
                        if (execResult.output) {
                            lastOutput = execResult.output;
                        }
                    }

                    testCasesPassed = passedCount;
                    compiledOutput = lastOutput;

                    // Grade coding question: all test cases must pass
                    if (testCases.length > 0 && passedCount === testCases.length) {
                        isCorrect = true;
                        calculatedScore += q.marks || 1;
                    }
                }
            } else {
                isCorrect = selectedAnswer !== "" && selectedAnswer === q.correctAnswer;
                if (isCorrect) {
                    calculatedScore += q.marks || 1;
                }
            }

            processedAnswers.push({
                questionId: q._id,
                selectedAnswer: selectedAnswer,
                codeLanguage: codeLanguage,
                compiledOutput: compiledOutput,
                testCasesPassed: testCasesPassed
            });
        }

        const newSubmission = new SubmissionModel({
            student: studentId,
            exam: examId,
            answers: processedAnswers,
            score: calculatedScore,
            status: "submitted",
            submittedAt: new Date(),
            reason: reason || "Standard Submission"
        });

        const savedSubmission = await newSubmission.save();
        
        const populatedSubmission = await SubmissionModel.findById(savedSubmission._id)
            .populate("student", "name email rollNumber")
            .populate("exam", "title description totalMarks");

        return res.status(201).json({
            message: "Exam submitted and graded successfully",
            submission: populatedSubmission
        });
    } catch (error) {
        next(error);
    }
});

// Route: Check submission status for an exam
// - Students can check their own status
// - Admin/Proctor can pass query ?studentId=<id> to check for a student
submissionApp.get("/check-exam-submission/:examId", VerifyToken, async (req, res, next) => {
    try {
        const { examId } = req.params;
        let studentId = req.query.studentId || req.user.id;

        if (req.user.role === "student" && studentId !== req.user.id) {
            return res.status(403).json({ message: "Access Denied: Students can only check their own submission status" });
        }

        const submission = await SubmissionModel.findOne({ student: studentId, exam: examId });

        if (!submission) {
            return res.json({ submitted: false, message: "Exam not submitted" });
        }

        return res.json({
            submitted: true,
            submissionId: submission._id,
            submittedAt: submission.submittedAt,
            status: submission.status,
            score: submission.score
        });
    } catch (error) {
        next(error);
    }
});

// Route: Get specific submission details
submissionApp.get("/submission/:submissionId", VerifyToken, async (req, res, next) => {
    try {
        const submission = await SubmissionModel.findById(req.params.submissionId)
            .populate("student", "name email rollNumber")
            .populate("exam", "title description totalMarks duration passingCriteriaType passingCriteriaValue")
            .populate("answers.questionId");

        if (!submission) {
            return res.status(404).json({ message: "Submission not found" });
        }

        if (req.user.role === "student" && submission.student._id.toString() !== req.user.id) {
            return res.status(403).json({ message: "Access Denied: You cannot view another student's submission" });
        }

        return res.json(submission);
    } catch (error) {
        next(error);
    }
});

// Route: Get all submissions for a student
submissionApp.get("/student-submissions/:studentId", VerifyToken, async (req, res, next) => {
    try {
        const { studentId } = req.params;

        if (req.user.role === "student" && studentId !== req.user.id) {
            return res.status(403).json({ message: "Access Denied: You cannot view another student's submissions" });
        }

        const submissions = await SubmissionModel.find({ student: studentId })
            .populate("exam", "title description totalMarks duration passingCriteriaType passingCriteriaValue")
            .populate("student", "name email rollNumber");
            
        return res.json(submissions);
    } catch (error) {
        next(error);
    }
});

// Route: Get all submissions for an exam (Admin/Proctor Only)
submissionApp.get("/exam-submissions/:examId", VerifyToken, VerifyProctor, async (req, res, next) => {
    try {
        const { examId } = req.params;

        const submissions = await SubmissionModel.find({ exam: examId })
            .populate("student", "name email rollNumber")
            .populate("exam", "title description totalMarks duration passingCriteriaType passingCriteriaValue");
            
        return res.json(submissions);
    } catch (error) {
        next(error);
    }
});

// Auto-submit helper: submits all non-submitted submissions for an exam
export const autoSubmitExam = async (examId) => {
    try {
        const now = new Date();
        const result = await SubmissionModel.updateMany(
            { exam: examId, status: { $ne: "submitted" } },
            { $set: { status: "submitted", submittedAt: now, reason: "Auto Submitted On Exam End" } }
        );
        const modified = result.modifiedCount || result.nModified || 0;
        if (modified > 0) {
            console.log(`Auto-submit completed for exam ${examId}. Modified ${modified} submissions.`);
        }
        return result;
    } catch (error) {
        console.error(`Error auto-submitting exam ${examId}:`, error);
        throw error;
    }
};

export default submissionApp;
