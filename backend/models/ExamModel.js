import { Schema, model } from "mongoose";

const examSchema = new Schema({
    title: {
        type: String,
        required: [true, "Exam title is required"],
        trim: true
    },
    description: {
        type: String,
        default: ""
    },
    duration: {
        type: Number,
        required: [true, "Exam duration is required in minutes"]
    },
    startTime: {
        type: Date,
        required: [true, "Start time is required"]
    },
    endTime: {
        type: Date,
        required: [true, "End time is required"]
    },
    totalMarks: {
        type: Number,
        default: 0
    },
    createdBy: {
        type: Schema.Types.ObjectId,
        ref: "User",
        required: true
    },
    allowedViolations: {
        type: Number,
        default: 3
    },
    passingCriteriaType: {
        type: String,
        enum: ["marks", "percentage", "none"],
        default: "none"
    },
    passingCriteriaValue: {
        type: Number,
        default: 0
    },
    isActive: {
        type: Boolean,
        default: true
    }
}, {
    timestamps: true,
    versionKey: false,
    strict: "throw"
});

export const ExamModel = model("Exam", examSchema);
