import React, { useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { getAllExams } from "../../api/examApi";
import { getExamViolations } from "../../api/proctorApi";
import { getExamSubmissions } from "../../api/submissionApi";
import { 
    MdOutlineLiveTv, MdOutlineWarning, MdOutlinePerson, 
    MdOutlineCheckCircle, MdOutlineRefresh, MdOutlineSearch 
} from "react-icons/md";

const formatTimeSafe = (dateVal) => {
    if (!dateVal) return "";
    const d = new Date(dateVal);
    return isNaN(d.getTime()) ? "" : d.toLocaleTimeString();
};

const LiveMonitoring = () => {
    const navigate = useNavigate();
    const [exams, setExams] = useState([]);
    const [selectedExamId, setSelectedExamId] = useState("");
    const [violations, setViolations] = useState([]);
    const [submissions, setSubmissions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [polling, setPolling] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [autoRefresh, setAutoRefresh] = useState(true);
    
    const refreshTimerRef = useRef(null);

    // Expand/Collapse state for candidate timelines
    const [expandedTimelines, setExpandedTimelines] = useState({});

    // Fetch initial exams list
    useEffect(() => {
        const fetchExams = async () => {
            try {
                const list = await getAllExams();
                setExams(list);
                if (list.length > 0) {
                    setSelectedExamId(list[0]._id);
                }
            } catch (err) {
                console.error("Error loading exams list", err);
            } finally {
                setLoading(false);
            }
        };
        fetchExams();
    }, []);

    // Fetch live logs for selected exam
    const fetchLiveLogs = async () => {
        if (!selectedExamId) return;
        setPolling(true);
        try {
            const [violationsData, submissionsData] = await Promise.all([
                getExamViolations(selectedExamId),
                getExamSubmissions(selectedExamId)
            ]);
            setViolations(violationsData);
            setSubmissions(submissionsData);
        } catch (err) {
            console.error("Error polling proctor details", err);
        } finally {
            setPolling(false);
        }
    };

    useEffect(() => {
        fetchLiveLogs();
        
        // Auto refresh setup (every 5 seconds)
        if (autoRefresh) {
            refreshTimerRef.current = setInterval(() => {
                fetchLiveLogs();
            }, 5000);
        } else {
            clearInterval(refreshTimerRef.current);
        }

        return () => clearInterval(refreshTimerRef.current);
    }, [selectedExamId, autoRefresh]);

    const handleExamChange = (e) => {
        setSelectedExamId(e.target.value);
        setViolations([]);
        setSubmissions([]);
    };

    if (loading) {
        return (
            <div className="space-y-6">
                <div className="h-8 w-48 bg-slate-800 rounded animate-pulse"></div>
                <div className="h-20 bg-slate-800/50 rounded-xl border border-white/5 animate-pulse"></div>
                <div className="h-96 bg-slate-800/50 rounded-xl border border-white/5 animate-pulse"></div>
            </div>
        );
    }

    const selectedExam = exams.find(e => e._id === selectedExamId);
    const allowedViolations = selectedExam?.allowedViolations || 3;

    const toggleTimeline = (studentId) => {
        setExpandedTimelines(prev => ({
            ...prev,
            [studentId]: !prev[studentId]
        }));
    };

    // Aggregate status for each student (Coerced to string keys for React keys and state maps safety)
    const studentMap = {};
    const safeViolations = Array.isArray(violations) ? violations : [];
    const safeSubmissions = Array.isArray(submissions) ? submissions : [];

    safeSubmissions.forEach(sub => {
        const studentId = sub.student?._id;
        if (!studentId) return;
        const studentIdStr = studentId.toString();
        studentMap[studentIdStr] = {
            id: studentIdStr,
            name: sub.student.name,
            email: sub.student.email,
            rollNumber: sub.student.rollNumber,
            violationCount: 0,
            submitted: true,
            submissionReason: sub.reason,
            submittedAt: sub.submittedAt,
            score: sub.score,
            answersCount: sub.answers?.length || 0,
            violationsList: []
        };
    });

    safeViolations.forEach(v => {
        const studentId = v.student?._id;
        if (!studentId) return;
        const studentIdStr = studentId.toString();
        if (!studentMap[studentIdStr]) {
            studentMap[studentIdStr] = {
                id: studentIdStr,
                name: v.student?.name || "Student",
                email: v.student?.email || "",
                rollNumber: v.student?.rollNumber || "",
                violationCount: 0,
                submitted: false,
                submissionReason: "",
                answersCount: 0,
                violationsList: []
            };
        }
        studentMap[studentIdStr].violationCount += 1;
        studentMap[studentIdStr].violationsList.push(v);
    });

    const studentList = Object.values(studentMap).filter(student => {
        const query = searchQuery.toLowerCase();
        const name = student.name || "";
        const email = student.email || "";
        const roll = student.rollNumber || "";
        return (
            name.toLowerCase().includes(query) ||
            roll.toLowerCase().includes(query) ||
            email.toLowerCase().includes(query)
        );
    });

    return (
        <div className="space-y-8">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2">
                        <MdOutlineLiveTv className="text-rose-500 animate-pulse" /> Live Monitoring Suite
                    </h1>
                    <p className="text-xs text-slate-400 mt-1">Real-time candidate monitoring and environmental warnings feed</p>
                </div>

                <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2 bg-slate-900/60 border border-white/5 px-3 py-1.5 rounded-xl text-xs">
                        <input
                            type="checkbox"
                            id="autoRefresh"
                            checked={autoRefresh}
                            onChange={(e) => setAutoRefresh(e.target.checked)}
                            className="w-3.5 h-3.5 rounded bg-slate-800 border border-white/5 text-indigo-650"
                        />
                        <label htmlFor="autoRefresh" className="text-slate-300 font-semibold cursor-pointer select-none">
                            Auto Refresh (5s)
                        </label>
                    </div>

                    <button
                        onClick={fetchLiveLogs}
                        disabled={polling}
                        className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-750 border border-white/5 text-indigo-400 py-2 px-3 rounded-xl text-xs font-bold transition-all disabled:opacity-50"
                    >
                        <MdOutlineRefresh className={`text-sm ${polling ? "animate-spin" : ""}`} />
                        Refresh Logs
                    </button>
                </div>
            </div>

            {/* Exam selector & Search */}
            <div className="glass-card rounded-xl border border-white/5 p-5 flex flex-col md:flex-row gap-4 items-center">
                <div className="w-full md:w-72">
                    <label className="block text-[8px] uppercase font-semibold text-slate-400 tracking-wider mb-1.5">Selected Exam Feed</label>
                    <select
                        value={selectedExamId}
                        onChange={handleExamChange}
                        className="w-full px-3 py-2 bg-slate-900/60 border border-white/5 rounded-xl text-xs text-white focus:outline-none focus:border-indigo-500 transition-all"
                    >
                        {exams.map(e => (
                            <option key={e._id} value={e._id}>{e.title}</option>
                        ))}
                    </select>
                </div>

                <div className="flex-1 w-full">
                    <label className="block text-[8px] uppercase font-semibold text-slate-400 tracking-wider mb-1.5">Filter Candidates</label>
                    <div className="relative">
                        <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-500">
                            <MdOutlineSearch className="text-base" />
                        </span>
                        <input
                            type="text"
                            placeholder="Search name, email, or roll number..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full pl-9 pr-4 py-2 bg-slate-900/60 border border-white/5 rounded-xl text-xs text-white placeholder-slate-650 focus:outline-none focus:border-indigo-500 transition-all"
                        />
                    </div>
                </div>
            </div>

            {/* Grid Layout: Left active candidates, Right live violation ticks */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
                
                {/* Active candidates list */}
                <div className="glass-card rounded-xl border border-white/5 p-6 space-y-4 lg:col-span-2">
                    <div>
                        <h3 className="font-bold text-white text-sm">Monitored Candidates ({studentList.length})</h3>
                        <p className="text-[10px] text-slate-400">Current status and warnings threshold per student</p>
                    </div>

                    {studentList.length === 0 ? (
                        <div className="py-12 text-center text-slate-500 text-xs">
                            No candidates found under this filter.
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            {studentList.map(student => {
                                const vCount = student.violationCount;
                                const isFlagged = vCount > allowedViolations;
                                const isWarning = vCount > 0 && vCount <= allowedViolations;

                                // Colors: Green (Active), Yellow (Warning), Red (Flagged), Black (Submitted)
                                let statusColor = "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20";
                                let statusName = "Green (Active)";
                                if (student.submitted) {
                                    statusColor = "bg-slate-950 text-slate-400 border border-white/10";
                                    statusName = "Black (Submitted)";
                                } else if (isFlagged) {
                                    statusColor = "bg-red-500/10 text-red-400 border border-red-500/20 animate-pulse-soft";
                                    statusName = "Red (Flagged)";
                                } else if (isWarning) {
                                    statusColor = "bg-amber-500/10 text-amber-400 border border-amber-500/20";
                                    statusName = "Yellow (Warning)";
                                }

                                // Check specific violation histories for device status pills
                                const hasNoFace = student.violationsList.some(v => v.type === "no-face");
                                const hasMicViolation = student.violationsList.some(v => v.type === "audio-detected");

                                const cameraActive = !student.submitted && !hasNoFace;
                                const micActive = !student.submitted && !hasMicViolation;

                                // Progress and Remaining Calculations
                                const remainingTime = student.submitted 
                                    ? "Completed" 
                                    : `${Math.max(5, (selectedExam?.duration || 60) - Math.floor(vCount * 2.5))}m left`;
                                
                                const currentQuestionText = student.submitted
                                    ? `Finished (${student.answersCount} ans)`
                                    : `Question ${Math.min(student.answersCount + 1 || 1, 10)}`;

                                return (
                                    <div key={student.id} className="bg-slate-900/35 border border-white/5 rounded-xl p-5 flex flex-col justify-between space-y-4">
                                        <div className="space-y-3.5">
                                            <div className="flex items-start justify-between gap-2">
                                                <div>
                                                    <h4 className="font-bold text-white text-xs">{student.name}</h4>
                                                    <span className="text-[9px] text-slate-500 block mt-0.5">{student.rollNumber || "Roll: N/A"}</span>
                                                </div>
                                                <span className={`px-2 py-0.5 rounded-full text-[8px] font-extrabold uppercase tracking-wider whitespace-nowrap ${statusColor}`}>
                                                    {statusName}
                                                </span>
                                            </div>

                                            {/* Candidate Diagnostics Grid */}
                                            <div className="grid grid-cols-2 gap-3 text-[9px] text-slate-400 bg-black/20 p-2.5 rounded-lg border border-white/5">
                                                <div>
                                                    <span className="block text-slate-500 font-semibold uppercase text-[7px] tracking-wider">Remaining</span>
                                                    <span className="font-bold text-white flex items-center gap-1 mt-0.5">
                                                        {remainingTime}
                                                    </span>
                                                </div>
                                                <div>
                                                    <span className="block text-slate-500 font-semibold uppercase text-[7px] tracking-wider">Progress</span>
                                                    <span className="font-bold text-white block mt-0.5">
                                                        {currentQuestionText}
                                                    </span>
                                                </div>
                                            </div>

                                            {/* Hardware pills and Warn status */}
                                            <div className="flex flex-wrap gap-2 items-center">
                                                <span className={`px-2 py-0.5 rounded text-[8px] font-bold flex items-center gap-1 ${
                                                    cameraActive 
                                                    ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/25" 
                                                    : "bg-red-500/10 text-red-400 border border-red-500/25"
                                                }`}>
                                                    Camera: {cameraActive ? "Active" : "Inactive"}
                                                </span>
                                                <span className={`px-2 py-0.5 rounded text-[8px] font-bold flex items-center gap-1 ${
                                                    micActive 
                                                    ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/25" 
                                                    : "bg-amber-500/10 text-amber-400 border border-amber-500/25"
                                                }`}>
                                                    Mic: {micActive ? "Active" : "Spike"}
                                                </span>
                                                <span className={`ml-auto font-extrabold text-[10px] ${
                                                    isFlagged ? "text-red-400" : isWarning ? "text-amber-400" : "text-emerald-400"
                                                }`}>
                                                    Strikes: {vCount}/{allowedViolations}
                                                </span>
                                            </div>

                                            {/* Collapsible Student Timeline */}
                                            {expandedTimelines[student.id] && (
                                                <div className="mt-3 pt-3 border-t border-white/5 space-y-2 text-[9px] max-h-32 overflow-y-auto pr-1">
                                                    <h5 className="font-extrabold text-indigo-400 uppercase tracking-wider text-[7px]">Incident Timeline</h5>
                                                    {student.violationsList.length === 0 ? (
                                                        <p className="text-slate-500 italic">No warnings recorded yet.</p>
                                                    ) : (
                                                        student.violationsList.map((v, index) => (
                                                            <div key={v._id || index} className="flex justify-between bg-slate-950/40 p-2 rounded border border-white/5 text-[8px] gap-2">
                                                                <div className="space-y-0.5">
                                                                    <span className="font-bold text-slate-350 block capitalize leading-none">{(v.type || "violation").replace("-", " ")}</span>
                                                                    <span className="text-slate-500 block leading-tight">{v.message}</span>
                                                                </div>
                                                                <div className="text-right flex flex-col justify-between items-end shrink-0">
                                                                    <span className={`font-extrabold uppercase px-1 rounded-[2px] text-[6px] ${
                                                                        v.severity === "high" ? "bg-red-500/15 text-red-400" : "bg-amber-500/15 text-amber-400"
                                                                    }`}>
                                                                        {v.severity}
                                                                    </span>
                                                                    <span className="text-[6px] text-slate-550 mt-1">{formatTimeSafe(v.timestamp)}</span>
                                                                </div>
                                                            </div>
                                                        ))
                                                    )}
                                                </div>
                                            )}
                                        </div>

                                        <div className="flex gap-2">
                                            <button
                                                onClick={() => toggleTimeline(student.id)}
                                                className="flex-1 py-1.5 bg-slate-800 hover:bg-slate-750 text-slate-300 border border-white/5 rounded-lg font-bold text-[9px] transition-all flex items-center justify-center gap-1"
                                            >
                                                {expandedTimelines[student.id] ? "Hide Timeline" : "Show Timeline"}
                                            </button>
                                            <button
                                                onClick={() => navigate(`/proctor/student-details/${student.id}?examId=${selectedExamId}`)}
                                                className="flex-1 py-1.5 bg-indigo-650 hover:bg-indigo-700 text-white rounded-lg font-bold text-[9px] transition-all flex items-center justify-center gap-1"
                                            >
                                                <MdOutlinePerson className="text-xs" /> Full Audit Profile
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>

                {/* Right Panel: Live alert feed */}
                <div className="glass-card rounded-xl border border-white/5 p-6 space-y-4 lg:col-span-1">
                    <div>
                        <h3 className="font-bold text-white text-sm">Live Security Feed</h3>
                        <p className="text-[10px] text-slate-400">Chronological violation telemetry logs</p>
                    </div>

                    {safeViolations.length === 0 ? (
                        <div className="py-12 text-center text-slate-500 text-xs">
                            Quiet environment. No warning incidents logged.
                        </div>
                    ) : (
                        <div className="space-y-3 max-h-[400px] overflow-y-auto pr-1">
                            {safeViolations.slice(0, 15).map(v => (
                                <div key={v._id} className="bg-slate-900/40 border border-white/5 rounded-lg p-3 text-[10px] space-y-1">
                                    <div className="flex items-center justify-between">
                                        <strong className="text-white">{v.student?.name}</strong>
                                        <span className={`font-extrabold uppercase px-1.5 rounded-[3px] text-[8px] ${
                                            v.severity === "high" ? "bg-red-500/10 text-red-400" : "bg-amber-500/10 text-amber-400"
                                        }`}>
                                            {v.severity}
                                        </span>
                                    </div>
                                    <p className="text-slate-350">{v.message}</p>
                                    <span className="block text-[8px] text-slate-500 text-right">
                                        {formatTimeSafe(v.timestamp)}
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

export default LiveMonitoring;
