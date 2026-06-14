import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../store/AuthContext";
import { getDashboardMetrics } from "../../api/proctorApi";
import { getAllExams, deleteExam } from "../../api/examApi";
import { 
    MdOutlineAssignment, MdOutlinePeople, MdOutlineCheckCircleOutline, 
    MdOutlineReportProblem, MdOutlinePostAdd, MdOutlineVisibility, 
    MdOutlineEdit, MdOutlineDeleteOutline 
} from "react-icons/md";

const AdminDashboard = () => {
    const navigate = useNavigate();
    const { user } = useAuth();
    const [metrics, setMetrics] = useState({
        totalStudents: 0,
        totalExams: 0,
        totalSubmissions: 0,
        totalViolations: 0
    });
    const [exams, setExams] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const fetchDashboardData = async () => {
        try {
            setError("");
            const [metricsData, examsData] = await Promise.all([
                getDashboardMetrics(),
                getAllExams()
            ]);
            setMetrics(metricsData);
            setExams(examsData);
        } catch (err) {
            setError(err.response?.data?.message || "Failed to load dashboard statistics.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchDashboardData();
    }, []);

    const handleDeleteExam = async (examId, title) => {
        if (window.confirm(`Are you sure you want to permanently delete the exam "${title}"?`)) {
            try {
                await deleteExam(examId);
                // Refresh data
                fetchDashboardData();
            } catch (err) {
                alert(err.response?.data?.message || "Failed to delete exam.");
            }
        }
    };

    if (loading) {
        return (
            <div className="space-y-6">
                <div className="h-8 w-48 bg-slate-800 rounded animate-pulse"></div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                    {[1, 2, 3, 4].map(i => (
                        <div key={i} className="h-32 bg-slate-800/50 rounded-xl border border-white/5 animate-pulse"></div>
                    ))}
                </div>
                <div className="h-96 bg-slate-800/50 rounded-xl border border-white/5 animate-pulse"></div>
            </div>
        );
    }

    const cards = [
        {
            title: "Total Students",
            value: metrics.totalStudents,
            icon: <MdOutlinePeople className="text-indigo-400 text-3xl" />,
            bgColor: "bg-indigo-500/10 border-indigo-500/10"
        },
        {
            title: "Total Exams",
            value: metrics.totalExams,
            icon: <MdOutlineAssignment className="text-sky-400 text-3xl" />,
            bgColor: "bg-sky-500/10 border-sky-500/10"
        },
        {
            title: "Total Submissions",
            value: metrics.totalSubmissions,
            icon: <MdOutlineCheckCircleOutline className="text-emerald-400 text-3xl" />,
            bgColor: "bg-emerald-500/10 border-emerald-500/10"
        },
        {
            title: "Violations Logged",
            value: metrics.totalViolations,
            icon: <MdOutlineReportProblem className="text-rose-400 text-3xl" />,
            bgColor: "bg-rose-500/10 border-rose-500/10"
        }
    ];

    return (
        <div className="space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-white tracking-tight">Overview Dashboard</h1>
                    <p className="text-xs text-slate-400 mt-1">Real-time status of proctoring and exam parameters</p>
                </div>
                {user?.role === "admin" && (
                    <Link
                        to="/admin/create-exam"
                        className="flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2.5 px-4 rounded-xl text-xs transition-all shadow-md shadow-indigo-600/15"
                    >
                        <MdOutlinePostAdd className="text-base" />
                        Create New Exam
                    </Link>
                )}
            </div>

            {error && (
                <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-xs rounded-xl p-4">
                    {error}
                </div>
            )}

            {/* Metrics cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {cards.map((c, i) => (
                    <div key={i} className={`p-6 rounded-xl border glass-card flex items-center justify-between`}>
                        <div className="space-y-1">
                            <span className="text-[10px] uppercase font-semibold text-slate-400 tracking-wider">{c.title}</span>
                            <h3 className="text-2xl font-extrabold text-white">{c.value}</h3>
                        </div>
                        <div className={`w-12 h-12 rounded-xl flex items-center justify-center border ${c.bgColor}`}>
                            {c.icon}
                        </div>
                    </div>
                ))}
            </div>

            {/* Exams list */}
            <div className="glass-card rounded-xl border border-white/5 overflow-hidden">
                <div className="p-6 border-b border-white/5 flex items-center justify-between">
                    <div>
                        <h3 className="font-bold text-white text-sm">Configured Examinations</h3>
                        <p className="text-[10px] text-slate-400 mt-0.5">List of active and upcoming test periods</p>
                    </div>
                </div>

                {exams.length === 0 ? (
                    <div className="p-12 text-center text-slate-400">
                        <MdOutlineAssignment className="text-4xl text-slate-600 mx-auto mb-3" />
                        <h4 className="font-semibold text-white text-sm mb-1">No Exams Configured</h4>
                        <p className="text-xs text-slate-500">Create an exam to register students and questions.</p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                            <thead>
                                <tr className="bg-slate-900/40 text-slate-400 border-b border-white/5">
                                    <th className="p-4 font-semibold">Exam Title</th>
                                    <th className="p-4 font-semibold">Created By</th>
                                    <th className="p-4 font-semibold">Start / End Time</th>
                                    <th className="p-4 font-semibold">Allowed Violations</th>
                                    <th className="p-4 font-semibold">Status</th>
                                    <th className="p-4 font-semibold text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-white/5">
                                {exams.map((exam) => (
                                    <tr key={exam._id} className="hover:bg-white/5 transition-all">
                                        <td className="p-4 font-semibold text-white">
                                            <div>
                                                <span>{exam.title}</span>
                                                <span className="block text-[10px] font-normal text-slate-500 mt-0.5 max-w-xs truncate">
                                                    {exam.description || "No description provided."}
                                                </span>
                                            </div>
                                        </td>
                                        <td className="p-4 text-slate-300">
                                            {exam.createdBy?.name || "System"}
                                        </td>
                                        <td className="p-4 text-slate-400 space-y-0.5">
                                            <div className="text-[10px] text-slate-300">
                                                Start: {new Date(exam.startTime).toLocaleString()}
                                            </div>
                                            <div className="text-[10px] text-slate-500">
                                                End: {new Date(exam.endTime).toLocaleString()}
                                            </div>
                                        </td>
                                        <td className="p-4 text-slate-300 font-semibold text-center sm:text-left">
                                            {exam.allowedViolations}
                                        </td>
                                        <td className="p-4">
                                            <span className={`px-2.5 py-1 rounded-full text-[9px] font-extrabold uppercase tracking-wider ${
                                                exam.isActive 
                                                ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" 
                                                : "bg-slate-800 text-slate-400 border border-slate-700/50"
                                            }`}>
                                                {exam.isActive ? "Active" : "Inactive"}
                                            </span>
                                        </td>
                                        <td className="p-4 text-right">
                                            <div className="inline-flex gap-2">
                                                <button
                                                    onClick={() => navigate(`/admin/exam/${exam._id}`)}
                                                    className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-750 text-sky-400 flex items-center justify-center border border-white/5 transition-all"
                                                    title="View Details"
                                                >
                                                    <MdOutlineVisibility className="text-base" />
                                                </button>
                                                {user?.role === "admin" && (
                                                    <>
                                                        <button
                                                            onClick={() => navigate(`/admin/edit-exam/${exam._id}`)}
                                                            className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-750 text-indigo-400 flex items-center justify-center border border-white/5 transition-all"
                                                            title="Edit Exam"
                                                        >
                                                            <MdOutlineEdit className="text-base" />
                                                        </button>
                                                        <button
                                                            onClick={() => handleDeleteExam(exam._id, exam.title)}
                                                            className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-red-500/10 text-red-400 flex items-center justify-center border border-white/5 transition-all"
                                                            title="Delete Exam"
                                                        >
                                                            <MdOutlineDeleteOutline className="text-base" />
                                                        </button>
                                                    </>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
};

export default AdminDashboard;
