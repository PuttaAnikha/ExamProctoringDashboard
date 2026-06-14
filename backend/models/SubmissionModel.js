import { Schema, model } from "mongoose";

const submissionSchema = new Schema({
    student: {
        type: Schema.Types.ObjectId,
        ref: "User",
        required: [true, "Student reference is required"]
    },
    exam: {
        type: Schema.Types.ObjectId,
        ref: "Exam",
        required: [true, "Exam reference is required"]
    },
    answers: [
        {
            questionId: {
                type: Schema.Types.ObjectId,
                ref: "Question",
                required: true
            },
            selectedAnswer: {
                type: String,
                required: false,
                default: ""
            },
            codeLanguage: {
                type: String,
                default: ""
            },
            compiledOutput: {
                type: String,
                default: ""
            },
            testCasesPassed: {
                type: Number,
                default: 0
            }
        }
    ],
    score: {
        type: Number,
        default: 0
    },
    status: {
        type: String,
        enum: ["pending", "submitted", "evaluated"],
        default: "submitted"
    },
    submittedAt: {
        type: Date,
        default: Date.now
    },
    reason: {
        type: String,
        default: ""
    }
}, {
    timestamps: true,
    versionKey: false,
    strict: "throw"
});

export const SubmissionModel = model("Submission", submissionSchema);
