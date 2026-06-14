import axios from "./axios";

export const addQuestion = async (questionData) => {
    const response = await axios.post("/question-api/add-question", questionData);
    return response.data;
};

export const getQuestionsForExam = async (examId) => {
    const response = await axios.get(`/question-api/questions/${examId}`);
    return response.data;
};

export const updateQuestion = async (questionId, questionData) => {
    const response = await axios.put(`/question-api/update-question/${questionId}`, questionData);
    return response.data;
};

export const deleteQuestion = async (questionId) => {
    const response = await axios.delete(`/question-api/delete-question/${questionId}`);
    return response.data;
};
