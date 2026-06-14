import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { getExamById, updateExam } from "../../api/examApi";
import { MdOutlineArrowBack, MdOutlineSave } from "react-icons/md";

const EditExam = () => {
    const { examId } = useParams();
    const navigate = useNavigate();
    const [title, setTitle] = useState("");
    const [description, setDescription] = useState("");
    const [duration, setDuration] = useState(60);
    const [startTime, setStartTime] = useState("");
    const [endTime, setEndTime] = useState("");
    const [allowedViolations, setAllowedViolations] = useState(3);
    const [passingCriteriaType, setPassingCriteriaType] = useState("none");
    const [passingCriteriaValue, setPassingCriteriaValue] = useState(0);
    const [isActive, setIsActive] = useState(true);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);

    // Format date string from MongoDB to fit local datetime-local input
    const formatDateTimeLocal = (dateString) => {
        if (!dateString) return "";
        const date = new Date(dateString);
        const pad = (num) => String(num).padStart(2, "0");
        return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
    };

    useEffect(() => {
        const fetchExamData = async () => {
            try {
                const data = await getExamById(examId);
                setTitle(data.title);
                setDescription(data.description || "");
                setDuration(data.duration);
                setStartTime(formatDateTimeLocal(data.startTime));
                setEndTime(formatDateTimeLocal(data.endTime));
                setAllowedViolations(data.allowedViolations);
                setPassingCriteriaType(data.passingCriteriaType || "none");
                setPassingCriteriaValue(data.passingCriteriaValue || 0);
                setIsActive(data.isActive);
            } catch (err) {
                setError("Failed to load exam data.");
            } finally {
                setLoading(false);
            }
        };
        fetchExamData();
    }, [examId]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!title || !duration || !startTime || !endTime) {
            setError("Title, duration, startTime, and endTime are required.");
            return;
        }

        if (new Date(startTime) >= new Date(endTime)) {
            setError("End time must be after start time.");
            return;
        }

        setError("");
        setSubmitting(true);
        try {
            const payload = {
                title,
                description,
                duration: Number(duration),
                startTime,
                endTime,
                allowedViolations: Number(allowedViolations),
                passingCriteriaType,
                passingCriteriaValue: Number(passingCriteriaValue),
                isActive
            };
            await updateExam(examId, payload);
            navigate("/admin");
        } catch (err) {
            setError(err.response?.data?.message || "Failed to update exam.");
        } finally {
            setSubmitting(false);
        }
    };

    if (loading) {
        return (
            <div className="max-w-2xl mx-auto space-y-6">
                <div className="h-8 w-48 bg-slate-800 rounded animate-pulse"></div>
                <div className="h-96 bg-slate-800/50 rounded-xl border border-white/5 animate-pulse"></div>
            </div>
        );
    }

    return (
        <div className="max-w-2xl mx-auto space-y-6">
            <div className="flex items-center gap-3">
                <button
                    onClick={() => navigate("/admin")}
                    className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-750 text-slate-300 flex items-center justify-center border border-white/5 transition-all"
                >
                    <MdOutlineArrowBack className="text-lg" />
                </button>
                <div>
                    <h1 className="text-xl font-bold text-white tracking-tight">Modify Examination</h1>
                    <p className="text-[10px] text-slate-400">Edit times, timers, and maximum violation rules</p>
                </div>
            </div>

            {error && (
                <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-xs rounded-xl p-4">
                    {error}
                </div>
            )}

            <div className="glass-card rounded-xl border border-white/5 p-6 md:p-8">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <div>
                        <label className="block text-slate-300 text-xs font-semibold mb-2">Examination Title</label>
                        <input
                            type="text"
                            placeholder="e.g. Data Structures Midterm"
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            required
                            className="w-full px-4 py-2.5 bg-slate-900/60 border border-white/5 rounded-xl text-sm text-white focus:outline-none focus:border-indigo-500 transition-all"
                        />
                    </div>

                    <div>
                        <label className="block text-slate-300 text-xs font-semibold mb-2">Description / Syllabus Instructions</label>
                        <textarea
                            rows={3}
                            placeholder="Specify exam details or rules..."
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            className="w-full px-4 py-2.5 bg-slate-900/60 border border-white/5 rounded-xl text-sm text-white focus:outline-none focus:border-indigo-500 transition-all resize-none"
                        />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                            <label className="block text-slate-300 text-xs font-semibold mb-2">Duration (Minutes)</label>
                            <input
                                type="number"
                                min={1}
                                value={duration}
                                onChange={(e) => setDuration(e.target.value)}
                                required
                                className="w-full px-4 py-2.5 bg-slate-900/60 border border-white/5 rounded-xl text-sm text-white focus:outline-none focus:border-indigo-500 transition-all"
                            />
                        </div>

                        <div>
                            <label className="block text-slate-300 text-xs font-semibold mb-2">Allowed Violation Limit</label>
                            <input
                                type="number"
                                min={0}
                                value={allowedViolations}
                                onChange={(e) => setAllowedViolations(e.target.value)}
                                required
                                className="w-full px-4 py-2.5 bg-slate-900/60 border border-white/5 rounded-xl text-sm text-white focus:outline-none focus:border-indigo-500 transition-all"
                            />
                            <p className="text-[10px] text-slate-500 mt-1">Number of warning events allowed before auto-submitting the student's exam.</p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                            <label className="block text-slate-300 text-xs font-semibold mb-2">Passing Criteria Type</label>
                            <select
                                value={passingCriteriaType}
                                onChange={(e) => {
                                    setPassingCriteriaType(e.target.value);
                                    if (e.target.value === "none") setPassingCriteriaValue(0);
                                }}
                                className="w-full px-4 py-2.5 bg-slate-900/60 border border-white/5 rounded-xl text-sm text-white focus:outline-none focus:border-indigo-500 transition-all"
                            >
                                <option value="none">No Passing Criteria</option>
                                <option value="marks">Passing Marks</option>
                                <option value="percentage">Passing Percentage (%)</option>
                            </select>
                        </div>

                        {passingCriteriaType !== "none" && (
                            <div>
                                <label className="block text-slate-300 text-xs font-semibold mb-2">
                                    {passingCriteriaType === "marks" ? "Passing Marks Value" : "Passing Percentage Value (%)"}
                                </label>
                                <input
                                    type="number"
                                    min={0}
                                    value={passingCriteriaValue}
                                    onChange={(e) => setPassingCriteriaValue(e.target.value)}
                                    required={passingCriteriaType !== "none"}
                                    className="w-full px-4 py-2.5 bg-slate-900/60 border border-white/5 rounded-xl text-sm text-white focus:outline-none focus:border-indigo-500 transition-all"
                                />
                            </div>
                        )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                            <label className="block text-slate-300 text-xs font-semibold mb-2">Available Start Time</label>
                            <input
                                type="datetime-local"
                                value={startTime}
                                onChange={(e) => setStartTime(e.target.value)}
                                required
                                className="w-full px-4 py-2.5 bg-slate-900/60 border border-white/5 rounded-xl text-sm text-white focus:outline-none focus:border-indigo-500 transition-all"
                            />
                        </div>

                        <div>
                            <label className="block text-slate-300 text-xs font-semibold mb-2">Available End Time</label>
                            <input
                                type="datetime-local"
                                value={endTime}
                                onChange={(e) => setEndTime(e.target.value)}
                                required
                                className="w-full px-4 py-2.5 bg-slate-900/60 border border-white/5 rounded-xl text-sm text-white focus:outline-none focus:border-indigo-500 transition-all"
                            />
                        </div>
                    </div>

                    <div className="flex items-center gap-2 pt-2">
                        <input
                            type="checkbox"
                            id="isActive"
                            checked={isActive}
                            onChange={(e) => setIsActive(e.target.checked)}
                            className="w-4 h-4 rounded bg-slate-900/60 border border-white/5 focus:ring-indigo-500 text-indigo-600"
                        />
                        <label htmlFor="isActive" className="text-slate-300 text-xs font-semibold select-none cursor-pointer">
                            Activate Exam (Visible to eligible student dashboards)
                        </label>
                    </div>

                    <div className="flex items-center justify-end gap-3 pt-4 border-t border-white/5">
                        <button
                            type="button"
                            onClick={() => navigate("/admin")}
                            className="px-5 py-2.5 bg-slate-800 hover:bg-slate-750 text-slate-300 rounded-xl text-xs font-semibold border border-white/5 transition-all"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={submitting}
                            className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2.5 px-5 rounded-xl text-xs transition-all disabled:opacity-50"
                        >
                            <MdOutlineSave className="text-base" />
                            {submitting ? "Updating Config..." : "Save Modifications"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default EditExam;
