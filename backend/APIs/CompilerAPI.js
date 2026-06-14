import exp from "express";
import { exec } from "child_process";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { QuestionModel } from "../models/QuestionModel.js";
import VerifyToken from "../middlewares/VerifyToken.js";

export const compilerApp = exp.Router();

export const runCode = (code, language, input) => {
    return new Promise((resolve) => {
        const randId = crypto.randomBytes(8).toString("hex");
        
        let filename, cmd, dirPath;
        
        if (language === "java") {
            dirPath = path.resolve(`temp_dir_${randId}`);
            fs.mkdirSync(dirPath);
            const classMatch = code.match(/public\s+class\s+(\w+)/);
            const className = classMatch ? classMatch[1] : "Solution";
            filename = path.join(dirPath, `${className}.java`);
            cmd = `javac ${className}.java && java ${className}`;
        } else {
            const ext = language === "javascript" ? "cjs" : "py";
            filename = path.resolve(`temp_${randId}.${ext}`);
            cmd = language === "javascript" ? `node ${filename}` : `python ${filename}`;
        }

        const targetFile = filename;
        fs.writeFileSync(filename, code);

        const child = exec(cmd, { 
            timeout: 5000, 
            cwd: dirPath || process.cwd() 
        }, (error, stdout, stderr) => {
            // Delayed cleanup to prevent Windows file-lock (EPERM) errors
            setTimeout(() => {
                try {
                    if (language === "java") {
                        if (fs.existsSync(dirPath)) {
                            fs.rmSync(dirPath, { recursive: true, force: true });
                        }
                    } else {
                        if (fs.existsSync(targetFile)) {
                            fs.unlinkSync(targetFile);
                        }
                    }
                } catch (err) {
                    console.error("Temp file cleanup error:", err);
                }
            }, 100);

            if (error) {
                if (error.killed) {
                    return resolve({ success: false, output: "Execution Timeout (Time Limit Exceeded)" });
                }
                return resolve({ success: false, output: stderr || error.message });
            }

            resolve({ success: true, output: stdout });
        });

        const normalizedInput = (input || "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
        if (child.stdin) {
            try {
                if (normalizedInput) {
                    child.stdin.write(normalizedInput + "\n");
                }
                child.stdin.end();
            } catch (stdinErr) {
                console.error("Stdin write error:", stdinErr);
            }
        }
    });
};

compilerApp.post("/execute", VerifyToken, async (req, res, next) => {
    try {
        const { questionId, code, language } = req.body;

        if (!questionId || !code || !language) {
            return res.status(400).json({ message: "questionId, code, and language are required" });
        }

        const question = await QuestionModel.findById(questionId);
        if (!question) {
            return res.status(404).json({ message: "Question not found" });
        }

        const testCases = question.testCases || [];
        const results = [];
        let passedCount = 0;

        for (let i = 0; i < testCases.length; i++) {
            const tc = testCases[i];
            const execResult = await runCode(code, language, tc.input);

            const normalizeOutput = (str) => (str || "").replace(/\r\n/g, "\n").replace(/\r/g, "\n").trim();
            const expected = normalizeOutput(tc.output);
            const actual = normalizeOutput(execResult.output);
            const passed = execResult.success && actual === expected;

            if (passed) {
                passedCount++;
            }

            results.push({
                testCaseIndex: i,
                input: tc.input,
                expectedOutput: expected,
                actualOutput: actual,
                passed,
                error: !execResult.success
            });
        }

        return res.json({
            message: "Execution completed",
            passedCount,
            totalCount: testCases.length,
            allPassed: testCases.length > 0 && passedCount === testCases.length,
            results
        });
    } catch (error) {
        next(error);
    }
});

export default compilerApp;
