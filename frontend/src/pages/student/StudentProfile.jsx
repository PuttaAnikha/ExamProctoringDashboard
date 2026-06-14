import React, { useEffect, useState } from "react";
import { useAuth } from "../../store/AuthContext";
import { getStudentViolations } from "../../api/proctorApi";
import { MdOutlinePerson, MdOutlineReportProblem, MdOutlineCalendarToday, MdOutlineMailOutline, MdOutlineBadge } from "react-icons/md";

const StudentProfile = () => {
    const { user } = useAuth();
    const [violations, setViolations] = useState([]);
    const [violationCount, setViolationCount] = useState(0);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        const fetchProfileData = async () => {
            if (!user) return;
            try {
                const data = await getStudentViolations(user._id || user.id);
                setViolations(data.violations || []);
                setViolationCount(data.violationCount || 0);
            } catch (err) {
                setError(err.response?.data?.message || "Failed to load proctor warnings.");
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

    return (
        <div className="space-y-8">
            <div>
                <h1 className="text-2xl font-bold text-white tracking-tight">My Profile</h1>
                <p className="text-xs text-slate-400 mt-1">Audit profile parameters and security monitoring details</p>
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

                {/* Warnings Log Panel */}
                <div className="glass-card rounded-xl border border-white/5 p-6 space-y-4 md:col-span-2">
                    <div className="flex items-center justify-between border-b border-white/5 pb-4">
                        <div>
                            <h3 className="font-bold text-white text-sm">Proctor Security Warnings Log</h3>
                            <p className="text-[10px] text-slate-400 mt-0.5">Automated violations logged during testing sessions</p>
                        </div>
                        <div className="bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs px-3 py-1.5 rounded-xl font-bold flex items-center gap-1">
                            <MdOutlineReportProblem /> {violationCount} warnings
                        </div>
                    </div>

                    {violations.length === 0 ? (
                        <div className="py-12 text-center text-slate-500 text-xs">
                            No violations recorded. Your integrity score is excellent!
                        </div>
                    ) : (
                        <div className="space-y-3.5 max-h-[500px] overflow-y-auto pr-2">
                            {violations.map((v) => (
                                <div key={v._id} className="bg-slate-900/30 border border-white/5 rounded-xl p-4 flex items-start justify-between gap-4">
                                    <div className="space-y-2">
                                        <div className="flex items-center gap-2">
                                            <span className="px-2 py-0.5 rounded bg-slate-800 text-[9px] font-bold text-white border border-white/10 uppercase">
                                                {v.type}
                                            </span>
                                            <span className="text-[9px] text-slate-500">
                                                {new Date(v.timestamp).toLocaleString()}
                                            </span>
                                        </div>
                                        <p className="text-xs text-slate-300 font-medium leading-relaxed">{v.message}</p>
                                        <div className="text-[9px] text-slate-500">
                                            Exam: <strong className="text-slate-400">{v.exam?.title || "System Exam"}</strong>
                                        </div>
                                    </div>

                                    <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider ${
                                        v.severity === "high" 
                                        ? "bg-red-500/10 text-red-400 border border-red-500/25" 
                                        : v.severity === "medium"
                                        ? "bg-amber-500/10 text-amber-400 border border-amber-500/25"
                                        : "bg-blue-500/10 text-blue-400 border border-blue-500/25"
                                    }`}>
                                        {v.severity}
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default StudentProfile;
