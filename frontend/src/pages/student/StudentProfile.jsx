import React, { useEffect, useState } from "react";
import { useAuth } from "../../store/AuthContext";
import { getStudentSubmissions } from "../../api/submissionApi";
import { 
    MdOutlineCalendarToday, MdOutlineMailOutline, MdOutlineBadge,
    MdOutlineAssignment, MdOutlineCheckCircleOutline, MdOutlinePercent, 
    MdOutlineSchool, MdOutlineStarBorder 
} from "react-icons/md";

const StudentProfile = () => {
    const { user } = useAuth();
    const [submissions, setSubmissions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        const fetchProfileData = async () => {
            if (!user) return;
            try {
                const subsData = await getStudentSubmissions(user._id || user.id);
                setSubmissions(subsData || []);
            } catch (err) {
                setError(err.response?.data?.message || "Failed to load academic statistics.");
            } finally {
                setLoading(false);
            }
        };

        fetchProfileData();
    }, [user]);

    if (loading) {
        return (
            <div className="space-y-6">
                <div className="h-8 w-48 bg-slate-800 rounded animate-pulse"></div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="h-48 bg-slate-800/50 rounded-xl border border-white/5 animate-pulse md:col-span-1"></div>
                    <div className="h-96 bg-slate-800/50 rounded-xl border border-white/5 animate-pulse md:col-span-2"></div>
                </div>
            </div>
        );
    }

    // Calculate statistics
    const totalExams = submissions.length;
    let passedCount = 0;
    let totalPercentSum = 0;
    let highestScorePercent = 0;
    let topExamTitle = "N/A";

    submissions.forEach(sub => {
        const totalMarks = sub.exam?.totalMarks || 0;
        const score = sub.score || 0;
        const percent = totalMarks > 0 ? (score / totalMarks) * 100 : 0;
        totalPercentSum += percent;

        let passed = false;
        if (sub.exam?.passingCriteriaType === "marks") {
            passed = score >= sub.exam.passingCriteriaValue;
        } else if (sub.exam?.passingCriteriaType === "percentage") {
            passed = percent >= sub.exam.passingCriteriaValue;
        } else {
            passed = true;
        }

        if (passed) passedCount++;

        if (percent > highestScorePercent) {
            highestScorePercent = percent;
            topExamTitle = sub.exam?.title || "Unknown Exam";
        }
    });

    const failedCount = totalExams - passedCount;
    const avgPercentage = totalExams > 0 ? Math.round(totalPercentSum / totalExams) : 0;
    const successRate = totalExams > 0 ? Math.round((passedCount / totalExams) * 100) : 0;

    return (
        <div className="space-y-8">
            <div>
                <h1 className="text-2xl font-bold text-white tracking-tight">My Profile</h1>
                <p className="text-xs text-slate-400 mt-1">Audit profile parameters and academic performance details</p>
            </div>

            {error && (
                <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-xs rounded-xl p-4">
                    {error}
                </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-start">
                {/* Profile Details Panel */}
                <div className="glass-card rounded-xl border border-white/5 p-6 space-y-6 md:col-span-1">
                    <div className="flex flex-col items-center text-center pb-4 border-b border-white/5">
                        <div className="w-16 h-16 rounded-full bg-indigo-600/20 border border-indigo-500/25 flex items-center justify-center font-black text-indigo-400 text-xl shadow-inner mb-3">
                            {user?.name?.substring(0, 2).toUpperCase()}
                        </div>
                        <h3 className="font-bold text-white text-sm">{user?.name}</h3>
                        <span className="text-[10px] text-indigo-400 font-semibold uppercase tracking-wider mt-1">{user?.role}</span>
                    </div>

                    <div className="space-y-4 text-xs text-slate-300">
                        <div className="flex items-center gap-3">
                            <MdOutlineMailOutline className="text-slate-500 text-lg" />
                            <div>
                                <span className="block text-[8px] uppercase font-semibold text-slate-500 tracking-wider">Email Address</span>
                                <span>{user?.email}</span>
                            </div>
                        </div>

                        {user?.rollNumber && (
                            <div className="flex items-center gap-3">
                                <MdOutlineBadge className="text-slate-500 text-lg" />
                                <div>
                                    <span className="block text-[8px] uppercase font-semibold text-slate-500 tracking-wider">Roll Number</span>
                                    <span className="font-mono text-indigo-400 font-semibold">{user?.rollNumber}</span>
                                </div>
                            </div>
                        )}

                        <div className="flex items-center gap-3">
                            <MdOutlineCalendarToday className="text-slate-500 text-lg" />
                            <div>
                                <span className="block text-[8px] uppercase font-semibold text-slate-500 tracking-wider">Account Created</span>
                                <span>{new Date(user?.createdAt).toLocaleDateString()}</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Academic Performance Panel */}
                <div className="glass-card rounded-xl border border-white/5 p-6 space-y-6 md:col-span-2">
                    <div className="border-b border-white/5 pb-4">
                        <h3 className="font-bold text-white text-sm">Academic Performance Summary</h3>
                        <p className="text-[10px] text-slate-400 mt-0.5">Consolidated metrics and statistics from your examination history</p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {/* Exams Attempted */}
                        <div className="bg-slate-900/30 border border-white/5 p-4 rounded-xl flex items-center justify-between">
                            <div className="space-y-1">
                                <span className="block text-[8px] uppercase font-semibold text-slate-500 tracking-wider">Exams Attempted</span>
                                <span className="text-xl font-extrabold text-white">{totalExams}</span>
                            </div>
                            <div className="w-10 h-10 rounded-lg bg-indigo-500/10 border border-indigo-500/10 flex items-center justify-center text-indigo-400">
                                <MdOutlineAssignment className="text-xl" />
                            </div>
                        </div>

                        {/* Passing Ratio */}
                        <div className="bg-slate-900/30 border border-white/5 p-4 rounded-xl flex items-center justify-between">
                            <div className="space-y-1">
                                <span className="block text-[8px] uppercase font-semibold text-slate-500 tracking-wider">Pass / Fail status</span>
                                <span className="text-xl font-extrabold text-white">
                                    {passedCount} <span className="text-xs font-normal text-slate-500">passed</span>
                                    {" / "}
                                    {failedCount} <span className="text-xs font-normal text-slate-500">failed</span>
                                </span>
                            </div>
                            <div className="w-10 h-10 rounded-lg bg-emerald-500/10 border border-emerald-500/10 flex items-center justify-center text-emerald-400">
                                <MdOutlineCheckCircleOutline className="text-xl" />
                            </div>
                        </div>

                        {/* Success Rate */}
                        <div className="bg-slate-900/30 border border-white/5 p-4 rounded-xl flex items-center justify-between">
                            <div className="space-y-1">
                                <span className="block text-[8px] uppercase font-semibold text-slate-500 tracking-wider">Success Rate</span>
                                <span className="text-xl font-extrabold text-white">{successRate}%</span>
                            </div>
                            <div className="w-10 h-10 rounded-lg bg-emerald-500/10 border border-emerald-500/10 flex items-center justify-center text-emerald-400">
                                <MdOutlineSchool className="text-xl" />
                            </div>
                        </div>

                        {/* Average Score */}
                        <div className="bg-slate-900/30 border border-white/5 p-4 rounded-xl flex items-center justify-between">
                            <div className="space-y-1">
                                <span className="block text-[8px] uppercase font-semibold text-slate-500 tracking-wider">Average Score</span>
                                <span className="text-xl font-extrabold text-white">{avgPercentage}%</span>
                            </div>
                            <div className="w-10 h-10 rounded-lg bg-indigo-500/10 border border-indigo-500/10 flex items-center justify-center text-indigo-400">
                                <MdOutlinePercent className="text-xl" />
                            </div>
                        </div>
                    </div>

                    {/* Top Performing Exam */}
                    <div className="bg-slate-900/20 border border-white/5 p-5 rounded-xl flex flex-col sm:flex-row items-center justify-between gap-4">
                        <div className="space-y-1 text-center sm:text-left">
                            <span className="block text-[8px] uppercase font-semibold text-indigo-400 tracking-wider">Top Performing Assessment</span>
                            <h4 className="font-bold text-white text-xs">{topExamTitle}</h4>
                        </div>
                        {totalExams > 0 && highestScorePercent > 0 ? (
                            <div className="flex items-center gap-2.5 bg-amber-500/15 border border-amber-500/25 px-3 py-1.5 rounded-lg text-amber-400 text-[10px] font-bold">
                                <MdOutlineStarBorder className="text-base animate-pulse" />
                                <span>High Score: {Math.round(highestScorePercent)}%</span>
                            </div>
                        ) : (
                            <div className="text-[10px] text-slate-500">No score history yet</div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default StudentProfile;
