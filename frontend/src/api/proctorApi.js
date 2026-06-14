import axios from "./axios";

// Log a violation (Fullscreen exit, tab switch, etc.)
export const logViolation = async (violationData) => {
    const response = await axios.post("/violation-api/log-violation", violationData);
    return response.data;
};

// Get violations for a specific student (with optional examId filter)
export const getStudentViolations = async (studentId, examId = "") => {
    const url = examId 
        ? `/violation-api/student-violations/${studentId}?examId=${examId}`
        : `/violation-api/student-violations/${studentId}`;
    const response = await axios.get(url);
    return response.data;
};

// Get all violations for an exam (Proctor / Admin only)
export const getExamViolations = async (examId) => {
    const response = await axios.get(`/violation-api/exam-violations/${examId}`);
    return response.data;
};

// Get Admin/Proctor dashboard summary metrics
export const getDashboardMetrics = async () => {
    const response = await axios.get("/admin-api/dashboard");
    return response.data;
};

// Get Integrity and Score Analytics details
export const getAnalyticsMetrics = async () => {
    const response = await axios.get("/admin-api/analytics");
    return response.data;
};

// Add a new administrator (Authorized Admin only)
export const addAdmin = async (adminData) => {
    const response = await axios.post("/admin-api/add-admin", adminData);
    return response.data;
};
