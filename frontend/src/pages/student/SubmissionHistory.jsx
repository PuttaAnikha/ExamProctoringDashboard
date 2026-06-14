import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../store/AuthContext";
import { getStudentSubmissions } from "../../api/submissionApi";
import { getStudentViolations } from "../../api/proctorApi";
import { MdOutlineHistory, MdOutlineVisibility } from "react-icons/md";

const SubmissionHistory = () => {
    const { user } = useAuth();
    const navigate = useNavigate();
    const [submissions, setSubmissions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        const fetchHistory = async () => {
            if (!user) return;
            try {
                const [subsData, violsData] = await Promise.all([
                    getStudentSubmissions(user._id || user.id),
                    getStudentViolations(user._id || user.id)
                ]);

                // Map violations to examId for quick lookup
                const violationCounts = {};
                if (violsData && Array.isArray(violsData.violations)) {
                    violsData.violations.forEach(v => {
                        const examId = v.exam?._id || v.exam;
                        if (examId) {
                            const idStr = examId.toString();
                            violationCounts[idStr] = (violationCounts[idStr] || 0) + 1;
                        }
                    });
                }

                // Map violation count to submissions
                const mappedSubs = subsData.map(sub => ({
                    ...sub,
                    violationCount: violationCounts[sub.exam?._id?.toString()] || 0
                }));

                setSubmissions(mappedSubs);
            } catch (err) {
                setError(err.response?.data?.message || "Failed to load submission history.");
            } finally {
                setLoading(false);
            }
        };

        fetchHistory();
    }, [user]);

    if (loading) {
        return (
            <div className="space-y-6">
                <div className="h-8 w-48 bg-slate-800 rounded animate-pulse"></div>
                <div className="h-96 bg-slate-800/50 rounded-xl border border-white/5 animate-pulse"></div>
            </div>
        );
    }

    return (
        <div className="space-y-8">
            <div>
                <h1 className="text-2xl font-bold text-white tracking-tight">Recent Results</h1>
                <p className="text-xs text-slate-400 mt-1">Audit log of your completed and submitted proctored examinations</p>
            </div>

            {error && (
                <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-xs rounded-xl p-4">
                    {error}
                </div>
            )}

            <div className="glass-card rounded-xl border border-white/5 overflow-hidden">
                {submissions.length === 0 ? (
                    <div className="p-12 text-center text-slate-400">
                        <MdOutlineHistory className="text-4xl text-slate-650 mx-auto mb-3" />
                        <h4 className="font-semibold text-white text-sm mb-1">No Submissions Found</h4>
                        <p className="text-xs text-slate-500">You have not completed or submitted any exams yet.</p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                            <thead>
                                <tr className="bg-slate-900/40 text-slate-400 border-b border-white/5">
                                    <th className="p-4 font-semibold">Exam Title</th>
                                    <th className="p-4 font-semibold">Score / Total</th>
                                    <th className="p-4 font-semibold">Percentage</th>
                                    <th className="p-4 font-semibold">Pass / Fail</th>
                                    <th className="p-4 font-semibold">Submission Date</th>
                                    <th className="p-4 font-semibold">Violation Count</th>
                                    <th className="p-4 font-semibold text-right">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-white/5">
                                {submissions.map((sub) => {
                                    const totalMarks = sub.exam?.totalMarks || 0;
                                    const score = sub.score || 0;
                                    const percent = totalMarks > 0 ? Math.round((score / totalMarks) * 100) : 0;
                                    
                                    let passed = false;
                                    let passingStatusLabel = "Completed";

                                    if (sub.exam?.passingCriteriaType === "marks") {
                                        passed = score >= sub.exam.passingCriteriaValue;
                                        passingStatusLabel = passed ? "Pass" : "Fail";
                                    } else if (sub.exam?.passingCriteriaType === "percentage") {
                                        passed = percent >= sub.exam.passingCriteriaValue;
                                        passingStatusLabel = passed ? "Pass" : "Fail";
                                    } else {
                                        passed = true;
                                        passingStatusLabel = "Pass";
                                    }

                                    return (
                                        <tr key={sub._id} className="hover:bg-white/5 transition-all">
                                            <td className="p-4 font-semibold text-white">
                                                {sub.exam?.title || "Unknown Exam"}
                                                {sub.reason && (
                                                    <span className="block text-[8px] text-rose-400 font-medium mt-0.5">
                                                        Telemetry: {sub.reason}
                                                    </span>
                                                )}
                                            </td>
                                            <td className="p-4 text-slate-350 font-semibold font-mono">
                                                {score} / {totalMarks}
                                            </td>
                                            <td className="p-4 text-slate-350 font-semibold font-mono">
                                                {percent}%
                                            </td>
                                            <td className="p-4">
                                                <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-extrabold uppercase tracking-wider ${
                                                    sub.exam?.passingCriteriaType === "none"
                                                    ? "bg-indigo-500/10 text-indigo-400 border border-indigo-500/20"
                                                    : passed
                                                    ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                                                    : "bg-rose-500/10 text-rose-400 border border-rose-500/20"
                                                }`}>
                                                    {passingStatusLabel}
                                                </span>
                                            </td>
                                            <td className="p-4 text-slate-400 font-mono">
                                                {new Date(sub.submittedAt).toLocaleString()}
                                            </td>
                                            <td className="p-4 text-slate-350 font-mono">
                                                <span className={`px-2 py-0.5 rounded font-bold ${
                                                    sub.violationCount > (sub.exam?.allowedViolations || 3)
                                                        ? "bg-red-500/15 text-red-400"
                                                        : sub.violationCount > 0
                                                        ? "bg-amber-500/15 text-amber-400"
                                                        : "bg-emerald-500/15 text-emerald-400"
                                                }`}>
                                                    {sub.violationCount} strikes
                                                </span>
                                            </td>
                                            <td className="p-4 text-right">
                                                <button
                                                    onClick={() => navigate(`/student/result/${sub._id}`)}
                                                    className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-750 border border-white/5 text-indigo-400 inline-flex items-center justify-center transition-all"
                                                    title="View Detailed Report"
                                                >
                                                    <MdOutlineVisibility className="text-base" />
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
        </div>
    );
};

export default SubmissionHistory;
