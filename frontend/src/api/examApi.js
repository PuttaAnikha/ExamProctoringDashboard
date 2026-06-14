import axios from "./axios";

export const createExam = async (examData) => {
    const response = await axios.post("/exam-api/create-exam", examData);
    return response.data;
};

export const getAllExams = async () => {
    const response = await axios.get("/exam-api/all-exams");
    return response.data;
};

export const getExamById = async (examId) => {
    const response = await axios.get(`/exam-api/exam/${examId}`);
    return response.data;
};

export const updateExam = async (examId, examData) => {
    const response = await axios.put(`/exam-api/update-exam/${examId}`, examData);
    return response.data;
};

export const deleteExam = async (examId) => {
    const response = await axios.delete(`/exam-api/delete-exam/${examId}`);
    return response.data;
};
