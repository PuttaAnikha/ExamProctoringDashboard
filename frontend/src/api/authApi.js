import axios from "./axios";

export const registerUser = async (userData) => {
    const response = await axios.post("/auth-api/register", userData);
    return response.data;
};

export const loginUser = async (credentials) => {
    const response = await axios.post("/auth-api/login", credentials);
    return response.data;
};

export const logoutUser = async () => {
    const response = await axios.get("/auth-api/logout");
    return response.data;
};

export const getUserProfile = async () => {
    const response = await axios.get("/auth-api/profile");
    return response.data;
};

export const changeUserPassword = async (newPassword) => {
    const response = await axios.put("/auth-api/change-password", { newPassword });
    return response.data;
};
