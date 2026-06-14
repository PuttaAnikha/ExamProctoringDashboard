import { Schema, model } from "mongoose";

const violationSchema = new Schema({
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
    type: {
        type: String,
        enum: [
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
        ],
        required: [true, "Violation type is required"]
    },
    message: {
        type: String,
        default: ""
    },
    severity: {
        type: String,
        enum: ["low", "medium", "high"],
        default: "medium"
    },
    timestamp: {
        type: Date,
        default: Date.now
    }
}, {
    timestamps: true,
    versionKey: false,
    strict: "throw"
});

export const ViolationModel = model("Violation", violationSchema);
