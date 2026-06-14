import React from "react";
import { useParams, useNavigate } from "react-router-dom";
import { MdOutlineCheckCircle, MdOutlineVisibility, MdOutlineDashboard } from "react-icons/md";

const SubmissionSuccess = () => {
    const { submissionId } = useParams();
    const navigate = useNavigate();

    return (
        <div className="max-w-md mx-auto py-12 px-4">
            <div className="glass-card rounded-2xl border border-white/5 p-8 text-center space-y-6 shadow-2xl relative overflow-hidden">
                {/* Background soft glow */}
                <div className="absolute -top-12 -left-12 w-24 h-24 rounded-full bg-emerald-500/10 blur-xl pointer-events-none"></div>
                <div className="absolute -bottom-12 -right-12 w-24 h-24 rounded-full bg-indigo-500/10 blur-xl pointer-events-none"></div>

                {/* Animated check circle */}
                <div className="w-20 h-20 rounded-full bg-emerald-500/10 border-2 border-emerald-500/30 flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/5">
                    <MdOutlineCheckCircle className="text-4xl text-emerald-400 animate-pulse" />
                </div>

                <div className="space-y-2">
                    <h2 className="text-xl font-extrabold text-white tracking-tight">Exam Submitted Successfully</h2>
                    <p className="text-xs text-slate-400 leading-relaxed max-w-xs mx-auto">
                        Thank you for completing the assessment. Your responses have been securely uploaded, evaluated, and finalized.
                    </p>
                </div>

                <div className="bg-slate-900/40 border border-white/5 rounded-xl p-4 text-xs text-slate-300 leading-normal text-left">
                    <div className="flex justify-between items-center py-1 border-b border-white/5">
                        <span className="text-slate-500">Submission Code:</span>
                        <span className="font-mono font-bold text-slate-200 truncate max-w-[120px]">{submissionId}</span>
                    </div>
                    <div className="flex justify-between items-center py-1">
                        <span className="text-slate-500">Status:</span>
                        <span className="font-bold text-emerald-400">✓ Evaluated & Saved</span>
                    </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 pt-2">
                    <button
                        onClick={() => navigate("/student")}
                        className="flex-1 flex items-center justify-center gap-1.5 py-2.5 bg-slate-800 hover:bg-slate-750 border border-white/5 text-slate-300 rounded-xl text-xs font-bold transition-all"
                    >
                        <MdOutlineDashboard className="text-base" />
                        Dashboard
                    </button>
                    <button
                        onClick={() => navigate(`/student/result/${submissionId}`)}
                        className="flex-1 flex items-center justify-center gap-1.5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold rounded-xl text-xs transition-all shadow-lg shadow-indigo-600/15 border border-indigo-500"
                    >
                        <MdOutlineVisibility className="text-base" />
                        View Results
                    </button>
                </div>
            </div>
        </div>
    );
};

export default SubmissionSuccess;
