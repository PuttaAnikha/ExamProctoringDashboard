import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { getExamById } from "../../api/examApi";
import { getQuestionsForExam, addQuestion, updateQuestion, deleteQuestion } from "../../api/questionApi";
import { getExamSubmissions } from "../../api/submissionApi";
import { getExamViolations } from "../../api/proctorApi";
import QuestionModal from "../../components/admin/QuestionModal";
import { 
    MdOutlineArrowBack, MdOutlineAssignment, MdOutlineQuestionAnswer, 
    MdOutlinePeople, MdOutlineReportProblem, MdOutlineAddCircleOutline, 
    MdOutlineEdit, MdOutlineDeleteOutline, MdOutlineOpenInNew
} from "react-icons/md";

const ExamDetails = () => {
    const { examId } = useParams();
    const navigate = useNavigate();
    const [exam, setExam] = useState(null);
    const [questions, setQuestions] = useState([]);
    const [submissions, setSubmissions] = useState([]);
    const [violations, setViolations] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [activeTab, setActiveTab] = useState("questions");

    // Modal Control State
    const [modalOpen, setModalOpen] = useState(false);
    const [selectedQuestion, setSelectedQuestion] = useState(null);

    const fetchData = async () => {
        try {
            setError("");
            const examData = await getExamById(examId);
            setExam(examData);

            // Fetch based on active tab or fetch all initially
            const [questionsData, submissionsData, violationsData] = await Promise.all([
                getQuestionsForExam(examId),
                getExamSubmissions(examId),
                getExamViolations(examId)
            ]);
            setQuestions(questionsData);
            setSubmissions(submissionsData);
            setViolations(violationsData);
        } catch (err) {
            setError(err.response?.data?.message || "Failed to load exam details.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, [examId]);

    const handleAddOrEditQuestion = async (formData) => {
        try {
            if (selectedQuestion) {
                // Edit
                await updateQuestion(selectedQuestion._id, formData);
            } else {
                // Add
                await addQuestion({ ...formData, examId });
            }
            setModalOpen(false);
            setSelectedQuestion(null);
            fetchData(); // Refresh list and totalMarks
        } catch (err) {
            alert(err.response?.data?.message || "Error saving question.");
        }
    };

    const handleDeleteQuestion = async (qId) => {
        if (window.confirm("Are you sure you want to delete this question?")) {
            try {
                await deleteQuestion(qId);
                fetchData();
            } catch (err) {
                alert(err.response?.data?.message || "Error deleting question.");
            }
        }
    };

    if (loading) {
        return (
            <div className="space-y-6">
                <div className="h-8 w-48 bg-slate-800 rounded animate-pulse"></div>
                <div className="h-48 bg-slate-800/50 rounded-xl border border-white/5 animate-pulse"></div>
                <div className="h-96 bg-slate-800/50 rounded-xl border border-white/5 animate-pulse"></div>
            </div>
        );
    }

    if (!exam) {
        return (
            <div className="text-center p-12">
                <p className="text-slate-400">Exam not found.</p>
                <button onClick={() => navigate("/admin")} className="mt-4 text-indigo-400 font-semibold">
                    Go Back
                </button>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center gap-3">
                <button
                    onClick={() => navigate("/admin")}
                    className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-750 text-slate-300 flex items-center justify-center border border-white/5 transition-all"
                >
                    <MdOutlineArrowBack className="text-lg" />
                </button>
                <div>
                    <h1 className="text-xl font-bold text-white tracking-tight">{exam.title}</h1>
                    <p className="text-[10px] text-slate-400">Manage questions and review exam integrity logs</p>
                </div>
            </div>

            {error && (
                <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-xs rounded-xl p-4">
                    {error}
                </div>
            )}

            {/* Exam Parameters Overview */}
            <div className="glass-card rounded-xl border border-white/5 p-6 grid grid-cols-2 md:grid-cols-4 gap-6">
                <div>
                    <span className="block text-[9px] uppercase font-semibold text-slate-500 tracking-wider">Active Status</span>
                    <span className={`inline-block px-2.5 py-0.5 mt-1 rounded-full text-[9px] font-bold uppercase tracking-wider ${
                        exam.isActive 
                        ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" 
                        : "bg-slate-800 text-slate-400 border border-slate-700/50"
                    }`}>
                        {exam.isActive ? "Active" : "Inactive"}
                    </span>
                </div>
                <div>
                    <span className="block text-[9px] uppercase font-semibold text-slate-500 tracking-wider">Duration</span>
                    <span className="text-sm font-bold text-white mt-1 block">{exam.duration} Minutes</span>
                </div>
                <div>
                    <span className="block text-[9px] uppercase font-semibold text-slate-500 tracking-wider">Passing/Total Marks</span>
                    <span className="text-sm font-bold text-white mt-1 block">{exam.totalMarks || 0} Marks</span>
                </div>
                <div>
                    <span className="block text-[9px] uppercase font-semibold text-slate-500 tracking-wider">Violation Limit</span>
                    <span className="text-sm font-bold text-rose-400 mt-1 block">{exam.allowedViolations} Warnings</span>
                </div>
            </div>

            {/* Tabs */}
            <div className="border-b border-white/5 flex gap-6">
                <button
                    onClick={() => setActiveTab("questions")}
                    className={`pb-3 font-semibold text-xs tracking-wider uppercase border-b-2 transition-all ${
                        activeTab === "questions"
                        ? "border-indigo-500 text-white font-bold"
                        : "border-transparent text-slate-400 hover:text-slate-200"
                    }`}
                >
                    <span className="flex items-center gap-2">
                        <MdOutlineQuestionAnswer className="text-base" /> Questions ({questions.length})
                    </span>
                </button>

                <button
                    onClick={() => setActiveTab("submissions")}
                    className={`pb-3 font-semibold text-xs tracking-wider uppercase border-b-2 transition-all ${
                        activeTab === "submissions"
                        ? "border-indigo-500 text-white font-bold"
                        : "border-transparent text-slate-400 hover:text-slate-200"
                    }`}
                >
                    <span className="flex items-center gap-2">
                        <MdOutlinePeople className="text-base" /> Submissions ({submissions.length})
                    </span>
                </button>

                <button
                    onClick={() => setActiveTab("violations")}
                    className={`pb-3 font-semibold text-xs tracking-wider uppercase border-b-2 transition-all ${
                        activeTab === "violations"
                        ? "border-indigo-500 text-white font-bold"
                        : "border-transparent text-slate-400 hover:text-slate-200"
                    }`}
                >
                    <span className="flex items-center gap-2">
                        <MdOutlineReportProblem className="text-base" /> Violation Logs ({violations.length})
                    </span>
                </button>
            </div>

            {/* Tab Contents */}
            <div className="space-y-4">
                {activeTab === "questions" && (
                    <div className="space-y-4">
                        <div className="flex items-center justify-between">
                            <h3 className="text-sm font-bold text-white">Configured Questions</h3>
                            <button
                                onClick={() => {
                                    setSelectedQuestion(null);
                                    setModalOpen(true);
                                }}
                                className="flex items-center gap-1.5 bg-indigo-650 hover:bg-indigo-700 text-white font-bold py-2 px-3 rounded-xl text-xs border border-indigo-600 transition-all shadow-md"
                            >
                                <MdOutlineAddCircleOutline className="text-sm" /> Add Question
                            </button>
                        </div>

                        {questions.length === 0 ? (
                            <div className="glass-card rounded-xl border border-white/5 p-12 text-center text-slate-400">
                                <MdOutlineQuestionAnswer className="text-3xl text-slate-650 mx-auto mb-2" />
                                <p className="text-xs text-slate-500">No questions added yet. Press "Add Question" to start adding MCQs.</p>
                            </div>
                        ) : (
                            <div className="space-y-4">
                                {questions.map((q, idx) => (
                                    <div key={q._id} className="glass-card rounded-xl border border-white/5 p-5 relative overflow-hidden">
                                        <div className="flex items-start justify-between gap-4">
                                            <div className="space-y-2 flex-1">
                                                <div className="flex items-center gap-2">
                                                    <span className="text-xs text-indigo-400 font-bold">Q{idx + 1}.</span>
                                                    <span className="px-2 py-0.5 rounded bg-slate-800 text-[9px] font-semibold text-slate-400 uppercase tracking-wide">
                                                        {q.difficulty}
                                                    </span>
                                                    <span className={`px-2 py-0.5 rounded text-[9px] font-extrabold uppercase tracking-wide ${
                                                        q.type === "coding"
                                                        ? "bg-indigo-500/10 text-indigo-400 border border-indigo-500/20"
                                                        : "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                                                    }`}>
                                                        {q.type === "coding" ? "Coding" : "MCQ"}
                                                    </span>
                                                    <span className="text-[10px] text-slate-500 font-medium">
                                                        ({q.marks} {q.marks === 1 ? "mark" : "marks"})
                                                    </span>
                                                </div>
                                                <p className="text-xs font-semibold text-white leading-relaxed whitespace-pre-wrap">{q.questionText}</p>
                                                
                                                {q.type === "coding" ? (
                                                    <div className="space-y-3 pt-2 max-w-xl text-[10px] text-slate-400">
                                                        {q.codeTemplate && (
                                                            <div>
                                                                <span className="block text-[8px] uppercase font-bold text-slate-500 tracking-wider">Starter Template:</span>
                                                                <pre className="mt-1 p-2.5 bg-[#0b0f17] border border-white/5 rounded-xl font-mono text-[9px] text-slate-300 max-h-24 overflow-y-auto whitespace-pre-wrap">{q.codeTemplate}</pre>
                                                            </div>
                                                        )}
                                                        {q.testCases && q.testCases.length > 0 && (
                                                            <div className="space-y-1.5">
                                                                <span className="block text-[8px] uppercase font-bold text-slate-500 tracking-wider">Predefined Test Cases:</span>
                                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-1">
                                                                    {q.testCases.map((tc, tcIdx) => (
                                                                        <div key={tcIdx} className="p-2.5 bg-slate-900/30 border border-white/5 rounded-xl space-y-2">
                                                                            <div><span className="text-slate-500 font-medium block mb-1">Input:</span><code className="text-slate-300 bg-slate-950/45 px-2 py-1.5 rounded whitespace-pre-wrap block font-mono leading-relaxed">{tc.input || "None"}</code></div>
                                                                            <div><span className="text-slate-500 font-medium block mb-1">Expected Output:</span><code className="text-indigo-400 bg-slate-950/45 px-2 py-1.5 rounded whitespace-pre-wrap block font-mono leading-relaxed">{tc.output}</code></div>
                                                                        </div>
                                                                    ))}
                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>
                                                ) : (
                                                    /* Options grid */
                                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-2 max-w-xl">
                                                        {(q.options || []).map((opt, oIdx) => {
                                                            const isCorrect = opt === q.correctAnswer;
                                                            return (
                                                                <div 
                                                                    key={oIdx} 
                                                                    className={`p-2.5 rounded-lg text-[11px] border flex items-center gap-2 ${
                                                                        isCorrect 
                                                                        ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400 font-medium" 
                                                                        : "bg-slate-900/30 border-white/5 text-slate-400"
                                                                    }`}
                                                                >
                                                                    <span className="font-bold">{String.fromCharCode(65 + oIdx)}.</span>
                                                                    <span>{opt}</span>
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                )}
                                            </div>

                                            <div className="flex gap-1">
                                                <button
                                                    onClick={() => {
                                                        setSelectedQuestion(q);
                                                        setModalOpen(true);
                                                    }}
                                                    className="w-7 h-7 rounded bg-slate-800 hover:bg-slate-750 text-indigo-400 flex items-center justify-center border border-white/5 transition-all"
                                                    title="Edit Question"
                                                >
                                                    <MdOutlineEdit className="text-sm" />
                                                </button>
                                                <button
                                                    onClick={() => handleDeleteQuestion(q._id)}
                                                    className="w-7 h-7 rounded bg-slate-800 hover:bg-red-500/10 text-red-400 flex items-center justify-center border border-white/5 transition-all"
                                                    title="Delete Question"
                                                >
                                                    <MdOutlineDeleteOutline className="text-sm" />
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {activeTab === "submissions" && (
                    <div className="glass-card rounded-xl border border-white/5 overflow-hidden">
                        {submissions.length === 0 ? (
                            <div className="p-12 text-center text-slate-400">
                                <MdOutlinePeople className="text-3xl text-slate-650 mx-auto mb-2" />
                                <p className="text-xs text-slate-500">No submissions recorded for this examination.</p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse text-xs">
                                    <thead>
                                        <tr className="bg-slate-900/40 text-slate-400 border-b border-white/5">
                                            <th className="p-4 font-semibold">Student Name</th>
                                            <th className="p-4 font-semibold">Roll Number</th>
                                            <th className="p-4 font-semibold">Submitted Date</th>
                                            <th className="p-4 font-semibold">Score / Total</th>
                                            <th className="p-4 font-semibold">Status/Reason</th>
                                            <th className="p-4 font-semibold text-right">Gradesheet</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-white/5">
                                        {submissions.map((sub) => {
                                            const totalMarks = exam.totalMarks || 0;
                                            const score = sub.score || 0;
                                            const percent = totalMarks > 0 ? Math.round((score / totalMarks) * 100) : 0;
                                            
                                            let passed = false;
                                            let passingStatusLabel = "Completed";

                                            if (exam.passingCriteriaType === "marks") {
                                                passed = score >= exam.passingCriteriaValue;
                                                passingStatusLabel = passed ? "Pass" : "Fail";
                                            } else if (exam.passingCriteriaType === "percentage") {
                                                passed = percent >= exam.passingCriteriaValue;
                                                passingStatusLabel = passed ? "Pass" : "Fail";
                                            } else {
                                                passed = true;
                                                passingStatusLabel = "Completed";
                                            }

                                            return (
                                                <tr key={sub._id} className="hover:bg-white/5 transition-all">
                                                    <td className="p-4">
                                                        <div>
                                                            <span className="font-semibold text-white">{sub.student?.name}</span>
                                                            <span className="block text-[10px] text-slate-500 mt-0.5">{sub.student?.email}</span>
                                                        </div>
                                                    </td>
                                                    <td className="p-4 text-slate-300 font-semibold">{sub.student?.rollNumber || "N/A"}</td>
                                                    <td className="p-4 text-slate-400">{new Date(sub.submittedAt).toLocaleString()}</td>
                                                    <td className="p-4 text-white font-semibold">
                                                        {sub.score} / {exam.totalMarks}
                                                    </td>
                                                    <td className="p-4">
                                                        <div className="space-y-1">
                                                            <span className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider ${
                                                                exam.passingCriteriaType === "none"
                                                                ? "bg-indigo-500/10 text-indigo-400 border border-indigo-500/20"
                                                                : passed
                                                                ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                                                                : "bg-rose-500/10 text-rose-400 border border-rose-500/20"
                                                            }`}>
                                                                {passingStatusLabel}
                                                            </span>
                                                            {sub.reason && (
                                                                <span className="block text-[8px] text-slate-500 leading-none">
                                                                    {sub.reason}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </td>
                                                    <td className="p-4 text-right">
                                                        <button
                                                            onClick={() => navigate(`/student/result/${sub._id}`)}
                                                            className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-750 text-indigo-400 inline-flex items-center justify-center border border-white/5 transition-all"
                                                            title="View Graded Responses"
                                                        >
                                                            <MdOutlineOpenInNew className="text-sm" />
                                                        </button>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                )}

                {activeTab === "violations" && (
                    <div className="glass-card rounded-xl border border-white/5 overflow-hidden">
                        {violations.length === 0 ? (
                            <div className="p-12 text-center text-slate-400">
                                <MdOutlineReportProblem className="text-3xl text-slate-650 mx-auto mb-2" />
                                <p className="text-xs text-slate-500">No security violations recorded for this exam. Excellent integrity!</p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse text-xs">
                                    <thead>
                                        <tr className="bg-slate-900/40 text-slate-400 border-b border-white/5">
                                            <th className="p-4 font-semibold">Student Name</th>
                                            <th className="p-4 font-semibold">Roll Number</th>
                                            <th className="p-4 font-semibold">Violation Type</th>
                                            <th className="p-4 font-semibold">Alert Message</th>
                                            <th className="p-4 font-semibold">Severity</th>
                                            <th className="p-4 font-semibold">Timestamp</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-white/5">
                                        {violations.map((v) => (
                                            <tr key={v._id} className="hover:bg-white/5 transition-all">
                                                <td className="p-4">
                                                    <div>
                                                        <span className="font-semibold text-white">{v.student?.name}</span>
                                                        <span className="block text-[10px] text-slate-500 mt-0.5">{v.student?.email}</span>
                                                    </div>
                                                </td>
                                                <td className="p-4 text-slate-300 font-semibold">{v.student?.rollNumber || "N/A"}</td>
                                                <td className="p-4">
                                                    <span className="px-2 py-0.5 rounded bg-slate-800 text-[10px] font-semibold text-white border border-white/10 capitalize">
                                                        {v.type}
                                                    </span>
                                                </td>
                                                <td className="p-4 text-slate-300">{v.message}</td>
                                                <td className="p-4">
                                                    <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider ${
                                                        v.severity === "high" 
                                                        ? "bg-red-500/10 text-red-400 border border-red-500/25" 
                                                        : v.severity === "medium"
                                                        ? "bg-amber-500/10 text-amber-400 border border-amber-500/25"
                                                        : "bg-blue-500/10 text-blue-400 border border-blue-500/25"
                                                    }`}>
                                                        {v.severity}
                                                    </span>
                                                </td>
                                                <td className="p-4 text-slate-400">{new Date(v.timestamp).toLocaleString()}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* Add/Edit Modal */}
            <QuestionModal
                isOpen={modalOpen}
                onClose={() => {
                    setModalOpen(false);
                    setSelectedQuestion(null);
                }}
                onSave={handleAddOrEditQuestion}
                initialData={selectedQuestion}
            />
        </div>
    );
};

export default ExamDetails;
