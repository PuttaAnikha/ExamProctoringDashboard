import React, { useEffect, useState, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { getSubmissionDetails } from "../../api/submissionApi";
import { getStudentViolations } from "../../api/proctorApi";
import { 
    MdOutlineArrowBack, MdOutlineCheckCircleOutline, MdOutlineHighlightOff, 
    MdOutlineHelpOutline, MdOutlineSentimentSatisfiedAlt, MdOutlineSentimentVeryDissatisfied,
    MdOutlineAssignment, MdOutlineReportProblem, MdOutlineCalendarToday, MdOutlineCheck,
    MdOutlineWorkspacePremium
} from "react-icons/md";

const ViewResult = () => {
    const { submissionId } = useParams();
    const navigate = useNavigate();
    const [submission, setSubmission] = useState(null);
    const [violations, setViolations] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [isExporting, setIsExporting] = useState(false);
    const reportRef = useRef(null);

    const downloadPDF = () => {
        if (!window.html2pdf) {
            alert("PDF library is loading, please try again in a moment.");
            return;
        }

        setIsExporting(true);

        const opt = {
            margin:       10,
            filename:     `Scorecard_${student?.name || "Student"}_${exam?.title || "Exam"}.pdf`,
            image:        { type: 'jpeg', quality: 0.98 },
            html2canvas:  { scale: 2, useCORS: true, logging: false },
            jsPDF:        { unit: 'mm', format: 'a4', orientation: 'portrait' }
        };

        const element = reportRef.current;

        window.html2pdf()
            .from(element)
            .set(opt)
            .save()
            .then(() => {
                setIsExporting(false);
            })
            .catch((err) => {
                console.error("PDF generation failed:", err);
                setIsExporting(false);
            });
    };

    useEffect(() => {
        const fetchSubmission = async () => {
            try {
                const data = await getSubmissionDetails(submissionId);
                setSubmission(data);

                // Fetch student violations for this exam
                try {
                    const studentId = data.student?._id;
                    const examId = data.exam?._id;
                    if (studentId && examId) {
                        const violsData = await getStudentViolations(studentId, examId);
                        setViolations(violsData.violations || []);
                    }
                } catch (violsErr) {
                    console.error("Failed to load proctoring violations for report:", violsErr);
                }
            } catch (err) {
                setError(err.response?.data?.message || "Failed to load submission report.");
            } finally {
                setLoading(false);
            }
        };
        fetchSubmission();
    }, [submissionId]);

    if (loading) {
        return (
            <div className="max-w-4xl mx-auto space-y-6 py-6">
                <div className="h-8 w-48 bg-slate-800 rounded animate-pulse"></div>
                <div className="h-48 bg-slate-800/50 rounded-xl border border-white/5 animate-pulse"></div>
                <div className="h-96 bg-slate-800/50 rounded-xl border border-white/5 animate-pulse"></div>
            </div>
        );
    }

    if (error || !submission) {
        return (
            <div className="max-w-xl mx-auto text-center p-8 bg-red-500/10 border border-red-500/20 text-red-400 text-xs rounded-xl py-6">
                {error || "Report details could not be loaded."}
            </div>
        );
    }

    const { exam, student, score, answers = [], status, reason, createdAt } = submission;
    const totalMarks = exam?.totalMarks || 0;
    const percent = totalMarks > 0 ? Math.round((score / totalMarks) * 100) : 0;

    let passed = false;
    let passingStatusLabel = "Completed";

    if (exam?.passingCriteriaType === "marks") {
        passed = score >= exam.passingCriteriaValue;
        passingStatusLabel = passed ? "PASS" : "FAIL";
    } else if (exam?.passingCriteriaType === "percentage") {
        passed = percent >= exam.passingCriteriaValue;
        passingStatusLabel = passed ? "PASS" : "FAIL";
    } else {
        passed = true;
        passingStatusLabel = "PASS";
    }

    // Determine performance tier (e.g. Excellent >= 90%)
    const isExcellent = passed && percent >= 90;

    // Calculate details
    const totalQuestions = answers.length;
    const attemptedQuestions = answers.filter(a => a.selectedAnswer !== undefined && a.selectedAnswer !== "").length;
    const unattemptedQuestions = totalQuestions - attemptedQuestions;
    
    // Evaluate correctness
    let correctCount = 0;
    let incorrectCount = 0;
    answers.forEach(ans => {
        const q = ans.questionId || {};
        const hasSelected = ans.selectedAnswer && ans.selectedAnswer.trim() !== "";
        if (q.type === "coding") {
            const totalTCs = q.testCases ? q.testCases.length : 0;
            const passedTCs = ans.testCasesPassed || 0;
            if (hasSelected && totalTCs > 0 && passedTCs === totalTCs) {
                correctCount++;
            } else if (hasSelected) {
                incorrectCount++;
            }
        } else {
            if (ans.selectedAnswer && ans.selectedAnswer === q.correctAnswer) {
                correctCount++;
            } else if (ans.selectedAnswer) {
                incorrectCount++;
            }
        }
    });

    // Violations counts
    const totalViolations = violations.length;
    const tabSwitches = violations.filter(v => ["tab-switch", "window-minimized", "focus-lost"].includes(v.type)).length;
    const speechDetections = violations.filter(v => v.type === "audio-detected").length;
    const faceMissing = violations.filter(v => ["no-face", "multiple-faces"].includes(v.type)).length;
    const copyPaste = violations.filter(v => ["copy-paste", "phone-detected"].includes(v.type)).length;

    return (
        <div ref={reportRef} className={`max-w-4xl mx-auto space-y-6 py-6 px-4 ${isExporting ? "pdf-export-mode" : ""}`}>
            {/* Header */}
            <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <button
                        onClick={() => navigate("/student")}
                        className="w-9 h-9 rounded-lg bg-slate-850 hover:bg-slate-800 text-slate-300 flex items-center justify-center border border-white/5 transition-all"
                    >
                        <MdOutlineArrowBack className="text-lg" />
                    </button>
                    <div>
                        <h1 className="text-xl font-extrabold text-white tracking-tight">Assessment Scorecard</h1>
                        <p className="text-[10px] text-slate-400">Detailed performance audit & security metrics report</p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        onClick={downloadPDF}
                        disabled={isExporting}
                        className="px-4 py-2 bg-indigo-650 hover:bg-indigo-700 disabled:bg-indigo-850/40 text-white border border-indigo-500/25 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5"
                    >
                        {isExporting ? (
                            <>
                                <span className="w-3 h-3 rounded-full border-2 border-white border-t-transparent animate-spin"></span>
                                Generating PDF...
                            </>
                        ) : (
                            "Download PDF Report"
                        )}
                    </button>
                    <button
                        onClick={() => navigate("/student")}
                        className="px-4 py-2 bg-slate-800 hover:bg-slate-750 border border-white/5 text-slate-200 rounded-xl text-xs font-bold transition-all"
                    >
                        Return to Dashboard
                    </button>
                </div>
            </div>

            {/* Scorecard Hero Panel */}
            <div className="glass-card rounded-xl border border-white/5 p-6 md:p-8 flex flex-col md:flex-row items-center justify-between gap-6 relative overflow-hidden">
                <div className="space-y-4 max-w-lg">
                    <div>
                        <span className="text-[8px] font-extrabold text-indigo-400 uppercase tracking-widest bg-indigo-500/10 px-2 py-0.5 rounded">Submission Sheet</span>
                        <h2 className="text-lg font-bold text-white leading-tight mt-2">{exam?.title}</h2>
                        <p className="text-xs text-slate-400 mt-1">
                            Candidate: <strong className="text-slate-200">{student?.name}</strong> ({student?.rollNumber || "N/A"})
                        </p>
                    </div>

                    <div className="space-y-2 text-[10px] text-slate-400">
                        <div className="flex items-center gap-2"><MdOutlineCalendarToday className="text-slate-500" /> Completed: {new Date(createdAt || submission.submittedAt).toLocaleString()}</div>
                        {reason && (
                            <div className={`px-2.5 py-1 rounded-lg border font-semibold inline-block ${
                                reason.includes("Threshold") ? "bg-red-500/10 border-red-500/20 text-red-400" : "bg-indigo-500/10 border-indigo-500/20 text-indigo-400"
                            }`}>
                                Telemetry Status: {reason}
                            </div>
                        )}
                    </div>
                </div>

                {/* Score & Badge indicator */}
                <div className="flex items-center gap-6 bg-slate-900/40 p-5 rounded-2xl border border-white/5 sm:w-80 justify-between shrink-0">
                    <div className="space-y-1">
                        <span className="block text-[8px] font-semibold text-slate-500 uppercase tracking-wider">Obtained Score</span>
                        <div className="text-2xl font-black text-white leading-none font-mono">
                            {score} <span className="text-xs font-normal text-slate-500">/ {totalMarks} Marks</span>
                        </div>
                        <span className="block text-[10px] text-slate-400 pt-1 font-semibold">Percentage: {percent}%</span>
                    </div>

                    <div className="flex flex-col items-center">
                        {isExcellent ? (
                            <span className="flex flex-col items-center gap-1">
                                <span className="w-14 h-14 rounded-full bg-amber-500/10 border-2 border-amber-500 text-amber-400 flex items-center justify-center shadow-lg shadow-amber-500/10 animate-pulse">
                                    <MdOutlineWorkspacePremium className="text-2xl" />
                                </span>
                                <span className="text-[9px] font-extrabold text-amber-400 uppercase tracking-wider">Gold Badge</span>
                            </span>
                        ) : passed ? (
                            <span className="flex flex-col items-center gap-1">
                                <span className="w-14 h-14 rounded-full bg-emerald-500/10 border-2 border-emerald-500 text-emerald-400 flex items-center justify-center font-extrabold text-xs">
                                    PASS
                                </span>
                                <span className="text-[9px] font-extrabold text-emerald-400 uppercase tracking-wider">Green Badge</span>
                            </span>
                        ) : (
                            <span className="flex flex-col items-center gap-1">
                                <span className="w-14 h-14 rounded-full bg-rose-500/10 border-2 border-rose-500 text-rose-400 flex items-center justify-center font-extrabold text-xs">
                                    FAIL
                                </span>
                                <span className="text-[9px] font-extrabold text-rose-400 uppercase tracking-wider">Red Badge</span>
                            </span>
                        )}
                    </div>
                </div>
            </div>

            {/* Questions Summary & Proctoring Summary Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Attempt Summary */}
                <div className="glass-card rounded-xl border border-white/5 p-6 space-y-4">
                    <h3 className="text-xs font-bold text-white uppercase tracking-wider">Questions Summary</h3>
                    
                    <div className="grid grid-cols-2 gap-3 text-xs">
                        <div className="bg-slate-900/30 p-3 rounded-lg border border-white/5">
                            <span className="block text-slate-500 text-[8px] uppercase font-bold tracking-wider">Total Questions</span>
                            <strong className="text-white text-sm mt-0.5 block">{totalQuestions}</strong>
                        </div>
                        <div className="bg-slate-900/30 p-3 rounded-lg border border-white/5">
                            <span className="block text-slate-500 text-[8px] uppercase font-bold tracking-wider">Attempted</span>
                            <strong className="text-indigo-400 text-sm mt-0.5 block">{attemptedQuestions}</strong>
                        </div>
                        <div className="bg-slate-900/30 p-3 rounded-lg border border-white/5">
                            <span className="block text-slate-500 text-[8px] uppercase font-bold tracking-wider">Correct Answers</span>
                            <strong className="text-emerald-400 text-sm mt-0.5 block">{correctCount}</strong>
                        </div>
                        <div className="bg-slate-900/30 p-3 rounded-lg border border-white/5">
                            <span className="block text-slate-500 text-[8px] uppercase font-bold tracking-wider">Incorrect Answers</span>
                            <strong className="text-rose-400 text-sm mt-0.5 block">{incorrectCount}</strong>
                        </div>
                    </div>
                </div>

                {/* Proctoring Summary */}
                <div className="glass-card rounded-xl border border-white/5 p-6 space-y-4">
                    <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center justify-between">
                        <span>Proctoring Summary</span>
                        <span className={`px-2 py-0.5 rounded text-[8px] font-extrabold uppercase ${
                            totalViolations > exam?.allowedViolations ? "bg-red-500/15 text-red-400" : totalViolations > 0 ? "bg-amber-500/15 text-amber-400" : "bg-emerald-500/15 text-emerald-400"
                        }`}>
                            {totalViolations === 0 ? "Perfect Integrity" : `${totalViolations} incidents`}
                        </span>
                    </h3>

                    <div className="grid grid-cols-2 gap-3 text-xs">
                        <div className="bg-slate-900/30 p-3 rounded-lg border border-white/5">
                            <span className="block text-slate-500 text-[8px] uppercase font-bold tracking-wider">Tab & Focus Loss</span>
                            <strong className={`text-sm mt-0.5 block ${tabSwitches > 0 ? "text-amber-500" : "text-slate-400"}`}>{tabSwitches}</strong>
                        </div>
                        <div className="bg-slate-900/30 p-3 rounded-lg border border-white/5">
                            <span className="block text-slate-500 text-[8px] uppercase font-bold tracking-wider">Speech Detection</span>
                            <strong className={`text-sm mt-0.5 block ${speechDetections > 0 ? "text-amber-500" : "text-slate-400"}`}>{speechDetections}</strong>
                        </div>
                        <div className="bg-slate-900/30 p-3 rounded-lg border border-white/5">
                            <span className="block text-slate-500 text-[8px] uppercase font-bold tracking-wider">Face & Environment</span>
                            <strong className={`text-sm mt-0.5 block ${faceMissing > 0 ? "text-rose-500 font-bold" : "text-slate-400"}`}>{faceMissing}</strong>
                        </div>
                        <div className="bg-slate-900/30 p-3 rounded-lg border border-white/5">
                            <span className="block text-slate-500 text-[8px] uppercase font-bold tracking-wider">Clipboard & Device</span>
                            <strong className={`text-sm mt-0.5 block ${copyPaste > 0 ? "text-rose-500 font-bold" : "text-slate-400"}`}>{copyPaste}</strong>
                        </div>
                    </div>
                </div>
            </div>

            {/* Questions detail review report */}
            <div className="space-y-4">
                <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-white uppercase tracking-wider">Detailed Response Report</h3>
                    <span className="text-[10px] text-slate-500 font-semibold">Review correct keys and feedback</span>
                </div>

                {answers.length === 0 ? (
                    <div className="glass-card rounded-xl border border-white/5 p-8 text-center text-slate-500 text-xs">
                        No responses recorded for this scorecard.
                    </div>
                ) : (
                    <div className="space-y-4">
                        {answers.map((ans, idx) => {
                            const q = ans.questionId || {};
                            const hasSelected = ans.selectedAnswer !== undefined && ans.selectedAnswer.trim() !== "";
                            const isCoding = q.type === "coding";
                            const totalTCs = q.testCases ? q.testCases.length : 0;
                            const passedTCs = ans.testCasesPassed || 0;
                            const isCorrect = isCoding 
                                ? (hasSelected && totalTCs > 0 && passedTCs === totalTCs)
                                : (hasSelected && ans.selectedAnswer === q.correctAnswer);

                            return (
                                <div 
                                    key={idx}
                                    className={`glass-card rounded-xl border p-5 relative overflow-hidden transition-all ${
                                        isCorrect 
                                            ? "border-emerald-500/15 bg-emerald-500/1" 
                                            : hasSelected 
                                            ? "border-rose-500/15 bg-rose-500/1" 
                                            : "border-slate-800"
                                    }`}
                                >
                                    {/* Score Card Index and correctness Badge */}
                                    <div className="absolute top-0 right-0 p-4 flex items-center gap-1.5">
                                        {isCorrect ? (
                                            <span className="flex items-center gap-1 text-[8px] font-extrabold text-emerald-400 uppercase bg-emerald-500/10 border border-emerald-500/25 px-2.5 py-0.5 rounded-full">
                                                <MdOutlineCheckCircleOutline className="text-xs shrink-0" /> Correct (+{q.marks || 1})
                                            </span>
                                        ) : hasSelected ? (
                                            <span className="flex items-center gap-1 text-[8px] font-extrabold text-rose-400 uppercase bg-rose-500/10 border border-rose-500/25 px-2.5 py-0.5 rounded-full">
                                                <MdOutlineHighlightOff className="text-xs shrink-0" /> Incorrect (0)
                                            </span>
                                        ) : (
                                            <span className="flex items-center gap-1 text-[8px] font-extrabold text-slate-400 uppercase bg-slate-850 border border-slate-750 px-2.5 py-0.5 rounded-full">
                                                <MdOutlineHelpOutline className="text-xs shrink-0" /> Skipped (0)
                                            </span>
                                        )}
                                    </div>

                                    {/* Question Text */}
                                    <div className="space-y-1.5 pr-28">
                                        <div className="flex items-center gap-2 text-[9px] text-slate-500 font-semibold">
                                            <span>QUESTION {idx + 1}</span>
                                            {q.difficulty && (
                                                <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[8px] font-bold text-slate-450 uppercase tracking-wide">
                                                    {q.difficulty}
                                                </span>
                                            )}
                                            {isCoding && (
                                                <span className="px-1.5 py-0.5 rounded bg-indigo-500/10 border border-indigo-500/20 text-[8px] font-extrabold text-indigo-400 uppercase tracking-wide">
                                                    Coding
                                                </span>
                                            )}
                                        </div>
                                        <h4 className="text-xs font-semibold text-white leading-relaxed whitespace-pre-wrap">
                                            {q.questionText || "Question text not available."}
                                        </h4>
                                    </div>

                                    {/* Options Selection Details (MCQ) */}
                                    {!isCoding && q.options && (
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-3 max-w-2xl text-[11px]">
                                            {q.options.map((opt, oIdx) => {
                                                const selected = ans.selectedAnswer === opt;
                                                const correct = q.correctAnswer === opt;

                                                let style = "bg-slate-900/30 border-white/5 text-slate-400";
                                                if (correct) {
                                                    style = "bg-emerald-500/10 border-emerald-500/20 text-emerald-400 font-semibold";
                                                } else if (selected) {
                                                    style = "bg-rose-500/10 border-rose-500/20 text-red-400 font-semibold";
                                                }

                                                return (
                                                    <div key={oIdx} className={`p-2.5 rounded-lg border flex items-center justify-between ${style}`}>
                                                        <div className="flex items-center gap-2">
                                                            <span className="font-extrabold">{String.fromCharCode(65 + oIdx)}.</span>
                                                            <span>{opt}</span>
                                                        </div>
                                                        {correct && (
                                                            <span className="text-[8px] font-extrabold uppercase bg-emerald-500/20 text-emerald-300 px-1.5 py-0.5 rounded flex items-center gap-0.5">
                                                                <MdOutlineCheck /> Correct Answer
                                                            </span>
                                                        )}
                                                        {selected && !correct && (
                                                            <span className="text-[8px] font-extrabold uppercase bg-rose-500/20 text-red-300 px-1.5 py-0.5 rounded">
                                                                Your Ans
                                                            </span>
                                                        )}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}

                                    {/* Coding answer details */}
                                    {isCoding && (
                                        <div className="space-y-3 pt-3">
                                            <div className="flex items-center justify-between text-[10px] text-slate-400">
                                                <span>Test Cases: <strong className="text-white">{passedTCs} / {totalTCs} Passed</strong></span>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
};

export default ViewResult;
