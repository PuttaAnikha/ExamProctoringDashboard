import React, { useEffect, useState, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { getExamById } from "../../api/examApi";
import { getQuestionsForExam } from "../../api/questionApi";
import { submitExam, checkExamSubmission, executeCode } from "../../api/submissionApi";
import Editor from "@monaco-editor/react";
import { logViolation } from "../../api/proctorApi";
import { 
    MdOutlineTimer, MdOutlineKeyboardArrowLeft, 
    MdOutlineKeyboardArrowRight, MdOutlineCheck, MdOutlineReportProblem,
    MdOutlineVideocam, MdOutlineMic, MdOutlineInfo, MdOutlineBookmarkBorder,
    MdOutlineBookmark, MdOutlineLiveTv, MdOutlineWarning
} from "react-icons/md";

const LiveExamInterface = () => {
    const { examId } = useParams();
    const navigate = useNavigate();
    
    const isMounted = useRef(true);
    useEffect(() => {
        isMounted.current = true;
        return () => {
            isMounted.current = false;
        };
    }, []);
    
    const [exam, setExam] = useState(null);
    const [questions, setQuestions] = useState([]);
    const [currentIdx, setCurrentIdx] = useState(0);
    const [answers, setAnswers] = useState({}); // { questionId: selectedAnswer }
    const [markedQuestions, setMarkedQuestions] = useState({}); // { questionId: boolean }
    
    // Monaco Compiler states
    const [codeLanguages, setCodeLanguages] = useState({}); // { [qId]: "javascript" }
    const [codeOutputs, setCodeOutputs] = useState({}); // { [qId]: "..." }
    const [codePassedCounts, setCodePassedCounts] = useState({}); // { [qId]: 0 }
    const [compiling, setCompiling] = useState(false);
    const [activeConsoleTab, setActiveConsoleTab] = useState("output");
    const [executionResult, setExecutionResult] = useState(null);

    // Proctoring & UI State
    const [timeLeft, setTimeLeft] = useState(0);
    const [violationsCount, setViolationsCount] = useState(0);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [blockedState, setBlockedState] = useState(false);
    const [blockedReason, setBlockedReason] = useState("");

    // Simulated Environmental State
    const [videoStatus, setVideoStatus] = useState("Active / Normal");
    const [audioStatus, setAudioStatus] = useState("Active / Normal");

    // Modal Control State
    const [activeModal, setActiveModal] = useState(null); // 'warning' | 'critical' | 'final-warning' | 'confirm-submit' | 'time-expired' | 'terminated'
    const [modalMsg, setModalMsg] = useState("");
    const [terminatedSubId, setTerminatedSubId] = useState("");
    const [expiredSubId, setExpiredSubId] = useState("");

    const timerRef = useRef(null);
    const videoRef = useRef(null);
    const cameraAttemptRef = useRef(0);
    const [stream, setStream] = useState(null);
    const streamRef = useRef(null);
    const [isMicPermissionGranted, setIsMicPermissionGranted] = useState(false);

    useEffect(() => {
        streamRef.current = stream;
    }, [stream]);

    useEffect(() => {
        if (navigator.permissions && navigator.permissions.query) {
            navigator.permissions.query({ name: "microphone" })
                .then((permissionStatus) => {
                    setIsMicPermissionGranted(permissionStatus.state === "granted");
                    permissionStatus.onchange = () => {
                        setIsMicPermissionGranted(permissionStatus.state === "granted");
                    };
                })
                .catch((err) => {
                    console.warn("Failed to query microphone permission state:", err);
                });
        }
    }, []);

    // Refs to avoid stale closures in event listeners
    const answersRef = useRef(answers);
    const questionsRef = useRef(questions);
    const codeLanguagesRef = useRef(codeLanguages);
    const codeOutputsRef = useRef(codeOutputs);
    const codePassedCountsRef = useRef(codePassedCounts);
    const submittingRef = useRef(submitting);
    const blockedStateRef = useRef(blockedState);
    const loadingRef = useRef(loading);
    const triggerImmediateSubmitRef = useRef();
    const handleSecurityViolationRef = useRef();

    useEffect(() => {
        answersRef.current = answers;
        questionsRef.current = questions;
        codeLanguagesRef.current = codeLanguages;
        codeOutputsRef.current = codeOutputs;
        codePassedCountsRef.current = codePassedCounts;
        submittingRef.current = submitting;
        blockedStateRef.current = blockedState;
        loadingRef.current = loading;
        triggerImmediateSubmitRef.current = triggerImmediateSubmissionAndRedirect;
        handleSecurityViolationRef.current = handleSecurityViolation;
    });

    // Check query params for developer mode
    const isDev = new URLSearchParams(window.location.search).get("dev") === "true";

    // 1. Fetch Exam & Question details
    useEffect(() => {
        const initializeExam = async () => {
            try {
                // Verify submission first
                const sub = await checkExamSubmission(examId);
                if (sub.submitted) {
                    navigate(`/student/result/${sub.submissionId}`, { replace: true });
                    return;
                }

                const [examData, questionsData] = await Promise.all([
                    getExamById(examId),
                    getQuestionsForExam(examId)
                ]);

                setExam(examData);
                setQuestions(questionsData);

                // Initialize template answers and languages for coding questions
                const initialAnswers = {};
                const initialLangs = {};
                questionsData.forEach(q => {
                    if (q.type === "coding") {
                        initialAnswers[q._id] = {
                            javascript: q.codeTemplate || `// JavaScript (Node.js)\nconst fs = require('fs');\n\nfunction main() {\n    const input = fs.readFileSync(0, 'utf-8').trim();\n    // Write your code here\n    \n}\n\nmain();`,
                            python: `# Python 3\nimport sys\n\ndef main():\n    input_data = sys.stdin.read().split()\n    # Write your code here\n    \nif __name__ == '__main__':\n    main()`,
                            java: `// Java (JDK)\nimport java.util.*;\n\npublic class Solution {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        // Write your code here\n        \n    }\n}`
                        };
                        initialLangs[q._id] = "javascript";
                    } else {
                        initialAnswers[q._id] = "";
                    }
                });
                setAnswers(initialAnswers);
                setCodeLanguages(initialLangs);
                
                // Initialize timer (duration is in minutes)
                setTimeLeft(examData.duration * 60);
            } catch (err) {
                alert(err.response?.data?.message || "Failed to launch exam environment.");
                navigate("/student");
            } finally {
                setLoading(false);
            }
        };

        initializeExam();
    }, [examId, navigate]);

    // AI Proctoring refs & states
    const cocoModelRef = useRef(null);
    const [modelLoaded, setModelLoaded] = useState(false);
    const lookAwayCounterRef = useRef(0);

    // AI Proctoring: Load COCO-SSD model
    useEffect(() => {
        const loadCoco = async () => {
            if (window.cocoSsd) {
                try {
                    console.log("Loading COCO-SSD...");
                    const model = await window.cocoSsd.load();
                    cocoModelRef.current = model;
                    setModelLoaded(true);
                } catch (err) {
                    console.error("COCO-SSD load error:", err);
                }
            }
        };
        loadCoco();
    }, []);

    // Gaze Direction Analyzer
    const checkGazeDirection = (video) => {
        try {
            const canvas = document.createElement("canvas");
            canvas.width = 80;
            canvas.height = 60;
            const ctx = canvas.getContext("2d");
            ctx.drawImage(video, 0, 0, 80, 60);
            const imgData = ctx.getImageData(0, 0, 80, 60).data;
            let leftSum = 0, rightSum = 0;
            for (let y = 0; y < 60; y++) {
                for (let x = 0; x < 80; x++) {
                    const idx = (y * 80 + x) * 4;
                    const brightness = (imgData[idx] + imgData[idx + 1] + imgData[idx + 2]) / 3;
                    if (x < 40) leftSum += brightness;
                    else rightSum += brightness;
                }
            }
            const total = leftSum + rightSum;
            if (total === 0) return true;
            const diff = Math.abs(leftSum - rightSum) / total;
            return diff < 0.12; // asymmetry threshold for turned face
        } catch (err) {
            return true;
        }
    };

    // AI Object Detection & Gaze analysis loop
    useEffect(() => {
        if (!stream || blockedState || submitting) return;

        const interval = setInterval(async () => {
            if (videoRef.current && videoRef.current.readyState === 4) {
                // 1. Gaze head-turn detection (10s look-away limit)
                const isGazeCentered = checkGazeDirection(videoRef.current);
                if (!isGazeCentered) {
                    lookAwayCounterRef.current += 1;
                    if (lookAwayCounterRef.current >= 10) {
                        console.warn("Candidate looking away for over 10s.");
                        handleSecurityViolation("focus-lost", "Gaze Loss: Candidate looking away from the screen for over 10 seconds.", "medium");
                        lookAwayCounterRef.current = 0;
                    }
                } else {
                    lookAwayCounterRef.current = 0;
                }

                // 2. Object detection (COCO-SSD)
                if (cocoModelRef.current) {
                    try {
                        const predictions = await cocoModelRef.current.detect(videoRef.current);
                        const targets = predictions.filter(p => 
                            ["cell phone", "book", "laptop"].includes(p.class) && p.score > 0.65
                        );
                        if (targets.length > 0) {
                            const obj = targets[0].class;
                            if (obj === "cell phone") {
                                setVideoStatus("Mobile Phone Detected");
                                handleSecurityViolation("phone-detected", "Phone Detection: Mobile phone detected in camera feed.", "high");
                            } else if (obj === "book") {
                                setVideoStatus("Secondary Material / Book");
                                handleSecurityViolation("copy-paste", "Environment Detection: Secondary materials (book/notebook) detected.", "high");
                            } else if (obj === "laptop") {
                                setVideoStatus("Secondary Monitor / Laptop");
                                handleSecurityViolation("copy-paste", "Environment Detection: External monitor/laptop detected.", "high");
                            }
                            setTimeout(() => setVideoStatus("Active / Normal"), 5000);
                        }
                    } catch (detectErr) {
                        console.error("Frame detection error:", detectErr);
                    }
                }
            }
        }, 1000);

        return () => clearInterval(interval);
    }, [stream, modelLoaded, blockedState, submitting]);

    // Native Speech recognition proctoring
    useEffect(() => {
        if (blockedState || submitting) return;

        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRecognition) return;

        let active = true;
        const recognition = new SpeechRecognition();
        recognition.continuous = true;
        recognition.interimResults = false;
        recognition.lang = "en-US";

        recognition.onresult = (event) => {
            const transcript = event.results[event.results.length - 1][0].transcript.trim();
            if (transcript.length > 0 && active && isMounted.current) {
                console.warn(`Speech detected: "${transcript}"`);
                setAudioStatus("Suspicious Noise / Audio");
                handleSecurityViolation("audio-detected", `Speech detected in room: "${transcript}"`, "medium");
                setTimeout(() => {
                    if (active && isMounted.current) {
                        setAudioStatus("Active / Normal");
                    }
                }, 5000);
            }
        };

        recognition.onerror = () => {};

        recognition.onend = () => {
            if (active && isMounted.current && !blockedState && !submitting) {
                try { recognition.start(); } catch (e) {}
            }
        };

        try {
            recognition.start();
        } catch (e) {
            console.error("Speech start error:", e);
        }

        return () => {
            active = false;
            try { recognition.stop(); } catch (e) {}
        };
    }, [blockedState, submitting]);

    // Helper to query microphone stream using multiple fallback strategies
    const acquireAudioStream = async () => {
        // Strategy 1: Try default constraints
        try {
            return await navigator.mediaDevices.getUserMedia({ audio: true });
        } catch (err) {
            console.warn("Default audio query failed, trying deviceId selection...", err);
        }

        // Strategy 2: Try enumerating devices and selecting a specific active input
        try {
            const devices = await navigator.mediaDevices.enumerateDevices();
            const micDevices = devices.filter(d => d.kind === "audioinput");
            for (const mic of micDevices) {
                if (mic.deviceId) {
                    try {
                        return await navigator.mediaDevices.getUserMedia({
                            audio: { deviceId: { exact: mic.deviceId } }
                        });
                    } catch (e) {
                        console.warn(`Failed to open specific mic ${mic.label || mic.deviceId}:`, e);
                    }
                }
            }
        } catch (e) {
            console.warn("Enumerate devices failed:", e);
        }

        // Strategy 3: Try minimal processing features (echoCancellation/noiseSuppression disabled)
        try {
            return await navigator.mediaDevices.getUserMedia({
                audio: {
                    echoCancellation: false,
                    noiseSuppression: false,
                    autoGainControl: false
                }
            });
        } catch (err) {
            throw err;
        }
    };

    // Webcam video stream effect
    const startCamera = async (retries = 3, delay = 1000) => {
        const myAttemptId = ++cameraAttemptRef.current;

        // Stop any existing stream tracks first to release device locks
        if (streamRef.current) {
            streamRef.current.getTracks().forEach(track => track.stop());
            streamRef.current = null;
        }

        let videoStream = null;
        let audioStream = null;
        let videoError = null;
        let audioError = null;

        try {
            videoStream = await navigator.mediaDevices.getUserMedia({ video: true });
        } catch (err) {
            videoError = err;
        }

        try {
            audioStream = await acquireAudioStream();
        } catch (err) {
            audioError = err;
        }

        if (myAttemptId !== cameraAttemptRef.current || !isMounted.current) {
            if (videoStream) videoStream.getTracks().forEach(track => track.stop());
            if (audioStream) audioStream.getTracks().forEach(track => track.stop());
            return;
        }

        const hasVideo = videoStream && videoStream.getVideoTracks().length > 0;
        const hasAudio = audioStream && audioStream.getAudioTracks().length > 0;

        if (hasVideo || hasAudio) {
            const tracks = [];
            if (videoStream) tracks.push(...videoStream.getVideoTracks());
            if (audioStream) tracks.push(...audioStream.getAudioTracks());
            const s = new MediaStream(tracks);
            setStream(s);
            if (videoRef.current) {
                videoRef.current.srcObject = s;
            }
            setVideoStatus(hasVideo ? "Active / Normal" : "Disabled");
            setAudioStatus(hasAudio ? "Active / Normal" : "Disabled");
        } else {
            setVideoStatus("Disabled");
            setAudioStatus("Disabled");
        }

        if (!hasVideo) {
            console.error("Error starting camera feed in exam:", videoError);
            if (retries > 0 && isMounted.current && !submitting && !blockedState) {
                console.log(`Retrying camera connection in ${delay}ms... (${retries} retries left)`);
                setTimeout(() => {
                    if (isMounted.current && !submitting && !blockedState) {
                        startCamera(retries - 1, delay);
                    }
                }, delay);
            } else if (isMounted.current) {
                handleSecurityViolation("no-face", "Camera access has been disabled or blocked.", "high");
            }
        }
    };

    useEffect(() => {
        if (!loading && !submitting && !blockedState) {
            startCamera();
        }

        return () => {
            if (streamRef.current) {
                streamRef.current.getTracks().forEach(track => track.stop());
            }
        };
    }, [loading, submitting, blockedState]);

    // Cleanup unconditionally on unmount
    useEffect(() => {
        return () => {
            if (streamRef.current) {
                console.log("Stopping active media tracks on exam unmount.");
                streamRef.current.getTracks().forEach(track => track.stop());
            }
        };
    }, []);
    const triggerImmediateSubmissionAndRedirect = async (violationType, violationMessage) => {
        if (submittingRef.current || blockedStateRef.current || loadingRef.current) return;
        submittingRef.current = true;
        setSubmitting(true);
        clearInterval(timerRef.current);
        if (streamRef.current) {
            streamRef.current.getTracks().forEach(track => track.stop());
        }
        
        try {
            try {
                await logViolation({
                    examId,
                    type: violationType,
                    message: violationMessage,
                    severity: "high"
                });
            } catch (err) {
                console.error("Failed to log final exit violation:", err);
            }

            const currentAnswers = answersRef.current;
            const currentQuestions = questionsRef.current;
            const currentCodeLanguages = codeLanguagesRef.current;
            const currentCodeOutputs = codeOutputsRef.current;
            const currentCodePassedCounts = codePassedCountsRef.current;

            const answersArray = Object.keys(currentAnswers).map(qId => {
                const q = currentQuestions.find(x => x._id === qId);
                const isCoding = q && q.type === "coding";
                const selectedAnswer = isCoding 
                    ? (typeof currentAnswers[qId] === "object" ? (currentAnswers[qId][currentCodeLanguages[qId] || "javascript"] || "") : (currentAnswers[qId] || ""))
                    : (currentAnswers[qId] || "");
                return {
                    questionId: qId,
                    selectedAnswer: selectedAnswer,
                    codeLanguage: isCoding ? (currentCodeLanguages[qId] || "javascript") : "",
                    compiledOutput: isCoding ? (currentCodeOutputs[qId] || "") : "",
                    testCasesPassed: isCoding ? (currentCodePassedCounts[qId] || 0) : 0
                };
            });

            const res = await submitExam({
                examId,
                answers: answersArray,
                reason: `Auto Submitted: Left exam (${violationType})`
            });

            navigate(`/student/submission-success/${res.submission._id}`, { replace: true });
        } catch (err) {
            console.error("Auto submission on leave failed", err);
            navigate("/student", { replace: true });
        }
    };

    // 3. Tab switch (visibility) & focus (blur) monitoring
    useEffect(() => {
        let blurTimeout;

        const handleVisibilityChange = () => {
            if (document.visibilityState === "hidden" && !loadingRef.current && !submittingRef.current && !blockedStateRef.current) {
                if (blurTimeout) {
                    clearTimeout(blurTimeout);
                }
                const isMinimized = window.outerWidth === 0 || window.outerHeight === 0 || window.innerWidth === 0 || window.innerHeight === 0;
                if (isMinimized) {
                    if (handleSecurityViolationRef.current) {
                        handleSecurityViolationRef.current("window-minimized", "Window minimized during exam.", "high");
                    }
                } else {
                    if (handleSecurityViolationRef.current) {
                        handleSecurityViolationRef.current("tab-switch", "User switched tabs or left browser view during exam.", "high");
                    }
                }
            }
        };

        const handleWindowBlur = () => {
            if (!loadingRef.current && !submittingRef.current && !blockedStateRef.current) {
                if (blurTimeout) {
                    clearTimeout(blurTimeout);
                }
                blurTimeout = setTimeout(() => {
                    if (document.visibilityState === "visible") {
                        if (handleSecurityViolationRef.current) {
                            handleSecurityViolationRef.current("focus-lost", "User lost window focus during exam.", "high");
                        }
                    }
                }, 250);
            }
        };

        // Block copy, paste, context menu
        const handleCopyPaste = (e) => {
            e.preventDefault();
            if (handleSecurityViolationRef.current) {
                handleSecurityViolationRef.current("copy-paste", "Blocked attempt to copy/paste content.", "medium");
            }
        };

        const handleContextMenu = (e) => e.preventDefault();

        const handleBeforeUnload = (e) => {
            if (!loadingRef.current && !submittingRef.current && !blockedStateRef.current) {
                e.preventDefault();
                e.returnValue = "Are you sure you want to leave? Your exam will be automatically submitted.";
                return e.returnValue;
            }
        };

        document.addEventListener("visibilitychange", handleVisibilityChange);
        window.addEventListener("blur", handleWindowBlur);
        document.addEventListener("copy", handleCopyPaste);
        document.addEventListener("paste", handleCopyPaste);
        document.addEventListener("contextmenu", handleContextMenu);
        window.addEventListener("beforeunload", handleBeforeUnload);

        return () => {
            document.removeEventListener("visibilitychange", handleVisibilityChange);
            window.removeEventListener("blur", handleWindowBlur);
            document.removeEventListener("copy", handleCopyPaste);
            document.removeEventListener("paste", handleCopyPaste);
            document.removeEventListener("contextmenu", handleContextMenu);
            window.removeEventListener("beforeunload", handleBeforeUnload);
            if (blurTimeout) {
                clearTimeout(blurTimeout);
            }
        };
    }, []);

    // 4. Countdown Timer logic
    useEffect(() => {
        if (timeLeft <= 0 && !loading) {
            if (timeLeft === 0 && !submitting) {
                triggerAutoSubmission("Time Limit Expired");
            }
            return;
        }

        timerRef.current = setInterval(() => {
            setTimeLeft(prev => prev - 1);
        }, 1000);

        return () => clearInterval(timerRef.current);
    }, [timeLeft, loading, submitting]);

    // 5. Periodic Simulated Environmental Violations (Camera/Audio spikes)
    useEffect(() => {
        if (loading || submitting || blockedState) return;

        const interval = setInterval(() => {
            const sims = [
                { type: "no-face", message: "Face Missing: Student face not detected in camera feed.", severity: "medium" },
                { type: "multiple-faces", message: "Multiple Faces: Extra person detected in candidate space.", severity: "high" },
                { type: "audio-detected", message: "Suspicious Audio: High conversational audio/speech detected.", severity: "medium" }
            ];
            
            // 15% chance to trigger a random warning every 60 seconds
            if (Math.random() < 0.15) {
                const selectedSim = sims[Math.floor(Math.random() * sims.length)];
                
                // Visual feedback triggers
                if (selectedSim.type === "no-face") {
                    setVideoStatus("No Face Detected");
                } else if (selectedSim.type === "multiple-faces") {
                    setVideoStatus("Multiple Faces Detected");
                } else if (selectedSim.type === "audio-detected") {
                    setAudioStatus("Suspicious Noise / Audio");
                }

                setTimeout(() => {
                    setVideoStatus("Active / Normal");
                    setAudioStatus("Active / Normal");
                }, 6000);

                handleSecurityViolation(selectedSim.type, selectedSim.message, selectedSim.severity);
            }
        }, 60000);

        return () => clearInterval(interval);
    }, [loading, submitting, blockedState, exam]);

    // Manual Simulation helpers for testing
    const simulateViolation = (type, message, severity) => {
        if (type === "no-face") setVideoStatus("No Face Detected");
        if (type === "multiple-faces") setVideoStatus("Multiple Faces Detected");
        if (type === "audio-detected") setAudioStatus("Suspicious Noise / Audio");

        setTimeout(() => {
            setVideoStatus("Active / Normal");
            setAudioStatus("Active / Normal");
        }, 6000);

        handleSecurityViolation(type, message, severity);
    };

    // Helper: logs violation to backend and handles limits
    const handleSecurityViolation = async (type, message, severity) => {
        try {
            const res = await logViolation({
                examId,
                type,
                message,
                severity
            });

            // Update live violation counter immediately
            setViolationsCount(res.violationCount);

            if (res.autoSubmitted) {
                // Auto submitted due to violations limit
                clearInterval(timerRef.current);
                if (streamRef.current) {
                    streamRef.current.getTracks().forEach(track => track.stop());
                }
                setBlockedState(true);
                setBlockedReason("Security Limit Exceeded: Exam automatically submitted.");
                
                // Retrieve submission details to find submission ID
                try {
                    const subStatus = await checkExamSubmission(examId);
                    if (subStatus.submitted) {
                        setTerminatedSubId(subStatus.submissionId);
                    }
                } catch (subErr) {
                    console.error("Failed to query auto-submission ID:", subErr);
                }
                setActiveModal("terminated");
            } else {
                const remaining = exam.allowedViolations - res.violationCount;
                if (remaining === 0) {
                    // Final warning threshold reached!
                    setActiveModal("final-warning");
                } else if (type === "no-face") {
                    // Critical warning (camera disabled)
                    setActiveModal("critical");
                } else {
                    // Standard warning dialog
                    setActiveModal("warning");
                    setModalMsg(
                        type === "tab-switch" 
                            ? "You have left the examination window." 
                            : type === "focus-lost"
                            ? "You lost focus of the examination window."
                            : message
                    );
                }
            }
        } catch (err) {
            console.error("Failed to log security violation", err);
        }
    };

    // Auto submit triggered by timer expiration
    const triggerAutoSubmission = async (reason) => {
        setSubmitting(true);
        clearInterval(timerRef.current);
        if (streamRef.current) {
            streamRef.current.getTracks().forEach(track => track.stop());
        }
        try {
            const answersArray = Object.keys(answers).map(qId => {
                const q = questions.find(x => x._id === qId);
                const isCoding = q && q.type === "coding";
                const selectedAnswer = isCoding 
                    ? (typeof answers[qId] === "object" ? (answers[qId][codeLanguages[qId] || "javascript"] || "") : (answers[qId] || ""))
                    : (answers[qId] || "");
                return {
                    questionId: qId,
                    selectedAnswer: selectedAnswer,
                    codeLanguage: isCoding ? (codeLanguages[qId] || "javascript") : "",
                    compiledOutput: isCoding ? (codeOutputs[qId] || "") : "",
                    testCasesPassed: isCoding ? (codePassedCounts[qId] || 0) : 0
                };
            });

            const res = await submitExam({
                examId,
                answers: answersArray
            });

            setExpiredSubId(res.submission._id);
            setActiveModal("time-expired");
        } catch (err) {
            console.error("Auto submit failed", err);
            // If already auto-submitted by backend on exam expiry
            try {
                const subStatus = await checkExamSubmission(examId);
                if (subStatus.submitted) {
                    setExpiredSubId(subStatus.submissionId);
                    setActiveModal("time-expired");
                    return;
                }
            } catch (err2) {
                console.error(err2);
            }
            navigate("/student");
        } finally {
            setSubmitting(false);
        }
    };

    // Manual submission
    const handleManualSubmit = async () => {
        setSubmitting(true);
        setActiveModal(null);
        clearInterval(timerRef.current);
        try {
            const answersArray = Object.keys(answers).map(qId => {
                const q = questions.find(x => x._id === qId);
                const isCoding = q && q.type === "coding";
                const selectedAnswer = isCoding 
                    ? (typeof answers[qId] === "object" ? (answers[qId][codeLanguages[qId] || "javascript"] || "") : (answers[qId] || ""))
                    : (answers[qId] || "");
                return {
                    questionId: qId,
                    selectedAnswer: selectedAnswer,
                    codeLanguage: isCoding ? (codeLanguages[qId] || "javascript") : "",
                    compiledOutput: isCoding ? (codeOutputs[qId] || "") : "",
                    testCasesPassed: isCoding ? (codePassedCounts[qId] || 0) : 0
                };
            });

            const res = await submitExam({
                examId,
                answers: answersArray
            });

            if (stream) {
                stream.getTracks().forEach(track => track.stop());
            }

            navigate(`/student/submission-success/${res.submission._id}`, { replace: true });
        } catch (err) {
            alert(err.response?.data?.message || "Failed to submit exam.");
            setSubmitting(false);
        }
    };

    const handleCodeChange = (val) => {
        const currentQ = questions[currentIdx];
        const lang = codeLanguages[currentQ._id] || "javascript";
        setAnswers(prev => ({
            ...prev,
            [currentQ._id]: {
                ...(typeof prev[currentQ._id] === "object" ? prev[currentQ._id] : {}),
                [lang]: val
            }
        }));
    };

    const runTestCases = async () => {
        const currentQ = questions[currentIdx];
        const lang = codeLanguages[currentQ._id] || "javascript";
        const code = typeof answers[currentQ._id] === "object" 
            ? (answers[currentQ._id][lang] || "") 
            : (answers[currentQ._id] || "");

        setCompiling(true);
        setExecutionResult(null);
        setActiveConsoleTab("output");

        try {
            const res = await executeCode({
                questionId: currentQ._id,
                code,
                language: lang
            });

            setExecutionResult(res);
            
            // Save output and pass counts
            setCodeOutputs(prev => ({
                ...prev,
                [currentQ._id]: res.results?.map(r => `Test Case ${r.testCaseIndex + 1}: ${r.passed ? "PASSED" : "FAILED"}\nInput: ${r.input}\nExpected Output: ${r.expectedOutput}\nYour Output: ${r.actualOutput}\n${r.error ? `Error: ${r.actualOutput}\n` : ""}`).join("\n\n") || "No outputs"
            }));
            
            setCodePassedCounts(prev => ({
                ...prev,
                [currentQ._id]: res.passedCount || 0
            }));
            
            // Set tab to testcases to see results
            setActiveConsoleTab("testcases");
        } catch (err) {
            console.error(err);
            setCodeOutputs(prev => ({
                ...prev,
                [currentQ._id]: err.response?.data?.message || "Execution failed. Please check your syntax or try again."
            }));
        } finally {
            setCompiling(false);
        }
    };

    const handleSelectOption = (option) => {
        const currentQ = questions[currentIdx];
        setAnswers({
            ...answers,
            [currentQ._id]: option
        });
    };

    const toggleMarkForReview = () => {
        const currentQ = questions[currentIdx];
        setMarkedQuestions({
            ...markedQuestions,
            [currentQ._id]: !markedQuestions[currentQ._id]
        });
    };

    const formatTimer = (seconds) => {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-[#0b0f17] flex flex-col items-center justify-center text-white">
                <div className="w-12 h-12 rounded-full border-4 border-indigo-500 border-t-transparent animate-spin"></div>
                <p className="mt-4 text-xs text-slate-400">Loading proctored environment...</p>
            </div>
        );
    }

    const currentQuestion = questions[currentIdx];
    const totalQuestions = questions.length;

    const isQuestionAnswered = (qId) => {
        const q = questions.find(x => x._id === qId);
        if (!q) return false;
        
        if (q.type === "coding") {
            const answerObj = answers[qId];
            if (!answerObj || typeof answerObj !== "object") return false;
            
            const currentLang = codeLanguages[qId] || "javascript";
            const currentCode = answerObj[currentLang];
            if (!currentCode) return false;

            const defaultTemplates = {
                javascript: q.codeTemplate || `// JavaScript (Node.js)\nconst fs = require('fs');\n\nfunction main() {\n    const input = fs.readFileSync(0, 'utf-8').trim();\n    // Write your code here\n    \n}\n\nmain();`,
                python: `# Python 3\nimport sys\n\ndef main():\n    input_data = sys.stdin.read().split()\n    # Write your code here\n    \nif __name__ == '__main__':\n    main()`,
                java: `// Java (JDK)\nimport java.util.*;\n\npublic class Solution {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        // Write your code here\n        \n    }\n}`
            };

            const defaultTemplate = defaultTemplates[currentLang] || "";
            return currentCode.trim() !== "" && currentCode.trim() !== defaultTemplate.trim();
        } else {
            return answers[qId] !== undefined && answers[qId] !== "";
        }
    };

    const answeredCount = questions.filter(q => isQuestionAnswered(q._id)).length;
    const unansweredCount = totalQuestions - answeredCount;
    const markedCount = Object.values(markedQuestions).filter(Boolean).length;

    // Derived device status
    const isCameraActive = stream && stream.getVideoTracks().length > 0;
    const isMicActive = (stream && stream.getAudioTracks().length > 0) || isMicPermissionGranted;
    const isFaceOk = videoStatus === "Active / Normal";

    return (
        <div className="h-screen bg-[#070a13] text-slate-100 flex flex-col select-none overflow-hidden">
            {/* Live Exam Header */}
            <header className="h-16 border-b border-white/5 bg-[#0a0e1a] px-6 flex items-center justify-between shrink-0 z-30">
                <div>
                    <h2 className="text-xs font-bold text-white tracking-wide uppercase">{exam.title}</h2>
                    <div className="flex items-center gap-3 mt-1">
                        <span className="text-[9px] text-slate-400">
                            Answered: <strong className="text-indigo-400">{answeredCount}/{totalQuestions}</strong>
                        </span>
                        <span className="text-[9px] text-slate-400 font-semibold flex items-center gap-1">
                            Violations: <strong className={violationsCount > exam.allowedViolations ? "text-rose-500 animate-pulse" : "text-amber-500"}>{violationsCount} / {exam.allowedViolations}</strong>
                        </span>
                    </div>
                </div>

                <div className="flex items-center gap-3 bg-indigo-650/10 border border-indigo-500/25 px-4 py-2 rounded-xl">
                    <MdOutlineTimer className="text-indigo-400 text-lg animate-pulse" />
                    <div>
                        <span className="block text-[8px] uppercase font-semibold text-indigo-300 tracking-wider leading-none">Time Remaining</span>
                        <span className="text-xs font-extrabold text-white leading-none font-mono">
                            {formatTimer(timeLeft)}
                        </span>
                    </div>
                </div>
            </header>

            {/* Test Sheet Container */}
            <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
                {/* Left Side: Question navigation & Student telemetry */}
                <aside className="w-full lg:w-64 bg-[#0a0e1a]/40 border-b lg:border-b-0 lg:border-r border-white/5 p-5 flex flex-col justify-between order-2 lg:order-1 h-full overflow-y-auto shrink-0">
                    <div className="space-y-5 overflow-y-auto flex-1 pr-1 pb-4">
                        
                        {/* Live Camera Feed Panel */}
                        <div className="bg-slate-950/70 border border-white/5 rounded-xl p-3 space-y-3">
                            <div className="relative aspect-video bg-slate-900 rounded-lg overflow-hidden border border-white/10 flex items-center justify-center">
                                <video
                                    ref={videoRef}
                                    autoPlay
                                    playsInline
                                    muted
                                    className="w-full h-full object-cover"
                                />
                                <div className="absolute inset-0 border border-emerald-500/20 pointer-events-none animate-pulse"></div>
                                <div className="absolute top-2 left-2 px-2 py-0.5 bg-black/60 rounded flex items-center gap-1 text-[8px] font-semibold text-emerald-400">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping"></span>
                                    LIVE FEED
                                </div>
                            </div>
                        </div>

                        {/* Student Monitoring Status & Telemetry ( Mercer Mettl style ) */}
                        <div className="bg-slate-950/70 border border-white/5 rounded-xl p-4 space-y-3.5">
                            <div className="flex items-center justify-between pb-2 border-b border-white/5">
                                <span className="text-[9px] uppercase tracking-wider font-extrabold text-indigo-400">Monitoring Status</span>
                                <span className="flex items-center gap-1 text-[8px] font-bold text-emerald-400 uppercase bg-emerald-500/10 px-1.5 py-0.5 rounded-full">
                                    <span className="w-1 h-1 rounded-full bg-emerald-400 animate-pulse"></span> Active
                                </span>
                            </div>

                            <div className="space-y-2.5 text-[10px] text-slate-400">
                                <div className="flex items-center justify-between">
                                    <span>Camera Status</span>
                                    <span className={`font-semibold ${isCameraActive ? "text-emerald-400" : "text-rose-500"}`}>
                                        {isCameraActive ? "Active" : "Disabled"}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between">
                                    <span>Microphone</span>
                                    <span className={`font-semibold ${isMicActive ? (audioStatus.includes("Spike") ? "text-amber-500" : "text-emerald-400") : "text-rose-500"}`}>
                                        {isMicActive ? (audioStatus.includes("Spike") ? "Audio Spike" : "Active") : "Muted"}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between">
                                    <span>Face Detection</span>
                                    <span className={`font-semibold ${isFaceOk ? "text-emerald-400" : "text-rose-500 font-bold animate-pulse"}`}>
                                        {isFaceOk ? "Monitoring" : "Missing"}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between">
                                    <span>Violations</span>
                                    <span className={`font-semibold ${violationsCount > 0 ? "text-amber-400 font-bold" : "text-emerald-400"}`}>
                                        {violationsCount} / {exam.allowedViolations}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between pt-1 border-t border-white/5">
                                    <span>Exam Status</span>
                                    <span className="font-semibold text-indigo-400 flex items-center gap-1">
                                        <span className="w-1 h-1 rounded-full bg-indigo-500 animate-ping"></span> In Progress
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Developer/Testing Simulation Panel (Only visible in dev query) */}
                        {isDev && (
                            <div className="border border-indigo-500/20 bg-indigo-950/15 rounded-xl p-3 space-y-2">
                                <div className="flex items-center justify-between">
                                    <span className="text-[8px] uppercase tracking-wider font-extrabold text-indigo-400">Proctoring Simulator</span>
                                    <span className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse"></span>
                                </div>
                                <div className="grid grid-cols-2 gap-1.5 pt-1">
                                    <button
                                        onClick={() => simulateViolation("no-face", "Face Missing: Student face not detected in camera feed.", "medium")}
                                        className="px-2 py-1 bg-slate-900 hover:bg-slate-800 text-[8px] font-bold text-amber-400 border border-white/5 rounded"
                                    >
                                        Missing Face
                                    </button>
                                    <button
                                        onClick={() => simulateViolation("multiple-faces", "Multiple Faces: Extra person detected in candidate space.", "high")}
                                        className="px-2 py-1 bg-slate-900 hover:bg-slate-800 text-[8px] font-bold text-red-400 border border-white/5 rounded"
                                    >
                                        Multiple Faces
                                    </button>
                                    <button
                                        onClick={() => simulateViolation("audio-detected", "Speech Detected: Conversation levels detected.", "medium")}
                                        className="px-2 py-1 bg-slate-900 hover:bg-slate-800 text-[8px] font-bold text-sky-400 border border-white/5 rounded"
                                    >
                                        Speech
                                    </button>
                                    <button
                                        onClick={() => simulateViolation("tab-switch", "User switched tabs or left browser view.", "high")}
                                        className="px-2 py-1 bg-slate-900 hover:bg-slate-800 text-[8px] font-bold text-rose-400 border border-white/5 rounded"
                                    >
                                        Tab Switch
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* Navigator Section */}
                        <div className="space-y-3">
                            <h4 className="text-[10px] uppercase font-semibold text-slate-400 tracking-wider">Question Navigator</h4>
                            <div className="grid grid-cols-5 gap-2">
                                {questions.map((_, i) => {
                                    const qId = questions[i]._id;
                                    const isAnswered = isQuestionAnswered(qId);
                                    const isMarked = markedQuestions[qId] === true;
                                    const isCurrent = currentIdx === i;

                                    let buttonStyle = "bg-slate-900/40 border-white/5 text-slate-500 hover:text-slate-200";
                                    if (isCurrent) {
                                        buttonStyle = "bg-indigo-600 border-indigo-500 text-white shadow-md shadow-indigo-650/15";
                                    } else if (isMarked) {
                                        buttonStyle = "bg-amber-500/10 border-amber-500/30 text-amber-500";
                                    } else if (isAnswered) {
                                        buttonStyle = "bg-emerald-500/10 border-emerald-500/20 text-emerald-400";
                                    }

                                    return (
                                        <button
                                            key={qId}
                                            onClick={() => setCurrentIdx(i)}
                                            className={`h-9 rounded-lg font-bold text-xs border transition-all relative ${buttonStyle}`}
                                        >
                                            {i + 1}
                                            {isMarked && !isCurrent && (
                                                <span className="absolute -top-1 -right-1 w-2 h-2 bg-amber-500 rounded-full"></span>
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    </div>

                    <div className="pt-4 border-t border-white/5 mt-auto">
                        <button
                            onClick={() => setActiveModal("confirm-submit")}
                            className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 px-4 rounded-xl text-xs transition-all shadow-md shadow-indigo-650/15"
                        >
                            <MdOutlineCheck className="text-base" />
                            Finish & Submit Exam
                        </button>
                    </div>
                </aside>

                {/* Main Section: Question Display sheet */}
                <main className="flex-1 p-6 md:p-8 order-1 lg:order-2 overflow-hidden flex flex-col h-full">
                    {totalQuestions === 0 ? (
                        <p className="text-slate-400 text-xs">No questions loaded.</p>
                    ) : currentQuestion.type === "coding" ? (
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 w-full h-full overflow-hidden">
                            {/* Left pane: Question details & sample test cases */}
                            <div className="flex flex-col justify-between bg-slate-950/40 border border-white/5 rounded-2xl p-6 space-y-5 overflow-y-auto h-full">
                                <div className="space-y-4">
                                    <div className="flex items-center justify-between text-[10px]">
                                        <div className="flex items-center gap-2">
                                            <span className="text-indigo-400 font-bold">Question {currentIdx + 1} of {totalQuestions}</span>
                                            <span className="px-2 py-0.5 rounded bg-slate-800 font-semibold text-slate-400 uppercase tracking-wide">
                                                {currentQuestion.difficulty}
                                            </span>
                                            <span className="text-slate-500">
                                                ({currentQuestion.marks} {currentQuestion.marks === 1 ? "mark" : "marks"})
                                            </span>
                                        </div>
                                        <button
                                            onClick={toggleMarkForReview}
                                            className={`flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[9px] transition-all font-semibold uppercase ${
                                                markedQuestions[currentQuestion._id]
                                                    ? "bg-amber-500/10 border-amber-500/20 text-amber-500"
                                                    : "bg-slate-900/60 border-white/5 text-slate-400 hover:text-slate-200"
                                            }`}
                                        >
                                            {markedQuestions[currentQuestion._id] ? (
                                                <>
                                                    <MdOutlineBookmark className="text-sm shrink-0" /> Marked
                                                </>
                                            ) : (
                                                <>
                                                    <MdOutlineBookmarkBorder className="text-sm shrink-0" /> Mark For Review
                                                </>
                                            )}
                                        </button>
                                    </div>
                                    <h3 className="text-sm md:text-base font-semibold text-white leading-relaxed whitespace-pre-wrap">
                                        {currentQuestion.questionText}
                                    </h3>

                                    {/* Description or sample test cases table */}
                                    {currentQuestion.testCases && currentQuestion.testCases.length > 0 && (
                                        <div className="space-y-2.5 pt-3">
                                            <h4 className="text-[10px] font-bold tracking-wider uppercase text-indigo-400">Sample Test Cases</h4>
                                            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                                                {currentQuestion.testCases.slice(0, 2).map((tc, tcIdx) => (
                                                    <div key={tcIdx} className="bg-slate-900/30 border border-white/5 p-3 rounded-xl text-[10px] space-y-2">
                                                        <div><span className="text-slate-500 font-medium block mb-1">Input:</span><code className="text-slate-300 bg-slate-950/40 px-2 py-1.5 rounded whitespace-pre-wrap block font-mono leading-relaxed">{tc.input || "None"}</code></div>
                                                        <div><span className="text-slate-500 font-medium block mb-1">Expected Output:</span><code className="text-emerald-400 bg-slate-950/40 px-2 py-1.5 rounded whitespace-pre-wrap block font-mono leading-relaxed">{tc.output}</code></div>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {/* Footer Nav Controls */}
                                <div className="flex items-center justify-between pt-6 border-t border-white/5">
                                    <button
                                        onClick={() => setCurrentIdx(prev => Math.max(0, prev - 1))}
                                        disabled={currentIdx === 0}
                                        className="flex items-center gap-1.5 px-4 py-2.5 bg-slate-800 hover:bg-slate-750 text-slate-350 rounded-xl text-xs font-semibold border border-white/5 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                                    >
                                        <MdOutlineKeyboardArrowLeft className="text-lg" />
                                        Previous
                                    </button>
                                    <button
                                        onClick={() => setCurrentIdx(prev => Math.min(totalQuestions - 1, prev + 1))}
                                        disabled={currentIdx === totalQuestions - 1}
                                        className="flex items-center gap-1.5 px-4 py-2.5 bg-slate-800 hover:bg-slate-750 text-slate-350 rounded-xl text-xs font-semibold border border-white/5 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                                    >
                                        Next
                                        <MdOutlineKeyboardArrowRight className="text-lg" />
                                    </button>
                                </div>
                            </div>

                            {/* Right pane: Monaco Editor & Console */}
                            <div className="flex flex-col bg-slate-950/40 border border-white/5 rounded-2xl overflow-hidden h-full">
                                {/* Top bar: Language Select & Run Button */}
                                <div className="h-12 border-b border-white/5 bg-[#0a0e1a]/60 px-4 flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <span className="text-[10px] text-slate-455 font-semibold uppercase tracking-wider">Language:</span>
                                        <select
                                            value={codeLanguages[currentQuestion._id] || "javascript"}
                                            onChange={(e) => {
                                                const val = e.target.value;
                                                setCodeLanguages(prev => ({ ...prev, [currentQuestion._id]: val }));
                                            }}
                                            className="bg-slate-900 border border-white/10 text-white rounded-lg px-2.5 py-1 text-[11px] outline-none cursor-pointer focus:border-indigo-500"
                                        >
                                            <option value="javascript">JavaScript (Node.js)</option>
                                            <option value="python">Python (Python 3)</option>
                                            <option value="java">Java (Java 24)</option>
                                        </select>
                                    </div>

                                    <button
                                        onClick={runTestCases}
                                        disabled={compiling}
                                        className="px-4 py-1.5 bg-indigo-650 hover:bg-indigo-700 disabled:bg-indigo-850/40 text-white text-[11px] font-extrabold rounded-lg transition-all flex items-center gap-1.5"
                                    >
                                        {compiling ? (
                                            <>
                                                <span className="w-3 h-3 rounded-full border-2 border-white border-t-transparent animate-spin"></span>
                                                Running...
                                            </>
                                        ) : (
                                            "Run Code"
                                        )}
                                    </button>
                                </div>

                                {/* Monaco Editor Container */}
                                <div className="flex-1 min-h-0 border-b border-white/5 bg-[#0c101a]">
                                    <Editor
                                        height="100%"
                                        language={codeLanguages[currentQuestion._id] || "javascript"}
                                        theme="vs-dark"
                                        value={typeof answers[currentQuestion._id] === "object" ? (answers[currentQuestion._id][codeLanguages[currentQuestion._id] || "javascript"] || "") : (answers[currentQuestion._id] || "")}
                                        onChange={handleCodeChange}
                                        options={{
                                            fontSize: 12,
                                            minimap: { enabled: false },
                                            automaticLayout: true,
                                            scrollbar: {
                                                vertical: "auto",
                                                horizontal: "auto"
                                            }
                                        }}
                                    />
                                </div>

                                {/* Compiler Console / Results Output */}
                                <div className="h-64 shrink-0 bg-[#0a0e1a]/95 flex flex-col border-t border-white/5">
                                    <div className="h-9 border-b border-white/5 px-4 flex items-center justify-between text-[10px] font-semibold text-slate-455 shrink-0 bg-[#070b13]">
                                        <div className="flex gap-4">
                                            <button
                                                type="button"
                                                onClick={() => setActiveConsoleTab("output")}
                                                className={`pb-1.5 border-b-2 transition-all ${activeConsoleTab === "output" ? "border-indigo-500 text-white font-bold" : "border-transparent text-slate-500 hover:text-slate-300"}`}
                                            >
                                                Console Output
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setActiveConsoleTab("testcases")}
                                                className={`pb-1.5 border-b-2 transition-all ${activeConsoleTab === "testcases" ? "border-indigo-500 text-white font-bold" : "border-transparent text-slate-500 hover:text-slate-300"}`}
                                            >
                                                Test Results ({codePassedCounts[currentQuestion._id] || 0} passed)
                                            </button>
                                        </div>
                                    </div>

                                    <div className="flex-1 p-3 font-mono text-[10px] overflow-y-auto text-slate-300 select-text">
                                        {activeConsoleTab === "output" ? (
                                            <pre className="whitespace-pre-wrap leading-relaxed text-slate-400">
                                                {codeOutputs[currentQuestion._id] || "No execution output. Click 'Run Test Cases' to compile and run your code."}
                                            </pre>
                                        ) : (
                                            <div className="space-y-3">
                                                {executionResult && executionResult.results ? (
                                                    executionResult.results.map((r, rIdx) => (
                                                        <div key={rIdx} className={`p-3 rounded-xl border ${r.passed ? "bg-emerald-500/5 border-emerald-500/15 text-emerald-400" : "bg-rose-500/5 border-rose-500/15 text-rose-450"}`}>
                                                            <div className="flex items-center justify-between font-bold text-[9px] mb-1.5">
                                                                <span>Test Case {r.testCaseIndex + 1}</span>
                                                                <span className={`px-1.5 py-0.5 rounded text-[8px] font-extrabold uppercase ${r.passed ? "bg-emerald-500/15 text-emerald-400" : "bg-rose-500/15 text-rose-400"}`}>{r.passed ? "Passed" : "Failed"}</span>
                                                            </div>
                                                            <div className="space-y-2 text-[9px] text-slate-400">
                                                                <div>Input: <code className="bg-black/30 px-2 py-1.5 rounded text-slate-300 whitespace-pre-wrap block mt-1 font-mono leading-relaxed">{r.input || "None"}</code></div>
                                                                <div>Expected Output: <code className="bg-black/30 px-2 py-1.5 rounded text-emerald-400 whitespace-pre-wrap block mt-1 font-mono leading-relaxed">{r.expectedOutput}</code></div>
                                                                <div>Your Output: <code className="bg-black/30 px-2 py-1.5 rounded text-indigo-300 whitespace-pre-wrap block mt-1 font-mono leading-relaxed">{r.actualOutput}</code></div>
                                                            </div>
                                                        </div>
                                                    ))
                                                ) : (
                                                    <div className="text-slate-500 italic">No test cases evaluated yet.</div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="max-w-2xl space-y-6 overflow-y-auto h-full pr-2 flex-1">
                            <div className="space-y-3">
                                <div className="flex items-center justify-between text-[10px]">
                                    <div className="flex items-center gap-2">
                                        <span className="text-indigo-400 font-bold">Question {currentIdx + 1} of {totalQuestions}</span>
                                        <span className="px-2 py-0.5 rounded bg-slate-800 font-semibold text-slate-400 uppercase tracking-wide">
                                            {currentQuestion.difficulty}
                                        </span>
                                        <span className="text-slate-500">
                                            ({currentQuestion.marks} {currentQuestion.marks === 1 ? "mark" : "marks"})
                                        </span>
                                    </div>
                                    <button
                                        onClick={toggleMarkForReview}
                                        className={`flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[9px] transition-all font-semibold uppercase ${
                                            markedQuestions[currentQuestion._id]
                                                ? "bg-amber-500/10 border-amber-500/20 text-amber-500"
                                                : "bg-slate-900/60 border-white/5 text-slate-400 hover:text-slate-200"
                                        }`}
                                    >
                                        {markedQuestions[currentQuestion._id] ? (
                                            <>
                                                <MdOutlineBookmark className="text-sm shrink-0" /> Marked
                                            </>
                                        ) : (
                                            <>
                                                <MdOutlineBookmarkBorder className="text-sm shrink-0" /> Mark For Review
                                            </>
                                        )}
                                    </button>
                                </div>
                                <h3 className="text-sm md:text-base font-semibold text-white leading-relaxed">
                                    {currentQuestion.questionText}
                                </h3>
                            </div>

                            {/* Options lists */}
                            <div className="space-y-3">
                                {currentQuestion.options.map((opt, oIdx) => {
                                    const isSelected = answers[currentQuestion._id] === opt;
                                    return (
                                        <button
                                            key={oIdx}
                                            onClick={() => handleSelectOption(opt)}
                                            className={`w-full p-4 rounded-xl text-xs text-left border flex items-center gap-3 transition-all ${
                                                isSelected
                                                ? "bg-indigo-650/15 border-indigo-500 text-indigo-400 font-semibold"
                                                : "bg-slate-900/30 border-white/5 text-slate-400 hover:bg-white/5 hover:border-white/10"
                                            }`}
                                        >
                                            <span className={`w-5 h-5 rounded-full flex items-center justify-center font-bold text-[10px] ${
                                                isSelected 
                                                ? "bg-indigo-500 text-white" 
                                                : "bg-slate-800 text-slate-500"
                                            }`}>
                                                {String.fromCharCode(65 + oIdx)}
                                            </span>
                                            <span>{opt}</span>
                                        </button>
                                    );
                                })}
                            </div>

                            {/* Footer Nav Controls */}
                            <div className="flex items-center justify-between pt-6 border-t border-white/5">
                                <button
                                    onClick={() => setCurrentIdx(prev => Math.max(0, prev - 1))}
                                    disabled={currentIdx === 0}
                                    className="flex items-center gap-1.5 px-4 py-2.5 bg-slate-800 hover:bg-slate-755 text-slate-300 rounded-xl text-xs font-semibold border border-white/5 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                                >
                                    <MdOutlineKeyboardArrowLeft className="text-lg" />
                                    Previous
                                </button>
                                <button
                                    onClick={() => setCurrentIdx(prev => Math.min(totalQuestions - 1, prev + 1))}
                                    disabled={currentIdx === totalQuestions - 1}
                                    className="flex items-center gap-1.5 px-4 py-2.5 bg-slate-800 hover:bg-slate-755 text-slate-300 rounded-xl text-xs font-semibold border border-white/5 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                                >
                                    Next
                                    <MdOutlineKeyboardArrowRight className="text-lg" />
                                </button>
                            </div>
                        </div>
                    )}
                </main>
            </div>

            {/* Custom Violation warning modal */}
            {activeModal === "warning" && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
                    <div className="glass w-full max-w-sm rounded-2xl p-6 shadow-2xl border border-white/10 text-center space-y-5">
                        <div className="w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center mx-auto animate-pulse">
                            <MdOutlineWarning className="text-2xl text-amber-500" />
                        </div>
                        <div className="space-y-2">
                            <h3 className="font-extrabold text-white text-base">Exam Violation Detected</h3>
                            <p className="text-xs text-slate-300 leading-normal">
                                {modalMsg}
                            </p>
                        </div>
                        <div className="bg-slate-900/60 p-3 rounded-lg border border-white/5 text-[11px] text-slate-400 space-y-1.5">
                            <div>Current Violations: <strong className="text-amber-500">{violationsCount} of {exam.allowedViolations}</strong></div>
                            <div>Remaining Allowed Violations: <strong className="text-emerald-400">{Math.max(0, exam.allowedViolations - violationsCount)}</strong></div>
                            <div className="text-[10px] text-slate-500 italic pt-1 border-t border-white/5">
                                Repeated violations may result in automatic exam submission.
                            </div>
                        </div>
                        <button
                            onClick={() => setActiveModal(null)}
                            className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold rounded-xl text-xs transition-all"
                        >
                            Return to Exam
                        </button>
                    </div>
                </div>
            )}

            {/* Custom Critical warning modal */}
            {activeModal === "critical" && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
                    <div className="glass w-full max-w-sm rounded-2xl p-6 shadow-2xl border border-white/10 text-center space-y-5">
                        <div className="w-12 h-12 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center mx-auto animate-pulse">
                            <MdOutlineReportProblem className="text-2xl text-rose-500 animate-bounce" />
                        </div>
                        <div className="space-y-2">
                            <h3 className="font-extrabold text-white text-base">Critical Exam Violation</h3>
                            <p className="text-xs text-slate-300 leading-normal">
                                Camera access has been disabled or your face is not visible in the camera frame.
                            </p>
                        </div>
                        <p className="text-[11px] text-slate-400">
                            Your examination is being monitored and this event has been recorded. Please re-enable your camera immediately.
                        </p>
                        <button
                            onClick={startCamera}
                            className="w-full py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-extrabold rounded-xl text-xs transition-all border border-rose-500 shadow-md shadow-rose-600/10"
                        >
                            Enable Camera / Re-Verify
                        </button>
                    </div>
                </div>
            )}

            {/* Custom Final Warning modal */}
            {activeModal === "final-warning" && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
                    <div className="glass w-full max-w-sm rounded-2xl p-6 shadow-2xl border border-white/10 text-center space-y-5">
                        <div className="w-12 h-12 rounded-xl bg-red-500/10 border border-red-500/20 flex items-center justify-center mx-auto animate-ping">
                            <MdOutlineReportProblem className="text-2xl text-red-500" />
                        </div>
                        <div className="space-y-2">
                            <h3 className="font-extrabold text-red-400 text-base">Final Warning</h3>
                            <p className="text-xs text-slate-300 leading-normal">
                                You have reached the maximum allowed violation threshold.
                            </p>
                        </div>
                        <p className="text-[11px] text-slate-400">
                            Any additional violation will automatically submit your exam and grade your responses.
                        </p>
                        <button
                            onClick={() => setActiveModal(null)}
                            className="w-full py-2.5 bg-red-600 hover:bg-red-750 text-white font-extrabold rounded-xl text-xs transition-all"
                        >
                            I Understand
                        </button>
                    </div>
                </div>
            )}

            {/* Custom Manual Submit summary modal */}
            {activeModal === "confirm-submit" && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
                    <div className="glass w-full max-w-md rounded-2xl p-6 md:p-8 shadow-2xl border border-white/10 space-y-6">
                        <div className="w-12 h-12 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center">
                            <MdOutlineLiveTv className="text-2xl text-indigo-400 animate-pulse" />
                        </div>
                        <div className="space-y-2">
                            <h3 className="font-extrabold text-white text-base">Submit Examination</h3>
                            <p className="text-xs text-slate-350">
                                Please review your exam summary before submission.
                            </p>
                        </div>

                        <div className="grid grid-cols-2 gap-3 text-[11px] bg-slate-900/50 p-4 rounded-xl border border-white/5">
                            <div>
                                <span className="block text-slate-500 font-semibold uppercase text-[7px] tracking-wider">Total Questions</span>
                                <strong className="text-white text-xs">{totalQuestions}</strong>
                            </div>
                            <div>
                                <span className="block text-slate-500 font-semibold uppercase text-[7px] tracking-wider">Answered Questions</span>
                                <strong className="text-emerald-400 text-xs">{answeredCount}</strong>
                            </div>
                            <div>
                                <span className="block text-slate-500 font-semibold uppercase text-[7px] tracking-wider">Unanswered Questions</span>
                                <strong className="text-rose-400 text-xs">{unansweredCount}</strong>
                            </div>
                            <div>
                                <span className="block text-slate-500 font-semibold uppercase text-[7px] tracking-wider">Marked For Review</span>
                                <strong className="text-amber-500 text-xs">{markedCount}</strong>
                            </div>
                            <div className="pt-2 border-t border-white/5 col-span-2 flex items-center justify-between">
                                <div>
                                    <span className="block text-slate-500 font-semibold uppercase text-[7px] tracking-wider">Current Violations</span>
                                    <strong className="text-white text-xs">{violationsCount} / {exam.allowedViolations}</strong>
                                </div>
                                <div className="text-right">
                                    <span className="block text-slate-500 font-semibold uppercase text-[7px] tracking-wider">Time Remaining</span>
                                    <strong className="text-indigo-400 text-xs">{formatTimer(timeLeft)}</strong>
                                </div>
                            </div>
                        </div>

                        <p className="text-[10px] text-slate-500 text-center italic leading-relaxed">
                            Once submitted, your answers cannot be modified.
                        </p>

                        <div className="flex gap-3 pt-2">
                            <button
                                onClick={() => setActiveModal(null)}
                                className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-750 text-slate-300 border border-white/5 rounded-xl text-xs font-bold transition-all"
                            >
                                Continue Exam
                            </button>
                            <button
                                onClick={handleManualSubmit}
                                className="flex-1 py-2.5 bg-indigo-650 hover:bg-indigo-700 text-white font-extrabold rounded-xl text-xs transition-all shadow-md shadow-indigo-600/10 border border-indigo-500"
                            >
                                Submit Exam
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Custom Auto Submit Due To Time Expiry modal */}
            {activeModal === "time-expired" && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90 backdrop-blur-md">
                    <div className="glass w-full max-w-sm rounded-2xl p-6 shadow-2xl border border-white/10 text-center space-y-6">
                        <div className="w-16 h-16 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center mx-auto animate-pulse">
                            <MdOutlineTimer className="text-3xl text-indigo-400 animate-spin" />
                        </div>
                        <div className="space-y-2">
                            <h3 className="font-extrabold text-white text-base">Exam Time Completed</h3>
                            <p className="text-xs text-slate-300 leading-relaxed">
                                The examination duration has ended. Your exam has been automatically submitted.
                            </p>
                        </div>
                        <p className="text-[11px] text-slate-500">
                            All saved responses have been successfully graded and evaluated.
                        </p>
                        <button
                            onClick={() => navigate(`/student/submission-success/${expiredSubId}`, { replace: true })}
                            className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold rounded-xl text-xs transition-all shadow-md shadow-indigo-600/15"
                        >
                            View Results
                        </button>
                    </div>
                </div>
            )}

            {/* Custom Auto Submit Due To Violation Threshold modal */}
            {activeModal === "terminated" && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90 backdrop-blur-md">
                    <div className="glass w-full max-w-sm rounded-2xl p-6 shadow-2xl border border-white/10 text-center space-y-6">
                        <div className="w-16 h-16 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center mx-auto">
                            <MdOutlineReportProblem className="text-3xl text-rose-500 animate-bounce" />
                        </div>
                        <div className="space-y-2">
                            <h3 className="font-extrabold text-rose-400 text-base">Exam Terminated</h3>
                            <p className="text-xs text-slate-300 leading-relaxed">
                                You have exceeded the maximum allowed violation limit.
                            </p>
                        </div>
                        <div className="bg-slate-900/60 p-3 rounded-lg border border-white/5 text-[11px] text-slate-400 space-y-1">
                            <div>Reason: <strong className="text-rose-400">Violation Threshold Exceeded</strong></div>
                            <div>Submissions status: <strong className="text-slate-300">Auto Submitted & Recorded</strong></div>
                        </div>
                        <button
                            onClick={() => {
                                if (terminatedSubId) {
                                    navigate(`/student/submission-success/${terminatedSubId}`, { replace: true });
                                } else {
                                    navigate("/student", { replace: true });
                                }
                            }}
                            className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold rounded-xl text-xs transition-all shadow-md shadow-indigo-600/15"
                        >
                            View Results
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default LiveExamInterface;
