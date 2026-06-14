import React, { createContext, useContext, useState, useEffect } from "react";
import { getUserProfile, loginUser, logoutUser, registerUser } from "../api/authApi";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    // Load profile on app startup to persist login session
    useEffect(() => {
        const checkLoggedIn = async () => {
            try {
                const profile = await getUserProfile();
                if (profile) {
                    setUser(profile);
                }
            } catch (err) {
                // If profile fails (e.g. no token cookie), user is simply guest
                setUser(null);
            } finally {
                setLoading(false);
            }
        };

        checkLoggedIn();
    }, []);

    const login = async (credentials) => {
        setError(null);
        try {
            const data = await loginUser(credentials);
            if (data && data.user) {
                setUser(data.user);
                return data.user;
            }
        } catch (err) {
            const msg = err.response?.data?.message || "Login failed. Please check credentials.";
            setError(msg);
            throw new Error(msg);
        }
    };

    const register = async (userData) => {
        setError(null);
        try {
            const data = await registerUser(userData);
            return data;
        } catch (err) {
            const msg = err.response?.data?.message || "Registration failed.";
            setError(msg);
            throw new Error(msg);
        }
    };

    const logout = async () => {
        try {
            await logoutUser();
        } catch (err) {
            console.error("Logout API failed", err);
        } finally {
            setUser(null);
        }
    };

    return (
        <AuthContext.Provider value={{ user, loading, error, login, register, logout, setUser }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error("useAuth must be used within an AuthProvider");
    }
    return context;
};
