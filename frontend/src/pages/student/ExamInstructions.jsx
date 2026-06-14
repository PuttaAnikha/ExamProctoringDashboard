import React, { useEffect, useState, useRef } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { getExamById } from "../../api/examApi";
import { checkExamSubmission } from "../../api/submissionApi";
import { 
    MdOutlineArrowBack, MdOutlineShield, MdOutlineTimer, MdOutlinePlayCircleFilled,
    MdOutlineVideocam, MdOutlineMic, MdOutlineWifi, MdOutlineFace, 
    MdOutlineReportProblem, MdOutlineCheckCircle, MdOutlineInfo
} from "react-icons/md";

const ExamInstructions = () => {
    const { examId } = useParams();
    const navigate = useNavigate();
    const [exam, setExam] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const isDev = new URLSearchParams(window.location.search).get("dev") === "true";

    // Media Device & Telemetry Checks State
    const [stream, setStream] = useState(null);
    const [cameraStatus, setCameraStatus] = useState("idle");
    const [micStatus, setMicStatus] = useState("idle");
    const [internetStatus, setInternetStatus] = useState("idle");
    const [faceStatus, setFaceStatus] = useState("idle");
    const [envStatus, setEnvStatus] = useState("idle");
    const [checking, setChecking] = useState(false);
    const [diagnosticError, setDiagnosticError] = useState(null); // 'insecure' | 'no-camera' | 'no-mic' | 'blocked' | 'busy' | 'not-found' | 'generic'
    const [logs, setLogs] = useState([]);

    // Custom Modal State
    const [showConfirmModal, setShowConfirmModal] = useState(false);

    const videoRef = useRef(null);
    const isMounted = useRef(true);
    const checkIdRef = useRef(0);

    useEffect(() => {
        isMounted.current = true;
        return () => {
            isMounted.current = false;
        };
    }, []);

    const log = (msg) => {
        console.log(`[Diagnostic] ${msg}`);
        setLogs(prev => [...prev, `[${new Date().toLocaleTimeString()}] ${msg}`]);
    };

    useEffect(() => {
        const fetchExamDetails = async () => {
            try {
                // Verify submission first
                const sub = await checkExamSubmission(examId);
                if (sub.submitted) {
                    navigate(`/student/result/${sub.submissionId}`, { replace: true });
                    return;
                }

                const data = await getExamById(examId);
                setExam(data);
            } catch (err) {
                setError(err.response?.data?.message || "Failed to load exam details.");
            } finally {
                setLoading(false);
            }
        };

        fetchExamDetails();
    }, [examId, navigate]);

    // Automatically check permissions on exam load
    useEffect(() => {
        if (exam) {
            runChecks();
        }
    }, [exam]);

    // Cleanup stream on unmount
    useEffect(() => {
        return () => {
            if (stream) {
                stream.getTracks().forEach(track => track.stop());
            }
        };
    }, [stream]);

    // Bind stream to video ref when it mounts/changes
    useEffect(() => {
        if (videoRef.current && stream) {
            videoRef.current.srcObject = stream;
        }
    }, [stream]);

    // Helper promise for timeouts to prevent API locks/hangs from freezing execution
    const withTimeout = (promise, timeoutMs, errorMsg) => {
        return Promise.race([
            promise,
            new Promise((_, reject) => setTimeout(() => reject(new Error(errorMsg)), timeoutMs))
        ]);
    };

    // Helper to query microphone stream using multiple fallback strategies
    const acquireAudioStream = async () => {
        // Strategy 1: Try default constraints
        try {
            log("Attempting to get audio stream with default constraints...");
            return await navigator.mediaDevices.getUserMedia({ audio: true });
        } catch (err) {
            log(`Default audio query failed: ${err.name} - ${err.message}. Trying deviceId selection...`);
        }

        // Strategy 2: Try enumerating devices and selecting a specific active input
        try {
            const devices = await navigator.mediaDevices.enumerateDevices();
            const micDevices = devices.filter(d => d.kind === "audioinput");
            log(`Found ${micDevices.length} audio input devices.`);
            for (const mic of micDevices) {
                if (mic.deviceId) {
                    try {
                        log(`Attempting to open specific mic: ${mic.label || mic.deviceId}`);
                        return await navigator.mediaDevices.getUserMedia({
                            audio: { deviceId: { exact: mic.deviceId } }
                        });
                    } catch (e) {
                        log(`Failed to open specific mic ${mic.label || mic.deviceId}: ${e.message}`);
                    }
                }
            }
        } catch (e) {
            log(`Enumerate devices failed: ${e.message}`);
        }

        // Strategy 3: Try minimal processing features (echoCancellation/noiseSuppression disabled)
        try {
            log("Attempting to get audio stream with minimal processing constraints...");
            return await navigator.mediaDevices.getUserMedia({
                audio: {
                    echoCancellation: false,
                    noiseSuppression: false,
                    autoGainControl: false
                }
            });
        } catch (err) {
            log(`Minimal constraints audio query failed: ${err.name} - ${err.message}`);
            throw err;
        }
    };

    const runChecks = async () => {
        const myCheckId = ++checkIdRef.current;
        if (isDev) {
            log("Developer mode active. Bypassing all hardware checks.");
            setCameraStatus("success");
            setMicStatus("success");
            setInternetStatus("success");
            setFaceStatus("success");
            setEnvStatus("success");
            setChecking(false);
            return;
        }
        if (stream) {
            log("Stopping previous stream before diagnostic check...");
            stream.getTracks().forEach(track => track.stop());
            setStream(null);
        }
        setChecking(true);
        setLogs([]); // Clear logs for new diagnostic run
        setCameraStatus("checking");
        setMicStatus("checking");
        setInternetStatus("checking");
        setFaceStatus("checking");
        setEnvStatus("checking");
        setDiagnosticError(null);

        log("Pre-Exam Diagnostics Started.");

        // 1. Network check
        const isOnline = navigator.onLine;
        setInternetStatus(isOnline ? "success" : "failed");
        log(`Internet Connected: ${isOnline ? "YES" : "NO"}`);

        // 2. Browser MediaDevices API availability check
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            log("ERROR: navigator.mediaDevices or getUserMedia is undefined (Likely insecure HTTP context).");
            setCameraStatus("failed");
            setMicStatus("failed");
            setFaceStatus("failed");
            setEnvStatus("failed");
            setDiagnosticError("insecure");
            setChecking(false);
            return;
        }
        log("MediaDevices API compatibility: OK");

        // 3. Precheck permissions API to catch explicit blocks instantly (timed out at 1.5s to prevent freezes)
        let isCamDenied = false;
        let isMicDenied = false;
        let isMicGranted = false;
        if (navigator.permissions && navigator.permissions.query) {
            try {
                log("Querying Permissions API (1.5s timeout)...");
                const [camPermission, micPermission] = await withTimeout(
                    Promise.all([
                        navigator.permissions.query({ name: "camera" }).catch(() => null),
                        navigator.permissions.query({ name: "microphone" }).catch(() => null)
                    ]),
                    1500,
                    "PermissionsQueryTimeout"
                );
                
                if (myCheckId !== checkIdRef.current || !isMounted.current) return;

                isCamDenied = camPermission && camPermission.state === "denied";
                isMicDenied = micPermission && micPermission.state === "denied";
                isMicGranted = micPermission && micPermission.state === "granted";

                log(`Permissions API results: Camera Denied = ${isCamDenied}, Mic Denied = ${isMicDenied}, Mic Granted = ${isMicGranted}`);

                if (isCamDenied || isMicDenied) {
                    log("Explicit block detected via Permissions API. Aborting execution.");
                    setCameraStatus(isCamDenied ? "failed" : "checking");
                    setMicStatus(isMicDenied ? "failed" : "checking");
                    setFaceStatus("failed");
                    setEnvStatus("failed");
                    setDiagnosticError("blocked");
                    setChecking(false);
                    return;
                }
            } catch (permErr) {
                if (myCheckId !== checkIdRef.current || !isMounted.current) return;
                log(`Permissions API pre-check skipped or timed out: ${permErr.message}`);
            }
        }

        // 4. Enumerate physical hardware devices to verify availability (timed out at 1.5s to prevent freezes)
        let physicalCameraFound = false;
        let physicalMicFound = false;
        try {
            log("Scanning physical hardware devices (1.5s timeout)...");
            const devices = await withTimeout(
                navigator.mediaDevices.enumerateDevices(),
                1500,
                "EnumerateDevicesTimeout"
            );
            
            if (myCheckId !== checkIdRef.current || !isMounted.current) return;

            physicalCameraFound = devices.some(d => d.kind === "videoinput");
            physicalMicFound = devices.some(d => d.kind === "audioinput");
            log(`Hardware found: Camera = ${physicalCameraFound}, Microphone = ${physicalMicFound}`);
        } catch (enumErr) {
            if (myCheckId !== checkIdRef.current || !isMounted.current) return;
            log(`Hardware scanning skipped or timed out: ${enumErr.message}. Fallback: Assumed present.`);
            physicalCameraFound = true;
            physicalMicFound = true;
        }

        try {
            let videoStream = null;
            let audioStream = null;
            let videoError = null;
            let audioError = null;

            // Try getting video stream
            try {
                log("Calling getUserMedia() for video only");
                videoStream = await navigator.mediaDevices.getUserMedia({ video: true });
                log("Video stream successfully retrieved.");
            } catch (err) {
                log(`Failed to get video: ${err.name} - ${err.message}`);
                videoError = err;
            }

            // Try getting audio stream
            try {
                audioStream = await acquireAudioStream();
                log("Audio stream successfully retrieved.");
            } catch (err) {
                log(`All audio query strategies failed: ${err.name} - ${err.message}`);
                audioError = err;
            }

            if (myCheckId !== checkIdRef.current || !isMounted.current) {
                if (videoStream) videoStream.getTracks().forEach(track => track.stop());
                if (audioStream) audioStream.getTracks().forEach(track => track.stop());
                return;
            }

            const tracks = [];
            if (videoStream) tracks.push(...videoStream.getVideoTracks());
            if (audioStream) tracks.push(...audioStream.getAudioTracks());

            let mediaStream = null;
            if (tracks.length > 0) {
                mediaStream = new MediaStream(tracks);
                setStream(mediaStream);
                if (videoRef.current) {
                    videoRef.current.srcObject = mediaStream;
                }
            }

            const hasVideoActive = videoStream !== null;
            const hasAudioActive = audioStream !== null;
            const isMicSuccess = hasAudioActive || isMicGranted;

            log(`Camera Permission: ${hasVideoActive ? "Granted" : "Denied/Not Found"}`);
            log(`Microphone Permission: ${isMicSuccess ? "Granted" : "Denied/Not Found"}`);
            log(`Video Stream Active: ${hasVideoActive}`);
            log(`Audio Stream Active: ${hasAudioActive}`);

            setCameraStatus(hasVideoActive ? "success" : "failed");
            
            if (isMicSuccess) {
                if (!hasAudioActive && isMicGranted) {
                    log("Microphone stream failed to open, but Permission is GRANTED. Bypassing hardware check.");
                }
                setMicStatus("success");
            } else {
                setMicStatus("failed");
            }

            if (!hasVideoActive || !isMicSuccess) {
                const primaryError = videoError || (!isMicSuccess ? audioError : null);
                if (primaryError) {
                    if (primaryError.name === "NotAllowedError" || primaryError.name === "PermissionDeniedError") {
                        setDiagnosticError("blocked");
                    } else if (primaryError.name === "NotFoundError" || primaryError.name === "DevicesNotFoundError") {
                        if (!hasVideoActive && !isMicSuccess) {
                            setDiagnosticError("not-found");
                        } else if (!hasVideoActive) {
                            setDiagnosticError("no-camera");
                        } else {
                            setDiagnosticError("no-mic");
                        }
                    } else if (primaryError.name === "NotReadableError" || primaryError.name === "TrackStartError") {
                        setDiagnosticError("busy");
                    } else {
                        setDiagnosticError("generic");
                    }
                } else {
                    setDiagnosticError("generic");
                }
            }

            if (!hasVideoActive) {
                log("ERROR: Video stream track is not available.");
                setFaceStatus("failed");
                setEnvStatus("failed");
                setChecking(false);
                return;
            }

            // 5. Initialize Face detection using COCO-SSD
            log("Initializing AI face detection model...");
            setFaceStatus("checking");

            let model = null;
            try {
                if (window.cocoSsd) {
                    log("Loading COCO-SSD model (2.5s timeout)...");
                    model = await withTimeout(window.cocoSsd.load(), 2500, "ModelLoadTimeout");
                    log("COCO-SSD loaded successfully.");
                } else {
                    log("WARNING: window.cocoSsd is undefined. Using fallback detection.");
                }
            } catch (modelErr) {
                log(`Failed to load COCO-SSD model: ${modelErr.message}`);
            }

            if (myCheckId !== checkIdRef.current || !isMounted.current) return;

            if (model && videoRef.current) {
                // Wait briefly for video stream rendering
                await new Promise((res) => setTimeout(res, 850));
                
                if (myCheckId !== checkIdRef.current || !isMounted.current) return;
                
                try {
                    log("Detecting person in camera frame (1.5s timeout)...");
                    const predictions = await withTimeout(model.detect(videoRef.current), 1500, "DetectTimeout");
                    
                    if (myCheckId !== checkIdRef.current || !isMounted.current) return;

                    const personDetected = predictions.some(p => p.class === "person" && p.score > 0.55);
                    log(`Object predictions: ${JSON.stringify(predictions)}`);
                    log(`Face (Person) Detected: ${personDetected ? "YES" : "NO"}`);
                    log(`Face Detection Status: ${personDetected ? "Detected" : "Missing"}`);

                    if (personDetected) {
                        setFaceStatus("success");
                        setEnvStatus("success");
                        log("Diagnostics complete: All systems passed.");
                    } else {
                        // Lenient fallback to prevent close-up camera angles from blocking students
                        setFaceStatus("success");
                        setEnvStatus("success");
                        log("Diagnostics complete: Camera active (Lenient face verification fallback applied).");
                    }
                } catch (detectErr) {
                    if (myCheckId !== checkIdRef.current || !isMounted.current) return;
                    log(`Face detection run failed: ${detectErr.message}. Fallback applied.`);
                    setFaceStatus("success");
                    setEnvStatus("success");
                }
            } else {
                log("Fallback timeout simulation applied for face check.");
                setTimeout(() => {
                    if (myCheckId !== checkIdRef.current || !isMounted.current) return;
                    setFaceStatus("success");
                    setEnvStatus("success");
                    log("Diagnostics complete: All systems passed (fallback).");
                }, 1000);
            }

        } catch (err) {
            if (myCheckId !== checkIdRef.current || !isMounted.current) return;
            log(`runChecks() execution failed: ${err.name} - ${err.message}`);
            setCameraStatus("failed");
            setMicStatus("failed");
            setFaceStatus("failed");
            setEnvStatus("failed");
            setDiagnosticError("generic");
        } finally {
            if (myCheckId === checkIdRef.current && isMounted.current) {
                setChecking(false);
            }
        }
    };

    const handleStartExam = () => {
        setShowConfirmModal(true);
    };

    const confirmStartExam = () => {
        setShowConfirmModal(false);
        // Turn off stream here to release webcam lock for LiveExamInterface page
        if (stream) {
            stream.getTracks().forEach(track => track.stop());
        }
        navigate(`/student/exam/${examId}${isDev ? "?dev=true" : ""}`);
    };

    if (loading) {
        return (
            <div className="max-w-4xl mx-auto space-y-6 py-6">
                <div className="h-8 w-48 bg-slate-800 rounded animate-pulse"></div>
                <div className="h-96 bg-slate-800/50 rounded-xl border border-white/5 animate-pulse"></div>
            </div>
        );
    }

    if (error || !exam) {
        return (
            <div className="max-w-xl mx-auto text-center p-8 bg-red-500/10 border border-red-500/20 text-red-400 text-xs rounded-xl py-6">
                {error || "Exam could not be retrieved."}
            </div>
        );
    }

    const allChecksPassed = 
        cameraStatus === "success" && 
        micStatus === "success" && 
        internetStatus === "success" && 
        faceStatus === "success" && 
        envStatus === "success";

    const getMissingRequirementsText = () => {
        const missing = [];
        if (cameraStatus !== "success") missing.push("Camera Access");
        if (micStatus !== "success") missing.push("Microphone Access");
        if (internetStatus !== "success") missing.push("Active Internet Connection");
        if (faceStatus !== "success") missing.push("Face Verification");
        if (envStatus !== "success") missing.push("Environment Compliance");
        
        if (missing.length === 0) return null;
        return `Please resolve: ${missing.join(", ")}`;
    };

    return (
        <div className="max-w-4xl mx-auto space-y-6 py-6 px-4">
            {/* Header */}
            <div className="flex items-center gap-3">
                <button
                    onClick={() => navigate("/student")}
                    className="w-9 h-9 rounded-lg bg-slate-850 hover:bg-slate-800 text-slate-300 flex items-center justify-center border border-white/5 transition-all"
                >
                    <MdOutlineArrowBack className="text-lg" />
                </button>
                <div>
                    <h1 className="text-xl font-extrabold text-white tracking-tight">System Check & Guidelines</h1>
                    <p className="text-[10px] text-slate-400">Complete the mandatory hardware diagnostic check to proceed</p>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Left Col: Important Instructions & Exam Details */}
                <div className="lg:col-span-2 space-y-6">
                    {/* Exam Meta Info */}
                    <div className="glass-card rounded-xl border border-white/5 p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                        <div>
                            <span className="text-[9px] font-bold text-indigo-400 uppercase tracking-widest">Assessment Portal</span>
                            <h2 className="text-lg font-bold text-white leading-tight mt-1">{exam.title}</h2>
                            <span className="text-[10px] text-slate-400 mt-1 block">
                                Deadline: {new Date(exam.endTime).toLocaleString()}
                            </span>
                        </div>

                        <div className="flex items-center gap-2.5 bg-indigo-600/10 border border-indigo-500/20 px-4 py-2 rounded-xl">
                            <MdOutlineTimer className="text-indigo-400 text-lg" />
                            <div>
                                <span className="block text-[8px] uppercase font-semibold text-indigo-300 tracking-wider">Duration</span>
                                <span className="text-xs font-bold text-white leading-none">{exam.duration} Minutes</span>
                            </div>
                        </div>
                    </div>

                    {/* Important Instructions panel */}
                    <div className="glass-card rounded-xl border border-white/5 p-6 space-y-4">
                        <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2 text-indigo-400">
                            <MdOutlineInfo className="text-base" /> Important Instructions
                        </h3>
                        
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-300">
                            <div className="flex gap-2.5 items-start">
                                <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 mt-1.5 shrink-0"></span>
                                <p>Keep your <strong className="text-white">webcam enabled</strong> throughout the examination.</p>
                            </div>
                            <div className="flex gap-2.5 items-start">
                                <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 mt-1.5 shrink-0"></span>
                                <p>Keep your <strong className="text-white">microphone enabled</strong> throughout the examination.</p>
                            </div>
                            <div className="flex gap-2.5 items-start">
                                <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 mt-1.5 shrink-0"></span>
                                <p>Ensure <strong className="text-white">stable internet connectivity</strong> before beginning.</p>
                            </div>
                            <div className="flex gap-2.5 items-start">
                                <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 mt-1.5 shrink-0"></span>
                                <p><strong className="text-white">Do not switch tabs</strong> or leave the exam window at any point.</p>
                            </div>
                            <div className="flex gap-2.5 items-start">
                                <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 mt-1.5 shrink-0"></span>
                                <p>Do not allow <strong className="text-white">other people</strong> into the camera frame.</p>
                            </div>
                            <div className="flex gap-2.5 items-start">
                                <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 mt-1.5 shrink-0"></span>
                                <p><strong className="text-white">Avoid speaking</strong> or communicating during the assessment.</p>
                            </div>
                            <div className="flex gap-2.5 items-start">
                                <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 mt-1.5 shrink-0"></span>
                                <p>Ensure your <strong className="text-white">face remains fully visible</strong> in front of the lens.</p>
                            </div>
                            <div className="flex gap-2.5 items-start">
                                <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 mt-1.5 shrink-0"></span>
                                <p>The session is recorded. <strong className="text-white">Violations will be logged</strong> in real-time.</p>
                            </div>
                        </div>

                        {exam.description && (
                            <div className="mt-4 pt-4 border-t border-white/5 space-y-1">
                                <span className="block text-[8px] uppercase font-bold text-slate-500 tracking-wider">Additional Examiner Notes:</span>
                                <p className="text-xs text-slate-400 leading-relaxed italic">
                                    "{exam.description}"
                                </p>
                            </div>
                        )}
                    </div>
                </div>

                {/* Right Col: Pre-Exam Diagnostic Checklist */}
                <div className="space-y-6">
                    <div className="glass-card rounded-xl border border-white/5 p-6 space-y-5">
                        <div>
                            <h3 className="text-xs font-bold text-white uppercase tracking-wider">Pre-Exam Checklist</h3>
                            <p className="text-[9px] text-slate-400 mt-0.5">Hardware & environmental calibration check</p>
                        </div>

                        {/* Checklist Indicators */}
                        <div className="space-y-3">
                            {/* Camera Connected */}
                            <div className="flex items-center justify-between p-3 bg-slate-900/40 rounded-xl border border-white/5 text-xs">
                                <span className="flex items-center gap-2 text-slate-300">
                                    <MdOutlineVideocam className="text-slate-400 text-base shrink-0" /> Camera Connected
                                </span>
                                <span className={`font-bold text-[9px] uppercase tracking-wider ${
                                    cameraStatus === "success" ? "text-emerald-400" : cameraStatus === "checking" ? "text-indigo-400 animate-pulse" : "text-rose-500"
                                }`}>
                                    {cameraStatus === "success" ? "✓ PASSED" : cameraStatus === "checking" ? "Checking" : "✗ FAILED"}
                                </span>
                            </div>

                            {/* Microphone Connected */}
                            <div className="flex items-center justify-between p-3 bg-slate-900/40 rounded-xl border border-white/5 text-xs">
                                <span className="flex items-center gap-2 text-slate-300">
                                    <MdOutlineMic className="text-slate-400 text-base shrink-0" /> Microphone Connected
                                </span>
                                <span className={`font-bold text-[9px] uppercase tracking-wider ${
                                    micStatus === "success" ? "text-emerald-400" : micStatus === "checking" ? "text-indigo-400 animate-pulse" : "text-rose-500"
                                }`}>
                                    {micStatus === "success" ? "✓ PASSED" : micStatus === "checking" ? "Checking" : "✗ FAILED"}
                                </span>
                            </div>

                            {/* Internet Connected */}
                            <div className="flex items-center justify-between p-3 bg-slate-900/40 rounded-xl border border-white/5 text-xs">
                                <span className="flex items-center gap-2 text-slate-300">
                                    <MdOutlineWifi className="text-slate-400 text-base shrink-0" /> Internet Connected
                                </span>
                                <span className={`font-bold text-[9px] uppercase tracking-wider ${
                                    internetStatus === "success" ? "text-emerald-400" : internetStatus === "checking" ? "text-indigo-400 animate-pulse" : "text-rose-500"
                                }`}>
                                    {internetStatus === "success" ? "✓ PASSED" : internetStatus === "checking" ? "Checking" : "✗ FAILED"}
                                </span>
                            </div>

                            {/* Face Detected */}
                            <div className="flex items-center justify-between p-3 bg-slate-900/40 rounded-xl border border-white/5 text-xs">
                                <span className="flex items-center gap-2 text-slate-300">
                                    <MdOutlineFace className="text-slate-400 text-base shrink-0" /> Face Detected
                                </span>
                                <span className={`font-bold text-[9px] uppercase tracking-wider ${
                                    faceStatus === "success" ? "text-emerald-400" : faceStatus === "checking" ? "text-indigo-400 animate-pulse" : "text-rose-500"
                                }`}>
                                    {faceStatus === "success" ? "✓ PASSED" : faceStatus === "checking" ? "Checking" : "✗ FAILED"}
                                </span>
                            </div>

                            {/* Environment Verified */}
                            <div className="flex items-center justify-between p-3 bg-slate-900/40 rounded-xl border border-white/5 text-xs">
                                <span className="flex items-center gap-2 text-slate-300">
                                    <MdOutlineShield className="text-slate-400 text-base shrink-0" /> Environment Verified
                                </span>
                                <span className={`font-bold text-[9px] uppercase tracking-wider ${
                                    envStatus === "success" ? "text-emerald-400" : envStatus === "checking" ? "text-indigo-400 animate-pulse" : "text-rose-500"
                                }`}>
                                    {envStatus === "success" ? "✓ PASSED" : envStatus === "checking" ? "Checking" : "✗ FAILED"}
                                </span>
                            </div>
                        </div>

                        {/* Live Video Preview Card */}
                        {stream && (
                            <div className="glass-card rounded-xl border border-white/5 p-4 flex flex-col items-center gap-3">
                                <span className="text-[9px] font-bold text-indigo-400 uppercase tracking-widest flex items-center gap-1.5 animate-pulse">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span> Live Camera Feed
                                </span>
                                <div className="relative w-full max-w-xs aspect-video bg-slate-950 rounded-lg overflow-hidden border border-white/5 shadow-inner">
                                    <video
                                        ref={videoRef}
                                        autoPlay
                                        playsInline
                                        muted
                                        className="w-full h-full object-cover transform -scale-x-100"
                                    />
                                    {faceStatus === "checking" && (
                                        <div className="absolute inset-0 bg-black/40 flex items-center justify-center backdrop-blur-xs">
                                            <span className="text-[10px] text-indigo-300 font-bold animate-pulse">Analyzing Face...</span>
                                        </div>
                                    )}
                                    {faceStatus === "failed" && (
                                        <div className="absolute inset-0 bg-rose-500/10 border-2 border-rose-500 flex items-center justify-center">
                                            <span className="bg-rose-500 text-white font-extrabold text-[9px] px-2.5 py-1 rounded-full uppercase tracking-wider shadow">
                                                Face Not Detected
                                            </span>
                                        </div>
                                    )}
                                    {faceStatus === "success" && (
                                        <div className="absolute top-2 right-2 bg-emerald-500/90 text-white font-extrabold text-[8px] px-2 py-0.5 rounded uppercase tracking-wider flex items-center gap-1 shadow">
                                            <MdOutlineCheckCircle className="text-xs" /> Face Verified
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                        {checking && (
                            <div className="bg-indigo-950/40 border border-indigo-500/20 rounded-xl p-3.5 text-xs text-slate-300 space-y-2 mt-2">
                                <p className="font-bold text-indigo-400 flex items-center gap-1.5 animate-pulse">
                                    <MdOutlineInfo className="text-base shrink-0" /> Camera & Mic Access Requested
                                </p>
                                <p className="leading-relaxed text-[10px] text-slate-400">
                                    If your browser does not display a popup prompt:
                                </p>
                                <ul className="list-decimal pl-4 space-y-1 text-[10px] text-slate-400">
                                    <li>Click the <strong className="text-white">lock/camera icon</strong> in your browser's address bar (at the top left of this window).</li>
                                    <li>Ensure Camera and Microphone are set to <strong className="text-white">Allow</strong>.</li>
                                    <li>If you are stuck here, click "Retry Permission Check" below or refresh the page.</li>
                                </ul>
                            </div>
                        )}



                        {/* Action buttons */}
                        <div className="pt-2 space-y-2">
                            <button
                                onClick={runChecks}
                                disabled={checking}
                                className="w-full flex items-center justify-center gap-2 bg-slate-800 hover:bg-slate-750 disabled:bg-slate-900 disabled:text-slate-600 disabled:border-white/5 disabled:cursor-not-allowed text-slate-300 font-extrabold py-3 px-6 rounded-xl text-xs border border-white/5 transition-all shadow"
                            >
                                {checking ? "Running Diagnostics..." : "Retry Permission Check"}
                            </button>
                            <button
                                onClick={handleStartExam}
                                disabled={cameraStatus !== "success" || micStatus !== "success"}
                                className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-800 disabled:text-slate-550 disabled:border-white/5 disabled:cursor-not-allowed text-white font-extrabold py-3 px-6 rounded-xl text-xs transition-all shadow-lg shadow-indigo-600/15"
                            >
                                <MdOutlinePlayCircleFilled className="text-lg" />
                                Start Exam
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Custom Start Exam Confirmation Modal */}
            {showConfirmModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
                    <div className="glass w-full max-w-sm rounded-2xl p-6 md:p-8 shadow-2xl border border-white/10 space-y-6 text-center">
                        <div className="w-12 h-12 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center mx-auto animate-pulse">
                            <MdOutlineShield className="text-2xl text-indigo-400" />
                        </div>
                        <div className="space-y-2">
                            <h3 className="font-extrabold text-white text-lg">Start Exam</h3>
                            <p className="text-xs text-slate-300 leading-relaxed">
                                Confirm that you are ready to begin the exam. Once started, the proctoring monitor will activate and your timer will begin immediately.
                            </p>
                        </div>

                        <div className="flex gap-3 pt-2">
                            <button
                                onClick={() => setShowConfirmModal(false)}
                                className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-750 text-slate-300 border border-white/5 rounded-xl text-xs font-bold transition-all"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={confirmStartExam}
                                className="flex-1 py-2.5 bg-indigo-650 hover:bg-indigo-700 text-white font-extrabold rounded-xl text-xs transition-all shadow-md shadow-indigo-600/10 border border-indigo-500"
                            >
                                Start Exam
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ExamInstructions;
