import { Schema, model } from "mongoose";

const questionSchema = new Schema({
    examId: {
        type: Schema.Types.ObjectId,
        ref: "Exam",
        required: [true, "Exam ID is required"]
    },
    type: {
        type: String,
        enum: ["mcq", "coding"],
        default: "mcq"
    },
    questionText: {
        type: String,
        required: [true, "Question text is required"],
        trim: true
    },
    options: {
        type: [String],
        required: function() { return this.type === "mcq"; },
        validate: {
            validator: function (options) {
                if (this.type === "mcq") {
                    return options && options.length >= 2;
                }
                return true;
            },
            message: "At least 2 options are required for an MCQ question"
        }
    },
    correctAnswer: {
        type: String,
        required: function() { return this.type === "mcq"; }
    },
    marks: {
        type: Number,
        default: 1
    },
    difficulty: {
        type: String,
        enum: ["easy", "medium", "hard"],
        default: "easy"
    },
    testCases: [
        {
            input: { type: String, default: "" },
            output: { type: String, required: true }
        }
    ],
    codeTemplate: {
        type: String,
        default: ""
    }
}, {
    timestamps: true,
    versionKey: false,
    strict: "throw"
});

export const QuestionModel = model("Question", questionSchema);
