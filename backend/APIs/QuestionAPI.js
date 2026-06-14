import exp from "express";
import { QuestionModel } from "../models/QuestionModel.js";
import { ExamModel } from "../models/ExamModel.js";
import VerifyToken from "../middlewares/VerifyToken.js";
import VerifyAdmin from "../middlewares/VerifyAdmin.js";

export const questionApp = exp.Router();

const updateExamTotalMarks = async (examId) => {
    try {
        const questions = await QuestionModel.find({ examId });
        const totalMarks = questions.reduce((sum, q) => sum + (q.marks || 0), 0);
        await ExamModel.findByIdAndUpdate(examId, { totalMarks });
    } catch (error) {
        console.error(`Error updating total marks for exam ${examId}: ${error.message}`);
    }
};

// Route: Add Question (Admin Only)
questionApp.post("/add-question", VerifyToken, VerifyAdmin, async (req, res, next) => {
    try {
        const { examId, questionText, options, correctAnswer, marks, difficulty, type, testCases, codeTemplate } = req.body;

        if (!examId || !questionText) {
            return res.status(400).json({ message: "examId and questionText are required" });
        }

        const exam = await ExamModel.findById(examId);
        if (!exam) {
            return res.status(404).json({ message: "Associated exam not found" });
        }

        const isMCQ = (type || "mcq") === "mcq";

        if (isMCQ) {
            if (!options || !correctAnswer) {
                return res.status(400).json({ message: "options and correctAnswer are required for MCQ questions" });
            }
            if (!Array.isArray(options) || options.length < 2) {
                return res.status(400).json({ message: "At least 2 options are required for MCQ questions" });
            }
            if (!options.includes(correctAnswer)) {
                return res.status(400).json({ message: "Correct answer must be one of the specified options" });
            }
        } else {
            // For coding questions, validate testCases
            if (!Array.isArray(testCases) || testCases.length === 0) {
                return res.status(400).json({ message: "At least 1 test case is required for coding questions" });
            }
        }

        const newQuestion = new QuestionModel({
            examId,
            type: type || "mcq",
            questionText,
            options: isMCQ ? options : [],
            correctAnswer: isMCQ ? correctAnswer : "",
            marks: marks !== undefined ? Number(marks) : 1,
            difficulty: difficulty || "easy",
            testCases: isMCQ ? [] : testCases,
            codeTemplate: isMCQ ? "" : (codeTemplate || "")
        });

        const savedQuestion = await newQuestion.save();
        await updateExamTotalMarks(examId);

        return res.status(201).json({ message: "Question added successfully", question: savedQuestion });
    } catch (error) {
        next(error);
    }
});

// Route: Get questions for exam
questionApp.get("/questions/:examId", VerifyToken, async (req, res, next) => {
    try {
        const { examId } = req.params;

        const exam = await ExamModel.findById(examId);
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

        let query = QuestionModel.find({ examId });

        if (req.user.role === "student") {
            query = query.select("-correctAnswer");
        }

        let questions = await query.exec();

        // Question and Option Shuffling logic for students
        if (req.user.role === "student") {
            // 1. Shuffle the questions array (Fisher-Yates)
            for (let i = questions.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                const temp = questions[i];
                questions[i] = questions[j];
                questions[j] = temp;
            }

            // 2. Shuffle options inside MCQs
            questions = questions.map(q => {
                const questionObj = q.toObject ? q.toObject() : q;
                if (questionObj.type === "mcq" && Array.isArray(questionObj.options)) {
                    const opts = [...questionObj.options];
                    for (let i = opts.length - 1; i > 0; i--) {
                        const j = Math.floor(Math.random() * (i + 1));
                        const tempOpt = opts[i];
                        opts[i] = opts[j];
                        opts[j] = tempOpt;
                    }
                    questionObj.options = opts;
                }
                return questionObj;
            });
        }

        return res.json(questions);
    } catch (error) {
        next(error);
    }
});

// Route: Update Question (Admin Only)
questionApp.put("/update-question/:questionId", VerifyToken, VerifyAdmin, async (req, res, next) => {
    try {
        const { questionText, options, correctAnswer, marks, difficulty, type, testCases, codeTemplate } = req.body;

        const question = await QuestionModel.findById(req.params.questionId);
        if (!question) {
            return res.status(404).json({ message: "Question not found" });
        }

        if (type !== undefined) question.type = type;
        if (questionText !== undefined) question.questionText = questionText;
        
        const isMCQ = question.type === "mcq";

        if (options !== undefined) {
            if (isMCQ) {
                if (!Array.isArray(options) || options.length < 2) {
                    return res.status(400).json({ message: "At least 2 options are required for MCQ" });
                }
                question.options = options;
            } else {
                question.options = [];
            }
        }
        
        if (correctAnswer !== undefined) {
            if (isMCQ) {
                const checkOptions = options || question.options;
                if (!checkOptions.includes(correctAnswer)) {
                    return res.status(400).json({ message: "Correct answer must be one of the options" });
                }
                question.correctAnswer = correctAnswer;
            } else {
                question.correctAnswer = "";
            }
        }

        if (testCases !== undefined) {
            if (!isMCQ) {
                question.testCases = testCases;
            } else {
                question.testCases = [];
            }
        }

        if (codeTemplate !== undefined) {
            if (!isMCQ) {
                question.codeTemplate = codeTemplate;
            } else {
                question.codeTemplate = "";
            }
        }

        if (marks !== undefined) question.marks = Number(marks);
        if (difficulty !== undefined) question.difficulty = difficulty;

        const updatedQuestion = await question.save();
        await updateExamTotalMarks(question.examId);

        return res.json({ message: "Question updated successfully", question: updatedQuestion });
    } catch (error) {
        next(error);
    }
});

// Route: Delete Question (Admin Only)
questionApp.delete("/delete-question/:questionId", VerifyToken, VerifyAdmin, async (req, res, next) => {
    try {
        const question = await QuestionModel.findById(req.params.questionId);
        if (!question) {
            return res.status(404).json({ message: "Question not found" });
        }

        const examId = question.examId;
        await QuestionModel.findByIdAndDelete(req.params.questionId);
        await updateExamTotalMarks(examId);

        return res.json({ message: "Question deleted successfully" });
    } catch (error) {
        next(error);
    }
});
