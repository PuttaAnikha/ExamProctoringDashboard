import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getAllExams } from "../../api/examApi";
import { checkExamSubmission } from "../../api/submissionApi";
import { MdOutlineAssignment, MdOutlineSchedule, MdOutlineTimer, MdOutlinePlayCircleFilled, MdOutlineCheckCircle } from "react-icons/md";

const AvailableExams = () => {
    const navigate = useNavigate();
    const [exams, setExams] = useState([]);
    const [submissionStatuses, setSubmissionStatuses] = useState({});
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        const fetchExams = async () => {
            try {
                const examsList = await getAllExams();
                setExams(examsList);

                // Fetch submission status for each exam
                const statusMap = {};
                await Promise.all(
                    examsList.map(async (exam) => {
                        try {
                            const status = await checkExamSubmission(exam._id);
                            statusMap[exam._id] = status;
                        } catch (err) {
                            statusMap[exam._id] = { submitted: false };
                        }
                    })
                );
                setSubmissionStatuses(statusMap);
            } catch (err) {
                setError(err.response?.data?.message || "Failed to load active exams.");
            } finally {
                setLoading(false);
            }
        };

        fetchExams();
    }, []);

    if (loading) {
        return (
            <div className="space-y-6">
                <div className="h-8 w-48 bg-slate-800 rounded animate-pulse"></div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {[1, 2, 3].map(i => (
                        <div key={i} className="h-56 bg-slate-800/50 rounded-xl border border-white/5 animate-pulse"></div>
                    ))}
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-8">
            <div>
                <h1 className="text-2xl font-bold text-white tracking-tight">Active Examinations</h1>
                <p className="text-xs text-slate-400 mt-1">Review guidelines and launch secure examination interfaces</p>
            </div>

            {error && (
                <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-xs rounded-xl p-4">
                    {error}
                </div>
            )}

            {exams.length === 0 ? (
                <div className="glass-card rounded-xl border border-white/5 p-12 text-center text-slate-400">
                    <MdOutlineAssignment className="text-4xl text-slate-650 mx-auto mb-3" />
                    <h4 className="font-semibold text-white text-sm mb-1">No Active Exams</h4>
                    <p className="text-xs text-slate-500">There are currently no active exams scheduled for your portal.</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {exams.map((exam) => {
                        const subStatus = submissionStatuses[exam._id] || { submitted: false };
                        const hasSubmitted = subStatus.submitted;
                        const isEnded = new Date(exam.endTime) < new Date();

                        return (
                            <div key={exam._id} className="glass-card rounded-xl border border-white/5 p-6 flex flex-col justify-between space-y-4 hover:border-white/10 transition-all">
                                <div className="space-y-3">
                                    <div className="flex items-start justify-between">
                                        <h3 className="font-bold text-white text-sm leading-snug">{exam.title}</h3>
                                        {hasSubmitted ? (
                                            <span className="flex items-center gap-1 text-emerald-400 text-[10px] font-bold uppercase bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full">
                                                <MdOutlineCheckCircle /> Submitted
                                            </span>
                                        ) : isEnded ? (
                                            <span className="text-rose-400 text-[10px] font-bold uppercase bg-rose-500/10 border border-rose-500/20 px-2 py-0.5 rounded-full">
                                                Expired
                                            </span>
                                        ) : (
                                            <span className="text-indigo-400 text-[10px] font-bold uppercase bg-indigo-500/10 border border-indigo-500/20 px-2 py-0.5 rounded-full">
                                                Available
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-[11px] text-slate-400 line-clamp-2 h-8">
                                        {exam.description || "No specific instructions provided."}
                                    </p>

                                    <div className="space-y-2 pt-2 border-t border-white/5 text-[10px] text-slate-400">
                                        <div className="flex items-center gap-2">
                                            <MdOutlineTimer className="text-indigo-400 text-sm" />
                                            <span>Duration: <strong>{exam.duration} Minutes</strong></span>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <MdOutlineSchedule className="text-indigo-400 text-sm" />
                                            <span>Deadline: {new Date(exam.endTime).toLocaleString()}</span>
                                        </div>
                                    </div>
                                </div>

                                <div className="pt-2">
                                    {hasSubmitted ? (
                                        <button
                                            onClick={() => navigate(`/student/result/${subStatus.submissionId}`)}
                                            className="w-full flex items-center justify-center gap-1.5 bg-slate-800 hover:bg-slate-750 text-indigo-400 border border-white/5 font-bold py-2.5 px-4 rounded-xl text-xs transition-all"
                                        >
                                            View Performance Sheet
                                        </button>
                                    ) : isEnded ? (
                                        <button
                                            disabled
                                            className="w-full bg-slate-900 border border-white/5 text-slate-500 font-bold py-2.5 px-4 rounded-xl text-xs cursor-not-allowed"
                                        >
                                            Deadline Expired
                                        </button>
                                    ) : (
                                        <button
                                            onClick={() => navigate(`/student/instructions/${exam._id}`)}
                                            className="w-full flex items-center justify-center gap-1.5 bg-indigo-650 hover:bg-indigo-700 text-white font-bold py-2.5 px-4 rounded-xl text-xs transition-all shadow-md shadow-indigo-650/15"
                                        >
                                            <MdOutlinePlayCircleFilled className="text-base" />
                                            Start Secure Exam
                                        </button>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
};

export default AvailableExams;
