import axios from "axios";

const axiosInstance = axios.create({
    baseURL: "http://localhost:5000",
    withCredentials: true,
    headers: {
        "Content-Type": "application/json"
    }
});

// Optional: Add response interceptor for global error handling
axiosInstance.interceptors.response.use(
    (response) => response,
    (error) => {
        // Handle unauthorized globally (e.g. redirect to login)
        if (error.response && error.response.status === 401) {
            // We can handle clean logouts or notifications here if needed
        }
        return Promise.reject(error);
    }
);

export default axiosInstance;
