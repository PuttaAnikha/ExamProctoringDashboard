import axios from "./axios";

export const submitExam = async (submissionData) => {
    const response = await axios.post("/submission-api/submit-exam", submissionData);
    return response.data;
};

export const checkExamSubmission = async (examId, studentId = "") => {
    const url = studentId 
        ? `/submission-api/check-exam-submission/${examId}?studentId=${studentId}` 
        : `/submission-api/check-exam-submission/${examId}`;
    const response = await axios.get(url);
    return response.data;
};

export const getSubmissionDetails = async (submissionId) => {
    const response = await axios.get(`/submission-api/submission/${submissionId}`);
    return response.data;
};

export const getStudentSubmissions = async (studentId) => {
    const response = await axios.get(`/submission-api/student-submissions/${studentId}`);
    return response.data;
};

export const getExamSubmissions = async (examId) => {
    const response = await axios.get(`/submission-api/exam-submissions/${examId}`);
    return response.data;
};

export const executeCode = async (executionData) => {
    const response = await axios.post("/compiler-api/execute", executionData);
    return response.data;
};
