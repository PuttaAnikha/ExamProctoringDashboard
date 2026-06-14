import React, { useEffect, useState } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { getStudentViolations } from "../../api/proctorApi";
import { 
    MdOutlineArrowBack, MdOutlinePerson, MdOutlineReportProblem, 
    MdOutlineEmail, MdOutlineBadge, MdOutlineCalendarToday 
} from "react-icons/md";

const StudentDetailView = () => {
    const { studentId } = useParams();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const examId = searchParams.get("examId") || "";

    const [student, setStudent] = useState(null);
    const [violations, setViolations] = useState([]);
    const [violationCount, setViolationCount] = useState(0);
    const [allowedViolations, setAllowedViolations] = useState(3);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        const fetchStudentAudit = async () => {
            try {
                const data = await getStudentViolations(studentId, examId);
                setViolations(data.violations || []);
                setViolationCount(data.violationCount || 0);
                if (data.allowedViolations !== undefined) {
                    setAllowedViolations(data.allowedViolations);
                }
                
                // Get student profile info from the first violation if available
                if (data.violations && data.violations.length > 0) {
                    setStudent(data.violations[0].student);
                }
            } catch (err) {
                setError(err.response?.data?.message || "Failed to load candidate proctoring audit.");
            } finally {
                setLoading(false);
            }
        };

        fetchStudentAudit();
    }, [studentId, examId]);

    if (loading) {
        return (
            <div className="max-w-3xl mx-auto space-y-6">
                <div className="h-8 w-48 bg-slate-800 rounded animate-pulse"></div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="h-48 bg-slate-800/50 rounded-xl border border-white/5 animate-pulse md:col-span-1"></div>
                    <div className="h-96 bg-slate-800/50 rounded-xl border border-white/5 animate-pulse md:col-span-2"></div>
                </div>
            </div>
        );
    }

    return (
        <div className="max-w-3xl mx-auto space-y-6">
            {/* Header */}
            <div className="flex items-center gap-3">
                <button
                    onClick={() => navigate(-1)}
                    className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-750 text-slate-300 flex items-center justify-center border border-white/5 transition-all"
                >
                    <MdOutlineArrowBack className="text-lg" />
                </button>
                <div>
                    <h1 className="text-xl font-bold text-white tracking-tight">Candidate Security Audit</h1>
                    <p className="text-[10px] text-slate-400">Review logged violations timeline and exam status</p>
                </div>
            </div>

            {error && (
                <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-xs rounded-xl p-4">
                    {error}
                </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-start">
                
                {/* Candidate Info Sidebar */}
                <div className="glass-card rounded-xl border border-white/5 p-6 space-y-5 md:col-span-1">
                    <div className="text-center pb-4 border-b border-white/5 flex flex-col items-center">
                        <div className="w-14 h-14 rounded-full bg-indigo-600/20 border border-indigo-500/25 flex items-center justify-center font-bold text-indigo-400 text-base mb-3 shadow-inner">
                            {student?.name?.substring(0, 2).toUpperCase() || "ST"}
                        </div>
                        <h3 className="font-bold text-white text-xs leading-none">{student?.name || "Student Info"}</h3>
                        <span className="text-[9px] text-slate-500 mt-1.5 font-mono uppercase">{student?.rollNumber || "N/A"}</span>
                    </div>

                    <div className="space-y-3.5 text-[11px] text-slate-300">
                        <div className="flex items-center gap-2.5">
                            <MdOutlineEmail className="text-slate-500 text-base" />
                            <div className="overflow-hidden">
                                <span className="block text-[8px] uppercase font-semibold text-slate-500">Email Address</span>
                                <span className="truncate block">{student?.email || "N/A"}</span>
                            </div>
                        </div>

                        <div className="flex items-center gap-2.5">
                            <MdOutlineBadge className="text-slate-500 text-base" />
                            <div>
                                <span className="block text-[8px] uppercase font-semibold text-slate-500">Roll ID</span>
                                <span className="font-mono text-indigo-400 font-semibold">{student?.rollNumber || "N/A"}</span>
                            </div>
                        </div>

                        <div className="flex items-center gap-2.5 pt-3 border-t border-white/5 text-rose-400 font-bold">
                            <MdOutlineReportProblem className="text-lg" />
                            <div>
                                <span className="block text-[8px] uppercase font-semibold text-slate-500">Security Warning Count</span>
                                <span>{violationCount} warnings logged</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Warnings Timeline */}
                <div className="glass-card rounded-xl border border-white/5 p-6 space-y-4 md:col-span-2">
                    <div>
                        <h3 className="font-bold text-white text-sm">Security Incident Timeline</h3>
                        <p className="text-[10px] text-slate-400">Detailed list of logged warnings and tab-focus losses</p>
                    </div>

                    {violations.length === 0 ? (
                        <div className="py-12 text-center text-slate-550 text-xs">
                            No violations recorded for this candidate.
                        </div>
                    ) : (
                        <div className="relative border-l border-white/5 pl-4 ml-2 space-y-6 pt-2">
                            {violations.map((v) => (
                                <div key={v._id} className="relative space-y-1">
                                    {/* Timeline node circle */}
                                    <span className={`absolute -left-[21px] top-1.5 w-2.5 h-2.5 rounded-full ring-4 ring-[#0b0f17] ${
                                        v.severity === "high" ? "bg-red-500" : v.severity === "medium" ? "bg-amber-500" : "bg-blue-500"
                                    }`} />

                                    <div className="flex items-center justify-between gap-4">
                                        <div className="flex items-center gap-2">
                                            <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-white/5 text-[9px] font-bold text-white uppercase">
                                                {v.type}
                                            </span>
                                            <span className="text-[9px] text-slate-500">
                                                {new Date(v.timestamp).toLocaleString()}
                                            </span>
                                        </div>
                                        <span className={`text-[8px] font-extrabold uppercase px-1.5 rounded-[3px] ${
                                            v.severity === "high" 
                                            ? "bg-red-500/10 text-red-400 border border-red-500/20" 
                                            : v.severity === "medium"
                                            ? "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                                            : "bg-blue-500/10 text-blue-400 border border-blue-500/20"
                                        }`}>
                                            {v.severity}
                                        </span>
                                    </div>
                                    <p className="text-xs text-slate-300 font-semibold leading-relaxed">{v.message}</p>
                                    <p className="text-[9px] text-slate-500">
                                        Exam Reference: <strong>{v.exam?.title || "System Exam"}</strong>
                                    </p>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

            </div>
        </div>
    );
};

export default StudentDetailView;
